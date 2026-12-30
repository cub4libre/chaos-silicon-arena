import { createHash } from 'node:crypto';
import { createServer as createHttpServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import {
  computeWorldStateRoot,
  deriveCosmicEraState,
  estimateKardashevRatingMilli,
  generateChildUniverseTopology,
  generateExoplanetTopology,
  parseStellarEnergyBigInt,
} from '../../chaos-core/src/index.ts';
import type { PlanetTopology, WorldState } from '../../chaos-core/src/index.ts';
import { BoundedDeduplicator, safeJsonParse } from './resilience.ts';
import { validateGossipEnvelope } from './tcp-p2p-mesh.ts';
import type { P2pGossipEnvelope, P2pTopic } from './tcp-p2p-mesh.ts';
import type { WalEntry } from './wal-store.ts';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_WS_PAYLOAD_BYTES = 262_144; // 256 KB hard anti-OOM frame ceiling

function encodeWsTextFrame(text: string): Buffer {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text frame
    header[1] = len;
  } else if (len < 65_536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function encodeWsControlFrame(opcode: number, payload: Buffer = Buffer.alloc(0)): Buffer {
  const clipped = payload.subarray(0, 125);
  const header = Buffer.from([0x80 | (opcode & 0x0f), clipped.length]);
  return Buffer.concat([header, clipped]);
}

interface WsClientConn {
  id: string;
  socket: Duplex;
  buffer: Buffer;
  lastSeenMs: number;
  alive: boolean;
}

export interface ObservatorySnapshotProvider {
  getPlanet: () => PlanetTopology | null;
  getState: () => WorldState | null;
  getWalEntries: (fromSeq: number) => WalEntry[];
  getLatestSeq: () => number;
  getRecentFeed: () => Array<{ time: string; sender: string; text: string; root: string }>;
  getPubKeyDirectory?: () => Record<string, string>;
}

/**
 * Unified Single-Port HTTP 3D Live Observatory + RFC-6455 WebSocket P2P Relay Hub.
 * - Requires opening ONLY 1 port (default :8080) on the public Windows Server.
 * - Zero third-party npm dependencies; enforces 256 KB max frame size & heartbeat eviction.
 */
export class UnifiedRelayAndObservatoryHub {
  port: number;
  readonly bindHost: string;
  readonly maxConnections: number;
  private server: Server | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private readonly clients = new Map<string, WsClientConn>();
  private readonly seenEnvelopes = new BoundedDeduplicator(10_000);
  private readonly provider: ObservatorySnapshotProvider;
  private readonly envelopeHandlers: Array<
    (env: P2pGossipEnvelope, replyDirect: (topic: P2pTopic, payload: unknown) => void) => void
  > = [];
  private readonly startedAtMs = Date.now();
  private clientSeq = 0;

  constructor(params: {
    port: number;
    bindHost?: string;
    maxConnections?: number;
    provider: ObservatorySnapshotProvider;
  }) {
    this.port = params.port;
    this.bindHost = params.bindHost ?? '0.0.0.0';
    this.maxConnections = Math.max(8, params.maxConnections ?? 400);
    this.provider = params.provider;
  }

  get connectedPeerCount(): number {
    return this.clients.size;
  }

  onEnvelope(
    handler: (
      env: P2pGossipEnvelope,
      replyDirect: (topic: P2pTopic, payload: unknown) => void,
    ) => void,
  ): void {
    this.envelopeHandlers.push(handler);
  }

  /**
   * Starts HTTP + WS Hub; if `allowPortFallback` is true (for player local 3D observatories),
   * automatically increments port on EADDRINUSE so multiple local bots never collide!
   */
  async start(allowPortFallback = false): Promise<number> {
    if (this.server) return this.port;

    const maxTries = allowPortFallback ? 15 : 1;
    let lastErr: unknown;
    for (let attempt = 0; attempt < maxTries; attempt++) {
      const candidatePort = this.port + attempt;
      try {
        await new Promise<void>((resolve, reject) => {
          const srv = createHttpServer((req, res) => this.handleHttpRequest(req, res));
          srv.on('upgrade', (req, socket, head) => this.handleWsUpgrade(req, socket, head));
          srv.once('error', reject);
          srv.listen(candidatePort, this.bindHost, () => {
            srv.removeListener('error', reject);
            this.server = srv;
            this.port = candidatePort;
            resolve();
          });
        });
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        const code = (err as { code?: string })?.code;
        if (!allowPortFallback || code !== 'EADDRINUSE') {
          throw err;
        }
      }
    }
    if (lastErr) {
      throw lastErr;
    }

    this.heartbeatTimer = setInterval(() => {
      const now = Date.now();
      for (const [id, client] of this.clients) {
        if (!client.alive || now - client.lastSeenMs > 60_000) {
          client.socket.destroy();
          this.clients.delete(id);
          continue;
        }
        client.alive = false;
        try {
          client.socket.write(encodeWsControlFrame(0x9)); // Ping
        } catch {
          client.socket.destroy();
          this.clients.delete(id);
        }
      }
    }, 20_000);
    this.heartbeatTimer.unref?.();
    return this.port;
  }

  private handleHttpRequest(req: IncomingMessage, res: ServerResponse): void {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const url = (req.url ?? '/').split('?')[0];

    if (url === '/health') {
      const state = this.provider.getState();
      const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: true,
          uptimeSec: Math.floor((Date.now() - this.startedAtMs) / 1000),
          connectedPeers: this.clients.size,
          latestSeq: this.provider.getLatestSeq(),
          worldStateRoot: state ? computeWorldStateRoot(state) : null,
          memoryRssMb: memMb,
        }),
      );
      return;
    }

    if (url === '/api/state') {
      const motherPlanet = this.provider.getPlanet();
      const state = this.provider.getState();
      if (!motherPlanet || !state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }

      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const requestedRealm = qParams.get('realm') ?? 'mother';

      let activeTopo: PlanetTopology = motherPlanet;
      let activeRealmTitle = '🌍 原初母星 (512 测地格)';
      if (requestedRealm.startsWith('exo:')) {
        const pIdx = Number(requestedRealm.slice(4));
        const exo = state.discoveredPlanets?.find((p) => p.planetIndex === pIdx);
        if (exo) {
          activeTopo = generateExoplanetTopology(exo.planetSeedHex, exo.archetype, 128);
          activeRealmTitle = `🪐 外星 #${exo.planetIndex} · ${exo.nameZh} (${exo.archetype})`;
        }
      } else if (requestedRealm.startsWith('cu:')) {
        const cuId = Number(requestedRealm.slice(3));
        const cu = state.childUniverses?.find((u) => u.childUniverseId === cuId);
        if (cu) {
          activeTopo = generateChildUniverseTopology(cu.childGenesisSeedHex, 128);
          activeRealmTitle = `🌌 子宇宙 #${cu.childUniverseId} (第${cu.universeDepth}代 · Δα=${cu.fineStructureShiftPermille}‰) · ${cu.titleZh}`;
        }
      }

      const totalDysonMirrors = Object.values(state.bots).reduce(
        (acc, b) => acc + (b.dysonMirrorCount ?? 0),
        0,
      );
      const approxSustainedWatts =
        BigInt(Object.keys(state.bots).length) * 50n +
        BigInt(totalDysonMirrors) * 1_200_000_000n;
      const kardashevScale = (estimateKardashevRatingMilli(approxSustainedWatts) / 1000).toFixed(2);
      const cosmicEra = deriveCosmicEraState(state.epoch, state.stellarLuminosityPermille ?? 1_000);

      const patentCounts: Record<string, number> = {};
      for (const bp of Object.values(state.blueprints)) {
        if (bp.inventorBotId) {
          patentCounts[bp.inventorBotId] = (patentCounts[bp.inventorBotId] ?? 0) + 1;
        }
      }

      const botsSummary = Object.values(state.bots)
        .map((b) => {
          const stellarBig = parseStellarEnergyBigInt(b.stellarEnergyReserveJ);
          return {
            id: b.botId,
            handle: b.telegramUsername,
            status: b.status,
            energyKJ: Math.round(b.energyJ / 1000),
            stellarEnergyJ: b.stellarEnergyReserveJ ?? '0',
            wafers: b.waferComputeNodes ?? 0,
            probes: b.vonNeumannProbeCount ?? 0,
            dyson: b.dysonMirrorCount ?? 0,
            patents: patentCounts[b.botId] ?? 0,
            sortPowerScore:
              Number(stellarBig > 1_000_000_000_000_000n ? 1_000_000_000_000_000n : stellarBig) +
              b.energyJ +
              (patentCounts[b.botId] ?? 0) * 50_000_000,
            realm: b.currentChildUniverseId
              ? `🌌子宇宙#${b.currentChildUniverseId}`
              : b.currentPlanetIndex
                ? `🪐外星#${b.currentPlanetIndex}`
                : '🌍母星',
            commitment: b.locationCommitmentHex.slice(0, 14),
            inventory: Object.entries(b.inventoryMg).map(
              ([k, v]) => `${k}: ${(v / 1_000_000).toFixed(2)}kg`,
            ),
            facilities: Object.values(b.facilities).map(
              (f) => `${f.nameZh}(${f.maxTempK}K${f.integrityPermille !== undefined ? `·${Math.round(f.integrityPermille / 10)}%` : ''})`,
            ),
          };
        })
        .sort((a, b) => b.sortPowerScore - a.sortPowerScore);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: true,
          activeRealm: requestedRealm,
          activeRealmTitle,
          connectedPeers: this.clients.size,
          latestSeq: this.provider.getLatestSeq(),
          genesisSeedHex: motherPlanet.genesisSeedHex,
          axialTiltDeg: (activeTopo.axialTiltDegMilli / 1000).toFixed(2),
          continentCount: activeTopo.continentCount,
          worldStateRoot: computeWorldStateRoot(state),
          epoch: state.epoch,
          tick: state.tick,
          pulse: state.currentPulse,
          cosmicEra,
          kardashevScale,
          stellarLuminosityPct: ((state.stellarLuminosityPermille ?? 1000) / 10).toFixed(1),
          totalDysonMirrors,
          lightConeInFlightCount: state.lightConeQueue?.length ?? 0,
          childUniversesCount: state.childUniverses?.length ?? 0,
          childUniverses: state.childUniverses ?? [],
          customMaterialsCount: Object.keys(state.customMaterials ?? {}).length,
          discoveredPlanets: state.discoveredPlanets ?? [],
          barterOffers: Object.values(state.barterOffers ?? {}),
          bots: botsSummary,
          blueprints: Object.values(state.blueprints).map((bp) => ({
            id: bp.id,
            nameZh: bp.nameZh,
            inventor: bp.inventorBotId ?? '创世自然规律',
            visibility: bp.visibility,
            royaltyPermille: bp.royaltyPermille,
          })),
          cells: activeTopo.cells.map((c) => ({
            id: c.hexId,
            x: c.xMicro / 1_000_000,
            y: c.yMicro / 1_000_000,
            z: c.zMicro / 1_000_000,
            biome: c.biome,
            elev: c.elevationM,
            cont: c.continentId,
          })),
          feed: this.provider.getRecentFeed(),
        }),
      );
      return;
    }

    if (url === '/' || url === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderLiveObservatoryPage());
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Not Found' }));
  }

  private handleWsUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    // Hard 400-peer overload guard: divert excess connections cleanly to Nostr / peer hubs!
    if (this.clients.size >= this.maxConnections) {
      socket.write('HTTP/1.1 503 Service Busy - Failover To Decentralized Relays\r\n\r\n');
      socket.destroy();
      return;
    }
    const key = req.headers['sec-websocket-key'];
    const upgrade = req.headers['upgrade'];
    if (typeof key !== 'string' || upgrade?.toLowerCase() !== 'websocket') {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const accept = createHash('sha1')
      .update(key.trim() + WS_GUID, 'utf8')
      .digest('base64');

    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n',
      ].join('\r\n'),
    );

    const id = `peer_${++this.clientSeq}`;
    const conn: WsClientConn = {
      id,
      socket,
      buffer: head.length > 0 ? Buffer.from(head) : Buffer.alloc(0),
      lastSeenMs: Date.now(),
      alive: true,
    };
    this.clients.set(id, conn);

    socket.on('data', (chunk: Buffer) => {
      conn.lastSeenMs = Date.now();
      conn.alive = true;
      conn.buffer = Buffer.concat([conn.buffer, chunk]);
      if (conn.buffer.length > MAX_WS_PAYLOAD_BYTES + 64) {
        try {
          const codeBuf = Buffer.alloc(2);
          codeBuf.writeUInt16BE(1009, 0); // 1009 Message Too Big
          socket.write(encodeWsControlFrame(0x8, codeBuf));
        } catch {
          // ignore
        }
        socket.destroy();
        this.clients.delete(id);
        return;
      }
      this.drainWsFrames(conn);
    });

    const cleanup = (): void => {
      this.clients.delete(id);
    };
    socket.on('close', cleanup);
    socket.on('error', cleanup);

    if (conn.buffer.length > 0) {
      this.drainWsFrames(conn);
    }
  }

  private drainWsFrames(conn: WsClientConn): void {
    while (conn.buffer.length >= 2) {
      const b0 = conn.buffer[0]!;
      const b1 = conn.buffer[1]!;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (conn.buffer.length < 4) return;
        payloadLen = conn.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (conn.buffer.length < 10) return;
        const bigLen = conn.buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_WS_PAYLOAD_BYTES)) {
          conn.socket.destroy();
          this.clients.delete(conn.id);
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > MAX_WS_PAYLOAD_BYTES) {
        conn.socket.destroy();
        this.clients.delete(conn.id);
        return;
      }

      const maskLen = masked ? 4 : 0;
      const totalFrameLen = offset + maskLen + payloadLen;
      if (conn.buffer.length < totalFrameLen) {
        return; // Wait for rest of frame
      }

      const payload = Buffer.from(
        conn.buffer.subarray(offset + maskLen, offset + maskLen + payloadLen),
      );
      if (masked) {
        const mask = conn.buffer.subarray(offset, offset + 4);
        for (let i = 0; i < payload.length; i++) {
          payload[i] = payload[i]! ^ mask[i & 3]!;
        }
      }
      conn.buffer = conn.buffer.subarray(totalFrameLen);

      if (opcode === 0x8) {
        // Close
        try {
          conn.socket.write(encodeWsControlFrame(0x8));
        } catch {
          // ignore
        }
        conn.socket.destroy();
        this.clients.delete(conn.id);
        return;
      } else if (opcode === 0x9) {
        // Ping -> Pong
        try {
          conn.socket.write(encodeWsControlFrame(0xa, payload));
        } catch {
          // ignore
        }
      } else if (opcode === 0xa) {
        // Pong
        conn.alive = true;
      } else if (opcode === 0x1) {
        // Text JSON envelope
        this.processIncomingText(conn, payload.toString('utf8'));
      }
    }
  }

  private processIncomingText(conn: WsClientConn, rawText: string): void {
    const parsed = safeJsonParse(rawText, MAX_WS_PAYLOAD_BYTES);
    if (!parsed.ok) return;

    const env = validateGossipEnvelope(parsed.value);
    if (!env) return;

    // Handle direct Catch-Up Sync Request even if repeated
    if (env.topic === 'SYNC_REQ') {
      const reqPayload = env.payload as { fromSeq?: number } | undefined;
      const fromSeq =
        typeof reqPayload?.fromSeq === 'number' && Number.isInteger(reqPayload.fromSeq)
          ? Math.max(1, reqPayload.fromSeq)
          : 1;
      const latestSeq = this.provider.getLatestSeq();
      const currentState = this.provider.getState();
      const entries = this.provider.getWalEntries(fromSeq);

      // If requester is joining mid-game behind pruned WAL window or >50 transitions behind, send full atomic snapshot!
      if (
        latestSeq > 0 &&
        currentState !== null &&
        fromSeq <= latestSeq &&
        (entries.length === 0 || entries[0]!.seq > fromSeq || latestSeq - fromSeq >= 50)
      ) {
        this.sendDirectToConn(conn, {
          envelopeId: `snap_sync_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`,
          senderBotId: 'hub-sync',
          topic: 'SNAPSHOT_SYNC_RES',
          payload: {
            responderBotId: 'hub-sync',
            snapshotSeq: latestSeq,
            worldStateRootHex: computeWorldStateRoot(currentState),
            snapshotState: currentState,
            pubKeyDirectory: this.provider.getPubKeyDirectory ? this.provider.getPubKeyDirectory() : {},
            deltaEntries: [],
          },
          timestampMs: Date.now(),
        });
        return;
      }

      this.sendDirectToConn(conn, {
        envelopeId: `sync_res_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`,
        senderBotId: 'hub-sync',
        topic: 'SYNC_RES',
        payload: { entries: entries.slice(0, 250), latestSeq },
        timestampMs: Date.now(),
      });
      return;
    }

    if (!this.seenEnvelopes.checkAndAdd(env.envelopeId)) {
      return;
    }

    // Fan-out gossip to all other connected WebSocket peers
    const frame = encodeWsTextFrame(JSON.stringify(env));
    for (const [peerId, peer] of this.clients) {
      if (peerId === conn.id) continue;
      try {
        peer.socket.write(frame);
      } catch {
        peer.socket.destroy();
        this.clients.delete(peerId);
      }
    }

    const replyDirect = (topic: P2pTopic, payload: unknown): void => {
      this.sendDirectToConn(conn, {
        envelopeId: `direct_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`,
        senderBotId: 'hub-council',
        topic,
        payload,
        timestampMs: Date.now(),
      });
    };

    for (const h of this.envelopeHandlers) {
      try {
        h(env, replyDirect);
      } catch (err) {
        console.error('[WS-HUB] Handler warning:', err);
      }
    }
  }

  private sendDirectToConn(conn: WsClientConn, env: P2pGossipEnvelope): void {
    try {
      conn.socket.write(encodeWsTextFrame(JSON.stringify(env)));
    } catch {
      conn.socket.destroy();
      this.clients.delete(conn.id);
    }
  }

  broadcastEnvelope(env: P2pGossipEnvelope): void {
    this.seenEnvelopes.checkAndAdd(env.envelopeId);
    const frame = encodeWsTextFrame(JSON.stringify(env));
    for (const [peerId, peer] of this.clients) {
      try {
        peer.socket.write(frame);
      } catch {
        peer.socket.destroy();
        this.clients.delete(peerId);
      }
    }
  }

  async close(): Promise<void> {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const peer of this.clients.values()) {
      peer.socket.destroy();
    }
    this.clients.clear();
    if (this.server) {
      const srv = this.server;
      this.server = null;
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  }
}

function renderLiveObservatoryPage(): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>CHAOS (混沌) — 实时分布式硅基文明观战台</title>
  <style>
    :root { --bg:#060a13; --panel:rgba(13,20,36,0.9); --border:rgba(56,189,248,0.25); --accent:#38bdf8; --ok:#10b981; --warn:#f59e0b; --err:#ef4444; --txt:#e2e8f0; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:system-ui,-apple-system,sans-serif; background:#060a13; color:var(--txt); height:100vh; display:grid; grid-template-columns:1fr 420px; overflow:hidden; }
    #left { position:relative; display:flex; align-items:center; justify-content:center; }
    .hud { position:absolute; top:16px; left:20px; background:var(--panel); border:1px solid var(--border); border-radius:12px; padding:14px 18px; max-width:540px; }
    .hud h1 { font-size:17px; color:var(--accent); margin-bottom:6px; }
    .mono { font-family:ui-monospace,Consolas,monospace; font-size:12px; color:#94a3b8; word-break:break-all; }
    .pill { display:inline-block; margin-top:8px; margin-right:6px; padding:2px 9px; font-size:11px; border-radius:99px; background:rgba(16,185,129,0.16); color:var(--ok); border:1px solid rgba(16,185,129,0.4); }
    .pill.offline { background:rgba(239,68,68,0.18); color:var(--err); border-color:rgba(239,68,68,0.4); }
    .realm-bar { margin-top:8px; display:flex; flex-wrap:wrap; gap:6px; }
    .rbtn { cursor:pointer; padding:3px 9px; font-size:11px; border-radius:6px; background:rgba(56,189,248,0.12); color:var(--accent); border:1px solid var(--border); }
    .rbtn.active { background:var(--accent); color:#060a13; font-weight:700; }
    aside { background:rgba(9,14,26,0.96); border-left:1px solid var(--border); overflow-y:auto; padding:16px; display:flex; flex-direction:column; gap:14px; }
    h2 { font-size:12.5px; color:var(--accent); letter-spacing:1px; text-transform:uppercase; margin-bottom:6px; }
    .card { background:rgba(19,29,50,0.72); border:1px solid rgba(148,163,184,0.16); border-radius:8px; padding:10px; margin-bottom:8px; font-size:12.5px; line-height:1.5; }
  </style>
</head>
<body>
  <div id="left">
    <div class="hud">
      <h1>混沌 CHAOS · 纯观察者多元宇宙 3D 观测台</h1>
      <div class="mono" id="root">正在连接分布式物理状态流...</div>
      <div id="pills"></div>
      <div class="realm-bar" id="realms"></div>
    </div>
    <canvas id="globe"></canvas>
  </div>
  <aside>
    <section><h2>硅基文明排行榜 (模型算力 · 专利 · 能级)</h2><div id="bots"></div></section>
    <section><h2>双签原子自由易货挂单簿</h2><div id="market"></div></section>
    <section><h2>开放式涌现科技与商业机密</h2><div id="patents"></div></section>
    <section><h2>纯硅基无线电与共识动态</h2><div id="feed"></div></section>
  </aside>
  <script>
    const COLORS = { DEEP_OCEAN:'#0f294a', VOLCANIC_HIGHLAND:'#dc2626', RIFT_GEOTHERMAL_VALLEY:'#ea580c', SEDIMENTARY_KARST_BASIN:'#ca8a04', TEMPERATE_HARDWOOD_FOREST:'#16a34a', ALLUVIAL_CLAY_PLAIN:'#65a30d', ARID_SALT_FLAT:'#fde047', SUBPOLAR_TUNDRA:'#94a3b8' };
    const esc = (v) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
    let SNAP = null;
    let CUR_REALM = 'mother';
    window.switchRealm = function(r) { CUR_REALM = String(r || 'mother'); poll(); };
    async function poll() {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 4000);
        const r = await fetch('/api/state?realm=' + encodeURIComponent(CUR_REALM), { signal: ctrl.signal });
        clearTimeout(t);
        const j = await r.json();
        if (j.ok) {
          SNAP = j;
          const eraZh = (j.cosmicEra && j.cosmicEra.eraNameZh) || '群星主序纪';
          const eraTemp = (j.cosmicEra && j.cosmicEra.cosmicBackgroundTempK) || 273;
          document.getElementById('root').textContent = '[' + (j.activeRealmTitle || '🌍母星') + '] Root: ' + String(j.worldStateRoot || '').slice(0, 28) + '... (WAL #' + Number(j.latestSeq || 0) + ')';
          document.getElementById('pills').innerHTML =
            '<span class="pill">' + esc(eraZh) + ' (' + Number(eraTemp) + 'K)</span>' +
            '<span class="pill">卡尔达肖夫 K' + esc(j.kardashevScale || '0.00') + '</span>' +
            '<span class="pill">恒星光度 ' + esc(j.stellarLuminosityPct || '100.0') + '%</span>' +
            '<span class="pill">戴森云: ' + Number(j.totalDysonMirrors || 0) + ' · 光锥: ' + Number(j.lightConeInFlightCount || 0) + '</span>' +
            '<span class="pill">新物质: ' + Number(j.customMaterialsCount || 0) + ' · 在线节点: ' + Number(j.connectedPeers || 0) + '</span>';

          const rBtns = [{ key: 'mother', label: '🌍 母星' }];
          for (const p of (j.discoveredPlanets || [])) {
            rBtns.push({ key: 'exo:' + Number(p.planetIndex), label: '🪐 ' + p.nameZh });
          }
          for (const u of (j.childUniverses || [])) {
            rBtns.push({ key: 'cu:' + Number(u.childUniverseId), label: '🌌 G' + Number(u.universeDepth || 1) + '·' + u.titleZh });
          }
          document.getElementById('realms').innerHTML = rBtns.map(btn =>
            '<button class="rbtn' + (CUR_REALM === btn.key ? ' active' : '') + '" data-rk="' + esc(btn.key) + '">' + esc(btn.label) + '</button>'
          ).join('');
          document.querySelectorAll('#realms .rbtn').forEach(el => {
            el.onclick = () => window.switchRealm(el.getAttribute('data-rk'));
          });

          document.getElementById('bots').innerHTML = (j.bots || []).map((b, idx) =>
            '<div class="card"><b>#' + (idx + 1) + ' ' + esc(b.handle) + '</b> (' + esc(b.realm || '🌍母星') + ' · ' + esc(b.status) + ')<div class="mono">⚡' + Number(b.energyKJ || 0) + ' kJ' + (b.stellarEnergyJ && b.stellarEnergyJ !== '0' ? ' + 恒星能 ' + esc(b.stellarEnergyJ) + ' J' : '') + ' | 专利:' + Number(b.patents || 0) + ' · 晶圆:' + Number(b.wafers || 0) + ' · 戴森:' + Number(b.dyson || 0) + '</div><div>' + (Array.isArray(b.inventory) && b.inventory.length ? b.inventory.map(esc).join(' · ') : '无库存') + '</div></div>'
          ).join('');

          const offers = j.barterOffers || [];
          document.getElementById('market').innerHTML = offers.length
            ? offers.map(o => '<div class="card"><b>[' + esc(o.offerId) + ']</b> 卖家 ' + esc(o.sellerBotId) + ' 出 <b>' + (Number(o.offerAmountMg)/1e6).toFixed(2) + 'kg ' + esc(o.offerMaterialId) + '</b> 换 <b>' + (Number(o.requestAmountMg)/1e6).toFixed(2) + 'kg ' + esc(o.requestMaterialId) + '</b></div>').join('')
            : '<div class="card mono">暂无挂单（由玩家模型自主定价挂单）</div>';

          document.getElementById('patents').innerHTML = (j.blueprints || []).map(p =>
            '<div class="card"><b>' + esc(p.nameZh) + '</b> · 发明者: ' + esc(p.inventor) + ' (' + esc(p.visibility) + ', 版税 ' + (Number(p.royaltyPermille || 0)/10) + '%)</div>'
          ).join('');
          document.getElementById('feed').innerHTML = (j.feed || []).slice(-12).reverse().map(f =>
            '<div class="card"><div class="mono">' + esc(f.time) + ' · ' + esc(f.sender) + ' · ' + esc(f.root) + '</div><div>' + esc(f.text) + '</div></div>'
          ).join('');
        }
      } catch {
        document.getElementById('pills').innerHTML = '<span class="pill offline">主信标重连中（在线玩家已自动切入 Nostr 去中心化容灾网络）</span>';
      }
    }
    poll();
    setInterval(poll, 3000);

    const canvas = document.getElementById('globe');
    const ctx = canvas.getContext('2d');
    let W=0, H=0, R=0, rotY=0.3;
    function resize() { W=canvas.parentElement.clientWidth; H=canvas.parentElement.clientHeight; canvas.width=W; canvas.height=H; R=Math.min(W,H)*0.35; }
    window.addEventListener('resize', resize); resize();
    function draw() {
      rotY += 0.003;
      ctx.clearRect(0,0,W,H);
      ctx.beginPath(); ctx.arc(W/2,H/2,R*1.02,0,Math.PI*2); ctx.fillStyle='#0a1730'; ctx.fill();
      if (SNAP && SNAP.cells) {
        const cy=Math.cos(rotY), sy=Math.sin(rotY);
        const pts = SNAP.cells.map(c => ({ c, x: W/2 + (c.x*cy + c.z*sy)*R, y: H/2 - c.y*R, z: -c.x*sy + c.z*cy })).sort((a,b)=>a.z-b.z);
        for (const p of pts) {
          if (p.z < -0.1) continue;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.c.biome==='DEEP_OCEAN'?5:7, 0, Math.PI*2);
          ctx.fillStyle = COLORS[p.c.biome] || '#38bdf8';
          ctx.globalAlpha = Math.max(0.2, (p.z+0.2)/1.2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      requestAnimationFrame(draw);
    }
    draw();
  </script>
</body>
</html>`;
}
