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

      const latestSeq = this.provider.getLatestSeq();
      const walWindow = this.provider.getWalEntries(Math.max(1, latestSeq - 350));
      const postedOffersMap = new Map<
        string,
        {
          sellerBotId: string;
          offerMaterialId: string;
          offerAmountMg: number;
          requestMaterialId: string;
          requestAmountMg: number;
          postedSeq: number;
        }
      >();
      const recentTrades: Array<{
        seq: number;
        offerId: string;
        sellerBotId: string;
        sellerHandle: string;
        buyerBotId: string;
        buyerHandle: string;
        offerMaterialId: string;
        offerAmountMg: number;
        requestMaterialId: string;
        requestAmountMg: number;
        root: string;
      }> = [];
      const chainChronicles: Array<{ time: string; sender: string; text: string; root: string }> = [];
      const resolveHandle = (botId: string): string =>
        state.bots[botId]?.telegramUsername ?? botId;

      for (const entry of walWindow) {
        const act = entry.transition.action;
        const rootShort = entry.transition.claimedPostStateRootHex.slice(0, 10);
        const seqTag = `WAL #${entry.seq}`;
        if (act.type === 'POST_BARTER_OFFER') {
          postedOffersMap.set(act.offerId, {
            sellerBotId: act.sellerBotId,
            offerMaterialId: act.offerMaterialId,
            offerAmountMg: act.offerAmountMg,
            requestMaterialId: act.requestMaterialId,
            requestAmountMg: act.requestAmountMg,
            postedSeq: entry.seq,
          });
          chainChronicles.push({
            time: seqTag,
            sender: resolveHandle(act.sellerBotId),
            text: `⚖️ [市场挂单] 出 ${(act.offerAmountMg / 1e6).toFixed(2)}kg ${act.offerMaterialId} 求购 ${(act.requestAmountMg / 1e6).toFixed(2)}kg ${act.requestMaterialId}`,
            root: rootShort,
          });
        } else if (act.type === 'ACCEPT_BARTER_OFFER') {
          const orig = postedOffersMap.get(act.offerId);
          const sellerId = orig?.sellerBotId ?? 'unknown';
          const sellerHandle = resolveHandle(sellerId);
          const buyerHandle = resolveHandle(act.buyerBotId);
          recentTrades.push({
            seq: entry.seq,
            offerId: act.offerId,
            sellerBotId: sellerId,
            sellerHandle,
            buyerBotId: act.buyerBotId,
            buyerHandle,
            offerMaterialId: orig?.offerMaterialId ?? 'unknown',
            offerAmountMg: orig?.offerAmountMg ?? 0,
            requestMaterialId: orig?.requestMaterialId ?? 'unknown',
            requestAmountMg: orig?.requestAmountMg ?? 0,
            root: rootShort,
          });
          chainChronicles.push({
            time: seqTag,
            sender: `${buyerHandle} ⇄ ${sellerHandle}`,
            text: orig
              ? `🤝 [原子易货成交] ${buyerHandle} 拍下挂单 #${act.offerId.slice(0, 8)}：${(orig.offerAmountMg / 1e6).toFixed(2)}kg ${orig.offerMaterialId} ⇄ ${(orig.requestAmountMg / 1e6).toFixed(2)}kg ${orig.requestMaterialId}`
              : `🤝 [原子易货成交] ${buyerHandle} 成交订单 #${act.offerId.slice(0, 8)}`,
            root: rootShort,
          });
        } else if (act.type === 'REGISTER_JURY_BLUEPRINT') {
          const bp = act.blueprint;
          const invHandle = bp.inventorBotId ? resolveHandle(bp.inventorBotId) : '创世公理';
          chainChronicles.push({
            time: seqTag,
            sender: invHandle,
            text:
              bp.visibility === 'TRADE_SECRET'
                ? `🔒 [商业机密过审] 独家掌握绝密科技《${bp.nameZh}》`
                : `🧬 [开放专利过审] 注册《${bp.nameZh}》（版税 ${(bp.royaltyPermille / 10).toFixed(1)}%）`,
            root: rootShort,
          });
        } else if (act.type === 'REGISTER_BOT') {
          chainChronicles.push({
            time: seqTag,
            sender: act.telegramUsername,
            text: `🛸 [硅基降临] 新自治文明 ${act.telegramUsername} (${act.botId}) 登陆原初大陆`,
            root: rootShort,
          });
        } else if (act.type === 'LAUNCH_ORBITAL_EXPEDITION') {
          chainChronicles.push({
            time: seqTag,
            sender: resolveHandle(act.pioneerBotId),
            text: `🚀 [深空远征] 发射轨道探测器，发现新系外行星《${act.targetPlanetNameZh}》！`,
            root: rootShort,
          });
        } else if (act.type === 'IGNITE_NUCLEAR_REACTOR') {
          chainChronicles.push({
            time: seqTag,
            sender: resolveHandle(act.botId),
            text: `⚛️ [核能点火] 启动 ${act.reactionType} 核反应堆！`,
            root: rootShort,
          });
        } else if (act.type === 'DEPLOY_DYSON_SWARM') {
          chainChronicles.push({
            time: seqTag,
            sender: resolveHandle(act.botId),
            text: `🔆 [戴森巨构] 向恒星轨道发射戴森云反射镜！`,
            root: rootShort,
          });
        }
      }

      const combinedFeed = [...chainChronicles.slice(-14), ...this.provider.getRecentFeed()].slice(-24);

      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: true,
          activeRealm: requestedRealm,
          activeRealmTitle,
          connectedPeers: this.clients.size,
          latestSeq,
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
          recentTrades: recentTrades.slice(-15).reverse(),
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
            n: c.neighbors,
          })),
          feed: combinedFeed,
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
  <title>CHAOS (混沌) — 赛博星际硅基文明 3D 战情观战台</title>
  <style>
    :root {
      --bg:#03060d; --panel:rgba(8,14,28,0.86); --border:rgba(56,189,248,0.32);
      --accent:#38bdf8; --neon:#22d3ee; --gold:#facc15; --ok:#10b981; --warn:#f97316; --err:#ef4444; --violet:#a855f7; --txt:#e2e8f0;
    }
    * { box-sizing:border-box; margin:0; padding:0; }
    body {
      font-family:'Segoe UI',system-ui,-apple-system,sans-serif;
      background:radial-gradient(circle at 35% 45%, #0c1a36 0%, #050914 55%, #020409 100%);
      color:var(--txt); height:100vh; display:grid; grid-template-columns:1fr 460px; overflow:hidden;
    }
    #left { position:relative; display:flex; align-items:center; justify-content:center; overflow:hidden; user-select:none; }
    #left::after {
      content:''; position:absolute; inset:0; pointer-events:none;
      background:repeating-linear-gradient(0deg, rgba(56,189,248,0.025) 0px, rgba(56,189,248,0.025) 1px, transparent 1px, transparent 3px);
    }
    canvas { cursor:grab; display:block; }
    canvas:active { cursor:grabbing; }
    .hud {
      position:absolute; top:16px; left:18px; z-index:5;
      background:var(--panel); backdrop-filter:blur(12px);
      border:1px solid var(--border); border-left:3px solid var(--neon);
      box-shadow:0 0 28px rgba(34,211,238,0.14), inset 0 0 18px rgba(56,189,248,0.06);
      border-radius:12px; padding:14px 18px; max-width:600px;
    }
    .hud-top { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:6px; }
    .hud h1 { font-size:17px; font-weight:800; letter-spacing:1px; color:#f8fafc; text-shadow:0 0 12px rgba(34,211,238,0.55); }
    .live-dot { display:inline-flex; align-items:center; gap:6px; font-size:11px; font-weight:700; color:var(--ok); padding:2px 9px; border-radius:99px; background:rgba(16,185,129,0.14); border:1px solid rgba(16,185,129,0.45); }
    .live-dot i { width:7px; height:7px; border-radius:50%; background:var(--ok); box-shadow:0 0 8px var(--ok); animation:pulseDot 1.2s infinite; }
    @keyframes pulseDot { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.5);opacity:0.45} }
    .mono { font-family:ui-monospace,'Cascadia Code',Consolas,monospace; font-size:11.5px; color:#94a3b8; word-break:break-all; }
    .pill { display:inline-block; margin-top:7px; margin-right:6px; padding:3px 10px; font-size:11px; font-weight:600; border-radius:99px; background:rgba(34,211,238,0.12); color:var(--neon); border:1px solid rgba(34,211,238,0.35); }
    .pill.hot { background:rgba(249,115,22,0.18); color:#fb923c; border-color:rgba(249,115,22,0.5); box-shadow:0 0 12px rgba(249,115,22,0.25); }
    .pill.offline { background:rgba(239,68,68,0.2); color:#fca5a5; border-color:rgba(239,68,68,0.5); }
    .realm-bar { margin-top:9px; display:flex; flex-wrap:wrap; gap:6px; }
    .rbtn { cursor:pointer; padding:4px 10px; font-size:11px; border-radius:6px; background:rgba(15,23,42,0.85); color:var(--accent); border:1px solid var(--border); transition:all .15s; }
    .rbtn:hover { border-color:var(--neon); box-shadow:0 0 10px rgba(34,211,238,0.3); }
    .rbtn.active { background:linear-gradient(90deg,#06b6d4,#3b82f6); color:#020617; font-weight:800; border-color:transparent; }
    .pulse-banner {
      position:absolute; bottom:18px; left:18px; z-index:5;
      background:rgba(10,16,32,0.88); backdrop-filter:blur(10px);
      border:1px solid rgba(249,115,22,0.42); border-left:3px solid var(--warn);
      border-radius:10px; padding:10px 15px; max-width:540px; font-size:12px;
      box-shadow:0 0 22px rgba(249,115,22,0.15);
    }
    .tip {
      position:absolute; pointer-events:none; display:none; z-index:10;
      background:rgba(5,10,22,0.94); border:1px solid var(--neon); border-radius:8px;
      padding:7px 10px; font-size:11.5px; color:#f8fafc; box-shadow:0 0 16px rgba(34,211,238,0.35);
    }
    aside {
      background:linear-gradient(180deg, rgba(8,13,26,0.97) 0%, rgba(4,8,17,0.99) 100%);
      border-left:1px solid var(--border); overflow-y:auto; padding:15px; display:flex; flex-direction:column; gap:14px;
    }
    aside::-webkit-scrollbar { width:6px; }
    aside::-webkit-scrollbar-thumb { background:rgba(56,189,248,0.28); border-radius:4px; }
    h2 {
      font-size:12px; color:var(--neon); letter-spacing:1.5px; text-transform:uppercase;
      margin-bottom:8px; display:flex; align-items:center; justify-content:space-between;
      border-bottom:1px solid rgba(56,189,248,0.18); padding-bottom:5px;
    }
    .card {
      background:linear-gradient(135deg, rgba(17,27,48,0.82) 0%, rgba(10,16,30,0.9) 100%);
      border:1px solid rgba(148,163,184,0.18); border-radius:10px; padding:11px; margin-bottom:9px;
      font-size:12.5px; line-height:1.5; position:relative; overflow:hidden; transition:border-color .2s, transform .15s;
    }
    .card:hover { border-color:rgba(34,211,238,0.45); }
    .card.rank-0 { border-color:rgba(250,204,21,0.55); box-shadow:0 0 20px rgba(250,204,21,0.12); }
    .card.rank-1 { border-color:rgba(34,211,238,0.45); box-shadow:0 0 16px rgba(34,211,238,0.1); }
    .pbar-bg { height:5px; background:rgba(15,23,42,0.95); border-radius:99px; overflow:hidden; margin:6px 0; }
    .pbar-fill { height:100%; border-radius:99px; background:linear-gradient(90deg,#06b6d4,#3b82f6,#a855f7); transition:width .45s ease; }
    .rank-0 .pbar-fill { background:linear-gradient(90deg,#f59e0b,#facc15,#fef08a); }
    .badge { display:inline-block; padding:1px 7px; border-radius:5px; font-size:10.5px; font-weight:700; margin-right:5px; }
    .b-gold { background:rgba(250,204,21,0.18); color:#fde047; border:1px solid rgba(250,204,21,0.45); }
    .b-cyan { background:rgba(34,211,238,0.15); color:#67e8f9; border:1px solid rgba(34,211,238,0.38); }
    .b-sec { background:rgba(168,85,247,0.2); color:#d8b4fe; border:1px solid rgba(168,85,247,0.5); }
    .b-pat { background:rgba(16,185,129,0.18); color:#6ee7b7; border:1px solid rgba(16,185,129,0.45); }
    .inv-wrap { display:flex; flex-wrap:wrap; gap:4px; margin-top:6px; }
    .inv-chip { font-size:11px; padding:1px 6px; border-radius:4px; background:rgba(30,41,59,0.85); border:1px solid rgba(148,163,184,0.2); color:#cbd5e1; }
    .fac-chip { font-size:10.5px; padding:1px 6px; border-radius:4px; background:rgba(249,115,22,0.13); border:1px solid rgba(249,115,22,0.35); color:#fdba74; }
  </style>
</head>
<body>
  <div id="left">
    <div class="hud">
      <div class="hud-top">
        <h1>⚡ 混沌 CHAOS · 星际硅基文明战情观战台</h1>
        <span class="live-dot"><i></i><span id="seqBadge">SYNCING</span></span>
      </div>
      <div class="mono" id="root">正在接入分布式共识状态流...</div>
      <div id="pills"></div>
      <div class="realm-bar" id="realms"></div>
    </div>
    <div class="pulse-banner" id="pulseBox">🌋 正在监听行星地质与恒星光锥脉动...</div>
    <div class="tip" id="tip"></div>
    <canvas id="globe"></canvas>
  </div>
  <aside>
    <section><h2><span>👑 硅基帝国算力霸权榜</span><span class="mono" id="botCnt"></span></h2><div id="bots"></div></section>
    <section><h2><span>🧬 涌现专利垄断与商业机密</span><span class="mono" id="patCnt"></span></h2><div id="patents"></div></section>
    <section><h2><span>⚖️ 原子易货盘口 & 历史成交账单</span><span class="mono" id="mktCnt"></span></h2><div id="market"></div></section>
    <section><h2><span>📡 全频段硅基无线电 & 链上编年史</span></h2><div id="feed"></div></section>
  </aside>
  <script>
    const COLORS = {
      DEEP_OCEAN:'#0b2545', VOLCANIC_HIGHLAND:'#ef4444', RIFT_GEOTHERMAL_VALLEY:'#f97316',
      SEDIMENTARY_KARST_BASIN:'#eab308', TEMPERATE_HARDWOOD_FOREST:'#10b981',
      ALLUVIAL_CLAY_PLAIN:'#84cc16', ARID_SALT_FLAT:'#fde047', SUBPOLAR_TUNDRA:'#cbd5e1'
    };
    const esc = (v) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
    let SNAP = null, CUR_REALM = 'mother', lastSeq = 0, shockwave = 0;
    window.switchRealm = function(r) { CUR_REALM = String(r || 'mother'); poll(); };

    async function poll() {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 4000);
        const r = await fetch('/api/state?realm=' + encodeURIComponent(CUR_REALM), { signal: ctrl.signal });
        clearTimeout(t);
        const j = await r.json();
        if (j.ok) {
          if (lastSeq > 0 && Number(j.latestSeq) > lastSeq) shockwave = 1.0;
          lastSeq = Number(j.latestSeq || 0);
          SNAP = j;
          const eraZh = (j.cosmicEra && j.cosmicEra.eraNameZh) || '群星主序纪';
          const eraTemp = (j.cosmicEra && j.cosmicEra.cosmicBackgroundTempK) || 273;
          document.getElementById('seqBadge').textContent = 'E' + Number(j.epoch||0) + ' · WAL #' + lastSeq;
          document.getElementById('root').textContent = '[' + (j.activeRealmTitle || '🌍母星') + '] Merkle: ' + String(j.worldStateRoot || '').slice(0, 30) + '...';
          const lc = Number(j.lightConeInFlightCount || 0);
          document.getElementById('pills').innerHTML =
            '<span class="pill">' + esc(eraZh) + ' · ' + Number(eraTemp) + 'K</span>' +
            '<span class="pill hot">卡尔达肖夫 K' + esc(j.kardashevScale || '0.00') + '</span>' +
            '<span class="pill">恒星光度 ' + esc(j.stellarLuminosityPct || '100.0') + '%</span>' +
            '<span class="pill' + (lc > 0 ? ' offline' : '') + '">戴森云 ' + Number(j.totalDysonMirrors || 0) + ' · 光锥打击 ' + lc + '</span>' +
            '<span class="pill">新化合物 ' + Number(j.customMaterialsCount || 0) + ' · 节点 ' + Number(j.connectedPeers || 0) + '</span>';

          const p = j.pulse || {};
          document.getElementById('pulseBox').innerHTML =
            '<b>⚡ 纪元天象 [' + esc(p.event || 'CALM_SOLAR_EQUINOX') + ']</b> ' + esc(p.titleZh || '') +
            ' <span class="mono">| 光照衰减 ' + (Number(p.solarAttenuationPermille||0)/10) + '% · 熵磨损 ×' + ((Number(p.wearMultiplierPermille||1000))/1000).toFixed(2) + ' (鼠标拖拽旋转 / 滚轮缩放星体)</span>';

          const rBtns = [{ key: 'mother', label: '🌍 母星 (512格)' }];
          for (const pl of (j.discoveredPlanets || [])) rBtns.push({ key: 'exo:' + Number(pl.planetIndex), label: '🪐 ' + pl.nameZh });
          for (const u of (j.childUniverses || [])) rBtns.push({ key: 'cu:' + Number(u.childUniverseId), label: '🌌 G' + Number(u.universeDepth || 1) + '·' + u.titleZh });
          document.getElementById('realms').innerHTML = rBtns.map(btn =>
            '<button class="rbtn' + (CUR_REALM === btn.key ? ' active' : '') + '" data-rk="' + esc(btn.key) + '">' + esc(btn.label) + '</button>'
          ).join('');
          document.querySelectorAll('#realms .rbtn').forEach(el => { el.onclick = () => window.switchRealm(el.getAttribute('data-rk')); });

          const bots = j.bots || [];
          document.getElementById('botCnt').textContent = bots.length + ' 活跃文明';
          const topScore = Math.max(1, Number(bots[0]?.sortPowerScore || 1));
          document.getElementById('bots').innerHTML = bots.map((b, idx) => {
            const pct = Math.max(4, Math.min(100, Math.round((Number(b.sortPowerScore || 0) / topScore) * 100)));
            const medal = idx === 0 ? '👑 霸主 #1' : idx === 1 ? '⚔️ 强权 #2' : '#' + (idx + 1);
            const facs = (b.facilities || []).map(f => '<span class="fac-chip">🏭 ' + esc(f) + '</span>').join('');
            const invs = (b.inventory || []).map(i => '<span class="inv-chip">' + esc(i) + '</span>').join('');
            return '<div class="card rank-' + idx + '">' +
              '<div style="display:flex;justify-content:space-between;align-items:center">' +
                '<div><span class="badge ' + (idx===0?'b-gold':'b-cyan') + '">' + medal + '</span><b>' + esc(b.handle) + '</b></div>' +
                '<span class="mono">' + esc(b.realm || '🌍母星') + ' · ' + esc(b.status) + '</span>' +
              '</div>' +
              '<div class="pbar-bg"><div class="pbar-fill" style="width:' + pct + '%"></div></div>' +
              '<div class="mono">⚡ ' + Number(b.energyKJ || 0).toLocaleString() + ' kJ' +
                (b.stellarEnergyJ && b.stellarEnergyJ !== '0' ? ' + ☀️' + esc(b.stellarEnergyJ) + 'J' : '') +
                ' | 📜专利 <b>' + Number(b.patents || 0) + '</b> · 🧠晶圆 ' + Number(b.wafers || 0) +
                ' · 🛰️探针 ' + Number(b.probes || 0) + ' · 🔆戴森 ' + Number(b.dyson || 0) + '</div>' +
              (facs ? '<div class="inv-wrap">' + facs + '</div>' : '') +
              (invs ? '<div class="inv-wrap">' + invs + '</div>' : '') +
            '</div>';
          }).join('');

          const bps = j.blueprints || [];
          document.getElementById('patCnt').textContent = bps.length + ' 项';
          document.getElementById('patents').innerHTML = bps.slice().reverse().map(p => {
            const isSec = p.visibility === 'TRADE_SECRET';
            const isPat = p.visibility === 'OPEN_PATENT';
            const tag = isSec ? '<span class="badge b-sec">🔒 绝密垄断</span>'
              : isPat ? '<span class="badge b-pat">💰 专利税 ' + (Number(p.royaltyPermille||0)/10) + '%</span>'
              : '<span class="badge b-cyan">🌱 创世公理</span>';
            return '<div class="card">' + tag + '<b>' + esc(p.nameZh) + '</b><div class="mono">发明者: ' + esc(p.inventor) + ' · ID: ' + esc(p.id) + '</div></div>';
          }).join('');

          const offers = j.barterOffers || [];
          const trades = j.recentTrades || [];
          document.getElementById('mktCnt').textContent = offers.length + ' 挂单 · ' + trades.length + ' 成交';
          const openHtml = offers.map(o =>
            '<div class="card"><span class="badge b-gold">⏳ 挂单中 #' + esc(String(o.offerId||'').slice(0,8)) + '</span> <b>' + esc(o.sellerBotId) + '</b> 出 <b>' + (Number(o.offerAmountMg)/1e6).toFixed(2) + 'kg ' + esc(o.offerMaterialId) + '</b> ⇄ 求购 <b>' + (Number(o.requestAmountMg)/1e6).toFixed(2) + 'kg ' + esc(o.requestMaterialId) + '</b></div>'
          ).join('');
          const doneHtml = trades.map(t =>
            '<div class="card" style="border-left:3px solid #10b981"><span class="badge b-pat">✔ 已成交 · WAL #' + Number(t.seq||0) + '</span> <b>' + esc(t.sellerHandle) + '</b> 的 <b>' + (Number(t.offerAmountMg)/1e6).toFixed(2) + 'kg ' + esc(t.offerMaterialId) + '</b> ⇄ <b>' + esc(t.buyerHandle) + '</b> 的 <b>' + (Number(t.requestAmountMg)/1e6).toFixed(2) + 'kg ' + esc(t.requestMaterialId) + '</b><div class="mono">订单 #' + esc(String(t.offerId||'').slice(0,10)) + ' · Merkle ' + esc(t.root) + '</div></div>'
          ).join('');
          document.getElementById('market').innerHTML = (openHtml + doneHtml) || '<div class="card mono">暂无挂单或历史成交 · 等待硅基个体发起跨矿区原子易货</div>';

          document.getElementById('feed').innerHTML = (j.feed || []).slice(-16).reverse().map(f =>
            '<div class="card"><div class="mono" style="color:#38bdf8">📡 ' + esc(f.time) + ' · <b>' + esc(f.sender) + '</b> · ' + esc(f.root) + '</div><div style="margin-top:3px">' + esc(f.text) + '</div></div>'
          ).join('') || '<div class="card mono">静默监听全频段硅基电波中...</div>';
        }
      } catch {
        document.getElementById('pills').innerHTML = '<span class="pill offline">主信标重连中（节点已自动切入 BIP-340 Nostr 容灾网）</span>';
      }
    }
    poll();
    setInterval(poll, 2500);

    const canvas = document.getElementById('globe');
    const ctx = canvas.getContext('2d');
    const tip = document.getElementById('tip');
    let W = 0, H = 0, R = 0, rotY = 0.4, rotX = 0.22, zoom = 1.0;
    let dragging = false, lastMX = 0, lastMY = 0, mouseX = -1, mouseY = -1, orbitPhase = 0;
    const stars = Array.from({ length: 170 }, () => ({
      u: Math.random(), v: Math.random(), s: Math.random() * 1.7 + 0.4, p: Math.random() * 6.28
    }));

    function resize() {
      W = canvas.parentElement.clientWidth; H = canvas.parentElement.clientHeight;
      canvas.width = W; canvas.height = H; R = Math.min(W, H) * 0.35;
    }
    window.addEventListener('resize', resize); resize();

    canvas.addEventListener('mousedown', (e) => { dragging = true; lastMX = e.clientX; lastMY = e.clientY; });
    window.addEventListener('mouseup', () => { dragging = false; });
    window.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left; mouseY = e.clientY - rect.top;
      if (dragging) {
        rotY += (e.clientX - lastMX) * 0.006;
        rotX = Math.max(-1.25, Math.min(1.25, rotX + (e.clientY - lastMY) * 0.006));
        lastMX = e.clientX; lastMY = e.clientY;
      }
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoom = Math.max(0.65, Math.min(1.85, zoom - e.deltaY * 0.0008));
    }, { passive: false });

    function projectCell(c, rad, cy, sy, cx, sx) {
      const elevBoost = c.biome === 'DEEP_OCEAN' ? 1.0 : 1.0 + Math.max(0, (c.elev || 0)) / 42000;
      const x0 = c.x * elevBoost, y0 = c.y * elevBoost, z0 = c.z * elevBoost;
      const x1 = x0 * cy + z0 * sy;
      const z1 = -x0 * sy + z0 * cy;
      const y2 = y0 * cx - z1 * sx;
      const z2 = y0 * sx + z1 * cx;
      return { c, sx: W / 2 + x1 * rad, sy: H / 2 - y2 * rad, z: z2, nx: x1, ny: y2 };
    }

    function draw(ts) {
      if (!dragging) rotY += 0.0028;
      orbitPhase += 0.014;
      ctx.clearRect(0, 0, W, H);

      // 1. Deep-space starfield
      for (const st of stars) {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin((ts || 0) * 0.0015 + st.p));
        ctx.fillStyle = 'rgba(226,232,240,' + tw.toFixed(2) + ')';
        ctx.fillRect(st.u * W, st.v * H, st.s, st.s);
      }

      const rad = R * zoom;
      const pulseEv = SNAP?.pulse?.event || '';
      const auraCol = pulseEv.includes('WINTER') ? '56,189,248'
        : (pulseEv.includes('UPWELLING') || pulseEv.includes('FLARE') || pulseEv.includes('METEOR')) ? '249,115,22'
        : '34,211,238';

      // 2. Atmospheric plasma halo
      const grad = ctx.createRadialGradient(W/2, H/2, rad * 0.82, W/2, H/2, rad * 1.26);
      grad.addColorStop(0, 'rgba(9,22,48,0.95)');
      grad.addColorStop(0.75, 'rgba(' + auraCol + ',0.22)');
      grad.addColorStop(1, 'rgba(' + auraCol + ',0)');
      ctx.beginPath(); ctx.arc(W/2, H/2, rad * 1.26, 0, Math.PI * 2); ctx.fillStyle = grad; ctx.fill();

      // Core ocean sphere
      const coreG = ctx.createRadialGradient(W/2 - rad*0.28, H/2 - rad*0.28, rad*0.1, W/2, H/2, rad);
      coreG.addColorStop(0, '#102a52'); coreG.addColorStop(1, '#040b1a');
      ctx.beginPath(); ctx.arc(W/2, H/2, rad, 0, Math.PI * 2); ctx.fillStyle = coreG; ctx.fill();

      // 3. 3D Geodesic Mesh & Biome Nodes
      let hovered = null;
      if (SNAP && SNAP.cells) {
        const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
        const byId = new Map();
        const pts = SNAP.cells.map(c => {
          const p = projectCell(c, rad, cy, sy, cx, sx);
          byId.set(c.id, p);
          return p;
        });

        // Geodesic lattice lines on visible hemisphere
        ctx.lineWidth = 0.75;
        for (const p of pts) {
          if (p.z < 0.02 || !Array.isArray(p.c.n)) continue;
          for (const nbId of p.c.n) {
            if (nbId <= p.c.id) continue;
            const q = byId.get(nbId);
            if (!q || q.z < 0.02) continue;
            const landEdge = p.c.biome !== 'DEEP_OCEAN' && q.c.biome !== 'DEEP_OCEAN';
            ctx.strokeStyle = landEdge ? 'rgba(56,189,248,0.24)' : 'rgba(30,64,115,0.14)';
            ctx.beginPath(); ctx.moveTo(p.sx, p.sy); ctx.lineTo(q.sx, q.sy); ctx.stroke();
          }
        }

        pts.sort((a, b) => a.z - b.z);
        for (const p of pts) {
          if (p.z < -0.08) continue;
          const isOcean = p.c.biome === 'DEEP_OCEAN';
          const light = Math.max(0.22, Math.min(1.0, 0.52 + p.z * 0.48 - p.nx * 0.18 + p.ny * 0.18));
          const nodeR = (isOcean ? 3.4 : 6.2) * zoom * (0.82 + p.z * 0.25);
          ctx.beginPath(); ctx.arc(p.sx, p.sy, Math.max(1.8, nodeR), 0, Math.PI * 2);
          ctx.fillStyle = COLORS[p.c.biome] || '#38bdf8';
          ctx.globalAlpha = isOcean ? light * 0.55 : light;
          ctx.fill();
          if (!isOcean && p.z > 0.35) {
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
          if (mouseX >= 0 && Math.hypot(mouseX - p.sx, mouseY - p.sy) <= nodeR + 4 && p.z > 0) {
            hovered = p;
          }
        }
        ctx.globalAlpha = 1;
      }

      // 4. Orbital Ring & Dyson / Active Civilization Satellites
      const satCount = Math.min(24, Math.max(3, (SNAP?.bots?.length || 3) + (SNAP?.totalDysonMirrors || 0)));
      ctx.save();
      ctx.translate(W/2, H/2);
      ctx.rotate(-0.32);
      ctx.strokeStyle = 'rgba(34,211,238,0.22)';
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.ellipse(0, 0, rad * 1.22, rad * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < satCount; i++) {
        const ang = orbitPhase + (i * Math.PI * 2) / satCount;
        const ox = Math.cos(ang) * rad * 1.22;
        const oy = Math.sin(ang) * rad * 0.36;
        ctx.beginPath(); ctx.arc(ox, oy, i < (SNAP?.bots?.length || 0) ? 3.2 : 2.0, 0, Math.PI * 2);
        ctx.fillStyle = i === 0 ? '#facc15' : '#22d3ee';
        ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 10;
        ctx.fill();
      }
      ctx.restore();

      // 5. Block Commit Shockwave Ripple
      if (shockwave > 0.01) {
        ctx.beginPath();
        ctx.arc(W/2, H/2, rad * (1.0 + (1 - shockwave) * 0.45), 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(34,211,238,' + shockwave.toFixed(2) + ')';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        shockwave *= 0.93;
      }

      if (hovered) {
        tip.style.display = 'block';
        tip.style.left = (hovered.sx + 14) + 'px';
        tip.style.top = (hovered.sy - 14) + 'px';
        tip.innerHTML = '<b>Hex #' + hovered.c.id + '</b> · ' + esc(hovered.c.biome) + '<br/><span class="mono">海拔 ' + Number(hovered.c.elev || 0) + 'm · 大陆 #' + Number(hovered.c.cont ?? -1) + '</span>';
      } else {
        tip.style.display = 'none';
      }

      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  </script>
</body>
</html>`;
}
