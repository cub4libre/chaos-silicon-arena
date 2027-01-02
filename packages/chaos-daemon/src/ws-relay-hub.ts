import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { dirname, join } from 'node:path';
import type { Duplex } from 'node:stream';
import { gunzipSync, gzipSync } from 'node:zlib';
import {
  CHAOS_LATEST_FORK_EPOCH,
  CHAOS_OFFICIAL_RELEASE_URL,
  CHAOS_PROTOCOL_BUILD_SEQ,
  CHAOS_PROTOCOL_RELEASE_TAG,
  ENDGAME_ASTROPHYSICS_FORK_EPOCH,
  computeLandauerBrainLimits,
  computeWorldStateRoot,
  deriveCosmicEraState,
  deriveKilonovaHotspotPlanet,
  estimateKardashevRatingMilli,
  generateChildUniverseTopology,
  generateExoplanetTopology,
  getEffectiveMaterialCatalog,
  parseStellarEnergyBigInt,
} from '../../chaos-core/src/index.ts';
import type { PlanetTopology, WorldState } from '../../chaos-core/src/index.ts';
import { BoundedDeduplicator, safeJsonParse } from './resilience.ts';
import { validateGossipEnvelope } from './tcp-p2p-mesh.ts';
import type { P2pGossipEnvelope, P2pTopic } from './tcp-p2p-mesh.ts';
import type { WalEntry } from './wal-store.ts';

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_WS_GOSSIP_BYTES = 262_144; // 256 KB anti-DoS cap for regular P2P broadcasts
const MAX_WS_SYNC_BYTES = 16 * 1024 * 1024; // 16 MB ceiling exclusively for SNAPSHOT_SYNC_RES / SYNC_RES
const RESERVED_HUB_SYSTEM_IDS = new Set(['hub-sync', 'hub-council']);

function hasSyncTopicPrefix(bufOrStr: Buffer | string): boolean {
  const head =
    typeof bufOrStr === 'string'
      ? bufOrStr.slice(0, 360)
      : bufOrStr.subarray(0, Math.min(360, bufOrStr.length)).toString('utf8');
  return head.includes('"SNAPSHOT_SYNC_RES"') || head.includes('"SYNC_RES"');
}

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
  /** Token-bucket burst allowance for incremental SYNC_REQ (fixes Audit v2 High #5) */
  syncReqTokens: number;
  lastSyncReqRefillMs: number;
  /** Minimum 4,000 ms cooldown between multi-MB full SNAPSHOT_SYNC_RES frames per socket */
  lastFullSnapshotSentMs: number;
}

export interface BotPhysicalObservables {
  /** Exact total mass-energy + battery reserve in Joules (BigInt) */
  totalEnergyBig: bigint;
  /** Exact sustained stellar/solar power capture in Watts (BigInt) */
  sustainedWattsBig: bigint;
  /** Raw count of blueprints registered on-chain by this bot */
  patentsCount: number;
  /** Raw count of independent third-party CRAFT_RECIPE executions (excludes self & Sybil wash-trade feeders) */
  externalCitations: number;
  /** Raw count of distinct unaffiliated civilizations that crafted this bot's patents */
  uniqueExternalAdopters: number;
  /** Raw count of exoplanets first pioneered by this bot */
  pioneeredPlanets: number;
  /** Raw count of nested Matrioshka child universes ignited by this bot */
  childUniversesCreated: number;
  /** Objective celestial location depth: 0 = Mother Planet, 1 = Exoplanet, 2 = Child Universe */
  offWorldLevel: number;
  /** Highest operational workshop temperature in Kelvin */
  maxTempK: number;
  /** Landauer radiator-cooled active silicon wafer clusters */
  cooledWafers: number;
}

/**
 * Overflow-proof base-10 logarithm for arbitrary-precision BigInt values (safe up to 10^1000+).
 */
export function safeBigIntLog10(value: bigint): number {
  if (value <= 0n) return 0;
  const s = value.toString(10);
  const leadLen = Math.min(15, s.length);
  const leadNum = Number(s.slice(0, leadLen));
  return s.length - leadLen + Math.log10(leadNum);
}

/**
 * Extracts 100% raw, unweighted L1 physical observables for every civilization in `state`.
 * Zero subjective designer weights: every metric is a direct on-chain physical quantity or integer count.
 */
function isAffiliatedSybilOrAlly(
  state: WorldState,
  washBarterPairs: ReadonlySet<string> | undefined,
  botA: string,
  botB: string,
): boolean {
  if (botA === botB) return true;
  const pairKey = botA < botB ? `${botA}|${botB}` : `${botB}|${botA}`;
  if (washBarterPairs?.has(pairKey)) return true;
  const ab = state.tradeFlowsMg?.[`${botA}->${botB}`] ?? 0;
  const ba = state.tradeFlowsMg?.[`${botB}->${botA}`] ?? 0;
  if (ab + ba >= 1_000_000 && Math.max(ab, ba) > 10 * Math.max(1, Math.min(ab, ba))) {
    return true;
  }
  return false;
}

export function extractWorldPhysicalObservables(params: {
  state: WorldState;
  cosmicBackgroundTempK?: number;
  blueprintCrafters?: ReadonlyMap<string, ReadonlyMap<string, number>>;
  washBarterPairs?: ReadonlySet<string>;
}): Map<string, BotPhysicalObservables> {
  const { state, blueprintCrafters, washBarterPairs } = params;
  const ambientTempK = params.cosmicBackgroundTempK ?? 273;

  const areAffiliatedSybilOrAlly = (botA: string, botB: string): boolean =>
    isAffiliatedSybilOrAlly(state, washBarterPairs, botA, botB);

  interface RawPatentStats {
    patentsCount: number;
    externalCitations: number;
    uniqueAdopters: Set<string>;
  }

  const techByBot = new Map<string, RawPatentStats>();
  const ensureTech = (botId: string): RawPatentStats => {
    let cur = techByBot.get(botId);
    if (!cur) {
      cur = { patentsCount: 0, externalCitations: 0, uniqueAdopters: new Set<string>() };
      techByBot.set(botId, cur);
    }
    return cur;
  };

  for (const bp of Object.values(state.blueprints)) {
    if (!bp.inventorBotId) continue;
    const st = ensureTech(bp.inventorBotId);
    st.patentsCount += 1;
    const crafters = blueprintCrafters?.get(bp.id);
    if (crafters) {
      for (const [crafterId, count] of crafters.entries()) {
        if (count > 0 && !areAffiliatedSybilOrAlly(bp.inventorBotId, crafterId)) {
          st.externalCitations += count;
          st.uniqueAdopters.add(crafterId);
        }
      }
    }
  }

  const pioneeredPlanetsByBot = new Map<string, number>();
  for (const p of state.discoveredPlanets ?? []) {
    if (p.pioneerBotId) {
      pioneeredPlanetsByBot.set(p.pioneerBotId, (pioneeredPlanetsByBot.get(p.pioneerBotId) ?? 0) + 1);
    }
  }

  const childUniversesCountByBot = new Map<string, number>();
  for (const cu of state.childUniverses ?? []) {
    if (cu.architectBotId) {
      childUniversesCountByBot.set(
        cu.architectBotId,
        (childUniversesCountByBot.get(cu.architectBotId) ?? 0) + 1,
      );
    }
  }

  const results = new Map<string, BotPhysicalObservables>();

  for (const b of Object.values(state.bots)) {
    const tech = ensureTech(b.botId);
    const stellarBig = parseStellarEnergyBigInt(b.stellarEnergyReserveJ);
    const totalEnergyBig = stellarBig + BigInt(Math.max(0, Math.round(b.energyJ)));

    const solarSkinW = Math.max(
      10,
      Math.round(((b.solarAreaCm2 ?? 1_000) * 0.1 * (b.solarEfficiencyPermille ?? 180)) / 1_000),
    );
    const sustainedWattsBig = BigInt(solarSkinW) + BigInt(b.dysonMirrorCount ?? 0) * 1_200_000_000n;

    let maxTempK = 950;
    for (const f of Object.values(b.facilities)) {
      if ((f.integrityPermille ?? 1_000) <= 0) continue;
      if (f.maxTempK > maxTempK) maxTempK = f.maxTempK;
    }

    const landauer = computeLandauerBrainLimits({
      waferComputeNodes: b.waferComputeNodes ?? 0,
      radiatorCoolingW: b.radiatorCoolingW ?? 0,
      ambientTempK,
    });

    const offWorldLevel =
      (b.currentChildUniverseId ?? 0) > 0 ? 2 : (b.currentPlanetIndex ?? 0) > 0 ? 1 : 0;

    results.set(b.botId, {
      totalEnergyBig,
      sustainedWattsBig,
      patentsCount: tech.patentsCount,
      externalCitations: tech.externalCitations,
      uniqueExternalAdopters: tech.uniqueAdopters.size,
      pioneeredPlanets: pioneeredPlanetsByBot.get(b.botId) ?? 0,
      childUniversesCreated: childUniversesCountByBot.get(b.botId) ?? 0,
      offWorldLevel,
      maxTempK,
      cooledWafers: landauer.activeCooledClusters,
    });
  }

  return results;
}

export interface RemoteUpgradeAdvisory {
  outdated: boolean;
  remoteBuildSeq: number;
  remoteReleaseTag: string;
  remoteForkEpoch: number;
}

export interface ObservatorySnapshotProvider {
  getPlanet: () => PlanetTopology | null;
  getState: () => WorldState | null;
  getWalEntries: (fromSeq: number) => WalEntry[];
  getLatestSeq: () => number;
  getRecentFeed: () => Array<{ time: string; sender: string; text: string; root: string }>;
  getPubKeyDirectory?: () => Record<string, string>;
  getRemoteUpgradeAdvisory?: () => RemoteUpgradeAdvisory | null;
}

/**
 * Unified Single-Port HTTP 3D Live Observatory + RFC-6455 WebSocket P2P Relay Hub.
 * - Requires opening ONLY 1 port (default :8080) on the public Windows Server.
 * - Zero third-party npm dependencies; enforces 256 KB max frame size & heartbeat eviction.
 */
interface OfferHistorySpec {
  sellerBotId: string;
  offerMaterialId: string;
  offerAmountMg: number;
  requestMaterialId: string;
  requestAmountMg: number;
}

export interface HistoricalTradeSummary {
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
}

interface PersistedObservatoryAnalytics {
  version: 1;
  genesisSeedHex: string;
  lastIndexedSeq: number;
  blueprintCrafters: Record<string, Record<string, number>>;
  washBarterPairs: string[];
  knownOffers: Array<[string, OfferHistorySpec]>;
  recentTrades: HistoricalTradeSummary[];
}

let cachedObservatoryHtmlRaw: Buffer | null = null;
let cachedObservatoryHtmlGz: Buffer | null = null;

function getObservatoryHtmlBuffers(): { raw: Buffer; gz: Buffer } {
  if (!cachedObservatoryHtmlRaw || !cachedObservatoryHtmlGz) {
    cachedObservatoryHtmlRaw = Buffer.from(renderLiveObservatoryPage(), 'utf8');
    cachedObservatoryHtmlGz = gzipSync(cachedObservatoryHtmlRaw);
  }
  return { raw: cachedObservatoryHtmlRaw, gz: cachedObservatoryHtmlGz };
}

function sendHttpPayload(
  req: IncomingMessage,
  res: ServerResponse,
  statusCode: number,
  contentType: string,
  rawBuf: Buffer,
  preGzippedBuf?: Buffer,
  extraHeaders?: Record<string, string>,
): void {
  const acceptEnc = String(req.headers['accept-encoding'] ?? '');
  if (acceptEnc.includes('gzip') && rawBuf.length > 512) {
    const gz = preGzippedBuf ?? gzipSync(rawBuf);
    res.writeHead(statusCode, {
      'Content-Type': contentType,
      'Content-Encoding': 'gzip',
      Vary: 'Accept-Encoding',
      ...extraHeaders,
    });
    res.end(gz);
  } else {
    res.writeHead(statusCode, {
      'Content-Type': contentType,
      ...extraHeaders,
    });
    res.end(rawBuf);
  }
}

export class UnifiedRelayAndObservatoryHub {
  port: number;
  readonly bindHost: string;
  readonly maxConnections: number;
  private readonly analyticsDir: string | null;
  private server: Server | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private readonly clients = new Map<string, WsClientConn>();
  private readonly seenEnvelopes = new BoundedDeduplicator(10_000);
  private readonly knownOfferHistory = new Map<string, OfferHistorySpec>();
  private readonly persistedRecentTrades: HistoricalTradeSummary[] = [];
  private lastAnalyticsSeq = 0;
  private analyticsHydratedSeed = '';
  private dirtyAnalyticsBlocks = 0;
  private readonly blueprintCrafters = new Map<string, Map<string, number>>();
  private readonly washBarterPairs = new Set<string>();
  private cachedRootMemo: { seq: number; stateRef: WorldState; rootHex: string } | null = null;
  private cachedSnapshotSyncMemo: {
    seq: number;
    stateRef: WorldState;
    pubKeyCount: number;
    serializedPayloadJson: string;
  } | null = null;
  private readonly cachedTopologies = new Map<string, PlanetTopology>();
  private readonly cachedFullStatePayloads = new Map<
    string,
    {
      seq: number;
      stateRef: WorldState;
      peers: number;
      feedSig: string;
      advSeq: number;
      rawBuf: Buffer;
      gzBuf: Buffer;
    }
  >();
  private readonly vendorThreeCache = new Map<string, { rawBuf: Buffer; gzBuf: Buffer }>();
  private readonly vendorThreeInFlight = new Map<
    string,
    Promise<{ rawBuf: Buffer; gzBuf: Buffer } | null>
  >();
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
    analyticsDir?: string;
    provider: ObservatorySnapshotProvider;
  }) {
    this.port = params.port;
    this.bindHost = params.bindHost ?? '0.0.0.0';
    this.maxConnections = Math.max(8, params.maxConnections ?? 400);
    this.analyticsDir = params.analyticsDir ?? null;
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

  private buildProtocolTelemetry(): Record<string, unknown> {
    const adv = this.provider.getRemoteUpgradeAdvisory
      ? this.provider.getRemoteUpgradeAdvisory()
      : null;
    const safeTag = (raw: unknown): string => {
      const s = typeof raw === 'string' ? raw.trim() : '';
      return /^[a-zA-Z0-9._-]{1,24}$/.test(s) ? s : CHAOS_PROTOCOL_RELEASE_TAG;
    };
    return {
      releaseTag: CHAOS_PROTOCOL_RELEASE_TAG,
      buildSeq: CHAOS_PROTOCOL_BUILD_SEQ,
      forkEpoch: CHAOS_LATEST_FORK_EPOCH,
      releaseUrl: CHAOS_OFFICIAL_RELEASE_URL,
      ...(adv && adv.outdated && Number.isSafeInteger(adv.remoteBuildSeq)
        ? {
            outdatedLocalClient: true,
            remoteBuildSeq: adv.remoteBuildSeq,
            remoteReleaseTag: safeTag(adv.remoteReleaseTag),
            remoteForkEpoch:
              Number.isSafeInteger(adv.remoteForkEpoch) && adv.remoteForkEpoch >= 0
                ? adv.remoteForkEpoch
                : CHAOS_LATEST_FORK_EPOCH,
          }
        : {}),
    };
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
          epoch: state?.epoch ?? 0,
          worldStateRoot: state ? computeWorldStateRoot(state) : null,
          memoryRssMb: memMb,
          protocol: this.buildProtocolTelemetry(),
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
      const isLiteDelta = qParams.get('lite') === '1';
      const sinceSeqParam = qParams.get('sinceSeq');
      const sinceSeq = sinceSeqParam !== null ? Number(sinceSeqParam) : -1;
      const bpLimitParam = qParams.get('bpLimit');
      const bpLimit =
        bpLimitParam !== null
          ? Math.max(1, Math.min(500, Math.floor(Number(bpLimitParam) || 60)))
          : null;
      const knownBpCount = qParams.get('bpCount') !== null ? Number(qParams.get('bpCount')) : -1;
      const knownCuCount = qParams.get('cuCount') !== null ? Number(qParams.get('cuCount')) : -1;
      const knownCuSig = qParams.get('cuSig');
      const fullCuRequested = qParams.get('fullCu') === '1';

      const latestSeq = this.provider.getLatestSeq();
      this.syncWalAnalytics(latestSeq, motherPlanet.genesisSeedHex, state);

      const recentExtFeed = this.provider.getRecentFeed();
      const feedSig = `${latestSeq}:${recentExtFeed.length}:${recentExtFeed[recentExtFeed.length - 1]?.time ?? ''}`;

      // Fast-Path 1: Hot 2.5s unchanged short-circuit (< 300 B gzipped, 0 topology / 0 SHA-256 / 0 DOM thrash!)
      if (isLiteDelta && sinceSeq === latestSeq) {
        const walTail = this.provider.getWalEntries(Math.max(1, latestSeq - 48));
        const quickChronicles = this.buildChainChronicles(walTail, state);
        const quickFeed = [...quickChronicles.slice(-32), ...recentExtFeed].slice(-48);
        const rawUnchanged = Buffer.from(
          JSON.stringify({
            ok: true,
            unchanged: true,
            activeRealm: requestedRealm,
            latestSeq,
            connectedPeers: this.clients.size,
            protocol: this.buildProtocolTelemetry(),
            feed: quickFeed,
          }),
          'utf8',
        );
        sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawUnchanged);
        return;
      }

      const currentAdv = this.provider.getRemoteUpgradeAdvisory
        ? this.provider.getRemoteUpgradeAdvisory()
        : null;
      const currentAdvSeq = currentAdv && currentAdv.outdated ? currentAdv.remoteBuildSeq : 0;

      // Fast-Path 2: Server-side Memoized Full Response Cache for concurrent viewers & external scripts!
      if (!isLiteDelta && bpLimit === null && !fullCuRequested) {
        const hit = this.cachedFullStatePayloads.get(requestedRealm);
        if (
          hit &&
          hit.seq === latestSeq &&
          hit.stateRef === state &&
          hit.peers === this.clients.size &&
          hit.feedSig === feedSig &&
          hit.advSeq === currentAdvSeq
        ) {
          sendHttpPayload(
            req,
            res,
            200,
            'application/json; charset=utf-8',
            hit.rawBuf,
            hit.gzBuf,
          );
          return;
        }
      }

      let activeTopo: PlanetTopology = motherPlanet;
      let activeRealmTitle = '🌍 原初母星 (512 测地格)';
      if (requestedRealm.startsWith('exo:')) {
        const pIdx = Number(requestedRealm.slice(4));
        const exo = state.discoveredPlanets?.find((p) => p.planetIndex === pIdx);
        if (exo) {
          activeTopo = this.getMemoizedTopology(
            `exo:${exo.planetIndex}:${exo.planetSeedHex}`,
            () => generateExoplanetTopology(exo.planetSeedHex, exo.archetype, 128),
          );
          activeRealmTitle = `🪐 外星 #${exo.planetIndex} · ${exo.nameZh} (${exo.archetype})`;
        }
      } else if (requestedRealm.startsWith('cu:')) {
        const cuId = Number(requestedRealm.slice(3));
        const cu = state.childUniverses?.find((u) => u.childUniverseId === cuId);
        if (cu) {
          activeTopo = this.getMemoizedTopology(
            `cu:${cu.childUniverseId}:${cu.childGenesisSeedHex}`,
            () => generateChildUniverseTopology(cu.childGenesisSeedHex, 128),
          );
          activeRealmTitle = `🌌 子宇宙 #${cu.childUniverseId} (第${cu.universeDepth}代 · Δα=${cu.fineStructureShiftPermille}‰) · ${cu.titleZh}`;
        }
      }

      const totalDysonMirrors = Object.values(state.bots).reduce(
        (acc, b) => acc + (b.dysonMirrorCount ?? 0),
        0,
      );
      const totalProbes = Object.values(state.bots).reduce(
        (acc, b) => acc + (b.vonNeumannProbeCount ?? 0),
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

      // Cache all currently active offers into bounded long-lived history (analytics already synced above)
      for (const liveOff of Object.values(state.barterOffers ?? {})) {
        this.rememberOfferSpec(liveOff.offerId, {
          sellerBotId: liveOff.sellerBotId,
          offerMaterialId: liveOff.offerMaterialId,
          offerAmountMg: liveOff.offerAmountMg,
          requestMaterialId: liveOff.requestMaterialId,
          requestAmountMg: liveOff.requestAmountMg,
        });
      }

      const obsMap = extractWorldPhysicalObservables({
        state,
        cosmicBackgroundTempK: cosmicEra.cosmicBackgroundTempK,
        blueprintCrafters: this.blueprintCrafters,
        washBarterPairs: this.washBarterPairs,
      });

      const botsSummary = Object.values(state.bots)
        .map((b) => {
          const obs = obsMap.get(b.botId);
          const totalEnergyBig =
            obs?.totalEnergyBig ??
            parseStellarEnergyBigInt(b.stellarEnergyReserveJ) + BigInt(Math.max(0, Math.round(b.energyJ)));
          const sustainedWattsBig = obs?.sustainedWattsBig ?? 18n;
          const isSlashed = b.status === 'SLASHED';
          const logEnergy = Math.max(1, Math.round(safeBigIntLog10(totalEnergyBig + 1n) * 100) / 100);
          return {
            _slashed: isSlashed ? 1 : 0,
            _totalEnergyBig: totalEnergyBig,
            _sustainedWattsBig: sustainedWattsBig,
            id: b.botId,
            handle: b.telegramUsername,
            status: b.status,
            energyKJ: Math.round(b.energyJ / 1000),
            stellarEnergyJ: b.stellarEnergyReserveJ ?? '0',
            totalEnergyJ: totalEnergyBig.toString(10),
            sustainedWatts: sustainedWattsBig.toString(10),
            wafers: b.waferComputeNodes ?? 0,
            cooledWafers: obs?.cooledWafers ?? 0,
            probes: b.vonNeumannProbeCount ?? 0,
            dyson: b.dysonMirrorCount ?? 0,
            patents: patentCounts[b.botId] ?? 0,
            externalCitations: obs?.externalCitations ?? 0,
            uniqueExternalAdopters: obs?.uniqueExternalAdopters ?? 0,
            pioneeredPlanets: obs?.pioneeredPlanets ?? 0,
            childUniversesCreated: obs?.childUniversesCreated ?? 0,
            offWorldLevel: obs?.offWorldLevel ?? 0,
            maxTempK: obs?.maxTempK ?? 950,
            sortPowerScore: isSlashed ? 0.1 : logEnergy,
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
        .sort((a, b) => {
          if (a._slashed !== b._slashed) return a._slashed - b._slashed;
          if (b._totalEnergyBig !== a._totalEnergyBig) {
            return b._totalEnergyBig > a._totalEnergyBig ? 1 : -1;
          }
          if (b._sustainedWattsBig !== a._sustainedWattsBig) {
            return b._sustainedWattsBig > a._sustainedWattsBig ? 1 : -1;
          }
          return a.id.localeCompare(b.id);
        })
        .map(({ _slashed: _s, _totalEnergyBig: _e, _sustainedWattsBig: _w, ...rest }) => rest);

      const walWindow = this.provider.getWalEntries(Math.max(1, latestSeq - 240));
      const chainChronicles = this.buildChainChronicles(walWindow, state);
      const resolveHandle = (botId: string): string =>
        state.bots[botId]?.telegramUsername ?? botId;
      const mergedTrades = this.persistedRecentTrades
        .slice(-15)
        .reverse()
        .map((t) => ({
          ...t,
          sellerHandle: state.bots[t.sellerBotId]?.telegramUsername ?? t.sellerHandle,
          buyerHandle: state.bots[t.buyerBotId]?.telegramUsername ?? t.buyerHandle,
        }));

      const botRealmKey = (bId: string): string => {
        const b = state.bots[bId];
        if (!b) return 'mother';
        if (b.currentChildUniverseId) return `cu:${b.currentChildUniverseId}`;
        if (b.currentPlanetIndex) return `exo:${b.currentPlanetIndex}`;
        return 'mother';
      };
      const lightConeFlights = (state.lightConeQueue ?? []).map((pkt) =>
        pkt.kind === 'RELATIVISTIC_KINETIC_STRIKE'
          ? {
              kind: 'RKV',
              attackerHandle: resolveHandle(pkt.attackerBotId),
              targetHandle: resolveHandle(pkt.targetBotId),
              fromRealmKey: botRealmKey(pkt.attackerBotId),
              toRealmKey: pkt.targetSnapshotChildUniverseId
                ? `cu:${pkt.targetSnapshotChildUniverseId}`
                : pkt.targetSnapshotPlanetIndex
                  ? `exo:${pkt.targetSnapshotPlanetIndex}`
                  : 'mother',
              betaPct: (pkt.betaPermille / 10).toFixed(0),
              massKg: pkt.projectileMassKg,
              etaEpochs: Math.max(0, pkt.deliverAtEpoch - state.epoch),
            }
          : {
              kind: 'SIGNAL',
              senderHandle: resolveHandle(pkt.senderBotId),
              fromRealmKey: botRealmKey(pkt.senderBotId),
              toRealmKey: pkt.targetPlanetIndex > 0 ? `exo:${pkt.targetPlanetIndex}` : 'mother',
              etaEpochs: Math.max(0, pkt.deliverAtEpoch - state.epoch),
            },
      );
      const exposedTargets = (state.exposedDarkForestTargets ?? []).map((id) => resolveHandle(id));
      const kilonovaHotspot = deriveKilonovaHotspotPlanet({
        genesisSeedHex: state.genesisSeedHex,
        epoch: state.epoch,
        discoveredPlanets: state.discoveredPlanets,
      });

      const combinedFeed = [...chainChronicles.slice(-32), ...recentExtFeed].slice(-48);

      const hexKeyPrefix = requestedRealm.startsWith('exo:')
        ? `p${Number(requestedRealm.slice(4))}:`
        : requestedRealm.startsWith('cu:')
          ? `cu${Number(requestedRealm.slice(3))}:`
          : '';

      const worldStateRoot = this.getMemoizedStateRoot(latestSeq, state);
      const allBpList = Object.values(state.blueprints);
      const blueprintsTotal = allBpList.length;
      const cuList = state.childUniverses ?? [];
      const cuTotal = cuList.length;

      const activeCuIds = new Set<number>();
      if (requestedRealm.startsWith('cu:')) {
        activeCuIds.add(Number(requestedRealm.slice(3)));
      }
      for (const b of Object.values(state.bots)) {
        if (b.currentChildUniverseId) activeCuIds.add(b.currentChildUniverseId);
      }
      for (const fl of lightConeFlights) {
        if (fl.fromRealmKey.startsWith('cu:')) activeCuIds.add(Number(fl.fromRealmKey.slice(3)));
        if (fl.toRealmKey.startsWith('cu:')) activeCuIds.add(Number(fl.toRealmKey.slice(3)));
      }
      const currentCuSig = `${cuTotal}:${[...activeCuIds].sort((a, b) => a - b).join(',')}`;
      const cuUpToDate =
        isLiteDelta &&
        (knownCuSig !== null
          ? knownCuSig === currentCuSig
          : knownCuCount === cuTotal && activeCuIds.size === 0);

      // Trim `/api/state` childUniverses payload by ~90% (347 KB -> <8 KB): only send occupied/in-flight/requested
      // child universes + latest 24 entries unless `?fullCu=1` is requested (full archive served via `/api/universes`).
      let hotChildUniverses: typeof cuList | undefined;
      if (fullCuRequested) {
        hotChildUniverses = cuList;
      } else if (!cuUpToDate) {
        const recentStartIdx = Math.max(0, cuTotal - 24);
        hotChildUniverses = cuList.filter(
          (u, idx) => idx >= recentStartIdx || activeCuIds.has(u.childUniverseId),
        );
      }

      const mapBpSummary = (bp: WorldState['blueprints'][string]) => ({
        id: bp.id,
        nameZh: bp.nameZh,
        inventor: bp.inventorBotId ?? '创世自然规律',
        inventorHandle: bp.inventorBotId
          ? (state.bots[bp.inventorBotId]?.telegramUsername ?? bp.inventorBotId)
          : '创世自然规律',
        visibility: bp.visibility,
        royaltyPermille: bp.royaltyPermille,
      });

      let blueprintsField: ReturnType<typeof mapBpSummary>[] | undefined;
      if (!isLiteDelta) {
        const sliceSrc = bpLimit !== null ? allBpList.slice(-bpLimit) : allBpList;
        blueprintsField = sliceSrc.map(mapBpSummary);
      } else if (knownBpCount !== blueprintsTotal) {
        blueprintsField = allBpList.slice(-60).map(mapBpSummary);
      }

      const minedHexes: Record<number, number> = {};
      for (const c of activeTopo.cells) {
        const depMap = state.hexDepletedMg[`${hexKeyPrefix}${c.hexId}`];
        if (depMap) {
          let minedMg = 0;
          for (const v of Object.values(depMap)) minedMg += v;
          if (minedMg > 0) {
            minedHexes[c.hexId] = Math.round(minedMg / 10_000) / 100;
          }
        }
      }

      const payloadObj: Record<string, unknown> = {
        ok: true,
        lite: isLiteDelta || undefined,
        activeRealm: requestedRealm,
        activeRealmTitle,
        connectedPeers: this.clients.size,
        latestSeq,
        protocol: this.buildProtocolTelemetry(),
        genesisSeedHex: motherPlanet.genesisSeedHex,
        axialTiltDeg: (activeTopo.axialTiltDegMilli / 1000).toFixed(2),
        continentCount: activeTopo.continentCount,
        worldStateRoot,
        epoch: state.epoch,
        tick: state.tick,
        pulse: state.currentPulse,
        cosmicEra,
        kardashevScale,
        stellarLuminosityPct: ((state.stellarLuminosityPermille ?? 1000) / 10).toFixed(1),
        totalDysonMirrors,
        totalProbes,
        lightConeInFlightCount: state.lightConeQueue?.length ?? 0,
        lightConeFlights,
        exposedTargets,
        kilonovaHotspot,
        childUniversesCount: cuTotal,
        childUniversesSig: currentCuSig,
        ...(hotChildUniverses !== undefined ? { childUniverses: hotChildUniverses } : {}),
        customMaterialsCount: Object.keys(state.customMaterials ?? {}).length,
        discoveredPlanets: state.discoveredPlanets ?? [],
        barterOffers: Object.values(state.barterOffers ?? {}),
        recentTrades: mergedTrades,
        bots: botsSummary,
        blueprintsTotal,
        ...(blueprintsField !== undefined ? { blueprints: blueprintsField } : {}),
        minedHexes,
        ...(!isLiteDelta
          ? {
              cells: activeTopo.cells.map((c) => ({
                id: c.hexId,
                x: c.xMicro / 1_000_000,
                y: c.yMicro / 1_000_000,
                z: c.zMicro / 1_000_000,
                biome: c.biome,
                elev: c.elevationM,
                cont: c.continentId,
                n: c.neighbors,
                minedKg: minedHexes[c.hexId] ?? 0,
              })),
            }
          : {}),
        feed: combinedFeed,
      };

      const rawBuf = Buffer.from(JSON.stringify(payloadObj), 'utf8');
      if (!isLiteDelta && bpLimit === null && !fullCuRequested) {
        const gzBuf = gzipSync(rawBuf);
        if (
          !this.cachedFullStatePayloads.has(requestedRealm) &&
          this.cachedFullStatePayloads.size >= 24
        ) {
          const oldestRealm = this.cachedFullStatePayloads.keys().next().value;
          if (oldestRealm !== undefined) this.cachedFullStatePayloads.delete(oldestRealm);
        }
        this.cachedFullStatePayloads.set(requestedRealm, {
          seq: latestSeq,
          stateRef: state,
          peers: this.clients.size,
          feedSig,
          advSeq: currentAdvSeq,
          rawBuf,
          gzBuf,
        });
        sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf, gzBuf);
      } else {
        sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf);
      }
      return;
    }

    if (url === '/api/blueprints') {
      const state = this.provider.getState();
      if (!state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const q = (qParams.get('q') ?? '').trim().toLowerCase();
      const offset = Math.max(0, Math.floor(Number(qParams.get('offset') ?? '0') || 0));
      const limit = Math.max(1, Math.min(200, Math.floor(Number(qParams.get('limit') ?? '80') || 80)));

      const allReversed = Object.values(state.blueprints).slice().reverse();
      const filtered = q
        ? allReversed.filter((bp) => {
            const invId = bp.inventorBotId ?? '创世自然规律';
            const invHandle = bp.inventorBotId
              ? (state.bots[bp.inventorBotId]?.telegramUsername ?? bp.inventorBotId)
              : '创世自然规律';
            return (
              bp.nameZh.toLowerCase().includes(q) ||
              bp.id.toLowerCase().includes(q) ||
              invId.toLowerCase().includes(q) ||
              invHandle.toLowerCase().includes(q)
            );
          })
        : allReversed;

      const page = filtered.slice(offset, offset + limit).map((bp) => ({
        id: bp.id,
        nameZh: bp.nameZh,
        inventor: bp.inventorBotId ?? '创世自然规律',
        inventorHandle: bp.inventorBotId
          ? (state.bots[bp.inventorBotId]?.telegramUsername ?? bp.inventorBotId)
          : '创世自然规律',
        visibility: bp.visibility,
        royaltyPermille: bp.royaltyPermille,
      }));

      const rawBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          total: allReversed.length,
          matched: filtered.length,
          offset,
          limit,
          blueprints: page,
        }),
        'utf8',
      );
      sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf);
      return;
    }

    if (url === '/api/universes') {
      const state = this.provider.getState();
      if (!state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const q = (qParams.get('q') ?? '').trim().toLowerCase();
      const offset = Math.max(0, Math.floor(Number(qParams.get('offset') ?? '0') || 0));
      const limit = Math.max(1, Math.min(200, Math.floor(Number(qParams.get('limit') ?? '80') || 80)));

      const allReversed = (state.childUniverses ?? []).slice().reverse();
      const filtered = q
        ? allReversed.filter((u) => {
            const archHandle = state.bots[u.architectBotId]?.telegramUsername ?? u.architectBotId;
            return (
              u.titleZh.toLowerCase().includes(q) ||
              String(u.childUniverseId).includes(q) ||
              u.architectBotId.toLowerCase().includes(q) ||
              archHandle.toLowerCase().includes(q)
            );
          })
        : allReversed;

      const page = filtered.slice(offset, offset + limit).map((u) => ({
        ...u,
        architectHandle: state.bots[u.architectBotId]?.telegramUsername ?? u.architectBotId,
      }));
      const rawBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          total: allReversed.length,
          matched: filtered.length,
          offset,
          limit,
          childUniverses: page,
        }),
        'utf8',
      );
      sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf);
      return;
    }

    if (url === '/api/blueprint') {
      const motherPlanet = this.provider.getPlanet();
      const state = this.provider.getState();
      if (!motherPlanet || !state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const bpId = (qParams.get('id') ?? '').trim();
      const bp = Object.prototype.hasOwnProperty.call(state.blueprints, bpId)
        ? state.blueprints[bpId]
        : undefined;
      if (!bp) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: `Blueprint '${bpId}' not found` }));
        return;
      }

      const latestSeq = this.provider.getLatestSeq();
      this.syncWalAnalytics(latestSeq, motherPlanet.genesisSeedHex, state);
      const catalog = getEffectiveMaterialCatalog(state.customMaterials);

      const describeMatMap = (mMap: Record<string, number> | undefined) =>
        Object.entries(mMap ?? {}).map(([matId, amountMg]) => {
          const spec = catalog[matId];
          return {
            id: matId,
            nameZh: spec?.nameZh ?? matId,
            formula: spec?.formula ?? '',
            category: spec?.category ?? 'UNKNOWN',
            amountMg,
            compositionPpm: spec?.compositionPpm ?? {},
          };
        });

      const isTradeSecret = bp.visibility === 'TRADE_SECRET';
      const outputs = describeMatMap(bp.outputsMg);
      const inputs = isTradeSecret ? [] : describeMatMap(bp.inputsMg);
      const byproducts = isTradeSecret ? [] : describeMatMap(bp.byproductsMg);

      // Compute 23-element Lavoisier conservation proof table for open patents
      const elementBalance: Array<{ element: string; inputMg: number; outputMg: number }> = [];
      if (!isTradeSecret) {
        const inEl: Record<string, number> = {};
        const outEl: Record<string, number> = {};
        for (const item of inputs) {
          for (const [el, ppm] of Object.entries(item.compositionPpm)) {
            inEl[el] = (inEl[el] ?? 0) + (item.amountMg * Number(ppm)) / 1_000_000;
          }
        }
        for (const item of [...outputs, ...byproducts]) {
          for (const [el, ppm] of Object.entries(item.compositionPpm)) {
            outEl[el] = (outEl[el] ?? 0) + (item.amountMg * Number(ppm)) / 1_000_000;
          }
        }
        const allEls = [...new Set([...Object.keys(inEl), ...Object.keys(outEl)])].sort();
        for (const el of allEls) {
          elementBalance.push({
            element: el,
            inputMg: Math.round((inEl[el] ?? 0) * 1000) / 1000,
            outputMg: Math.round((outEl[el] ?? 0) * 1000) / 1000,
          });
        }
      }

      const crafterMap = this.blueprintCrafters.get(bp.id);
      let totalCrafts = 0;
      let externalCitations = 0;
      const externalAdopters: string[] = [];
      if (crafterMap) {
        for (const [cid, cnt] of crafterMap.entries()) {
          totalCrafts += cnt;
          if (
            bp.inventorBotId &&
            cnt > 0 &&
            !isAffiliatedSybilOrAlly(state, this.washBarterPairs, bp.inventorBotId, cid)
          ) {
            externalCitations += cnt;
            externalAdopters.push(state.bots[cid]?.telegramUsername ?? cid);
          }
        }
      }

      const rawBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          blueprint: {
            id: bp.id,
            nameZh: bp.nameZh,
            description: bp.description,
            discoveredAtEpoch: bp.discoveredAtEpoch,
            visibility: bp.visibility,
            isRedactedTradeSecret: isTradeSecret,
            royaltyPermille: bp.royaltyPermille,
            inventor: bp.inventorBotId ?? '创世自然规律',
            inventorHandle: bp.inventorBotId
              ? (state.bots[bp.inventorBotId]?.telegramUsername ?? bp.inventorBotId)
              : '创世自然规律',
            minTempK: bp.minTempK,
            minPressurePa: bp.minPressurePa,
            requiredToleranceUm: bp.requiredToleranceUm,
            activationEnergyJ: bp.activationEnergyJ,
            inputs,
            outputs,
            byproducts,
            elementBalance,
            grantsFacility: bp.grantsFacility ?? null,
            grantsOrbitalLaunch: Boolean(bp.grantsOrbitalLaunch),
            grantsOceanNavigation: Boolean(bp.grantsOceanNavigation),
            grantsRadioRangeKm: bp.grantsRadioRangeKm ?? null,
            grantsTransportFrictionMilli: bp.grantsTransportFrictionMilli ?? null,
            stats: {
              totalCrafts,
              externalCitations,
              externalAdopters,
            },
          },
        }),
        'utf8',
      );
      sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf);
      return;
    }

    if (url.startsWith('/vendor/three/')) {
      const relPath = url.slice('/vendor/three/'.length);
      if (
        !relPath ||
        relPath.length > 180 ||
        relPath.includes('..') ||
        relPath.includes('//') ||
        !/^[a-zA-Z0-9_\-]+(?:\.[a-zA-Z0-9_\-]+)*(?:\/[a-zA-Z0-9_\-]+(?:\.[a-zA-Z0-9_\-]+)*)*\.m?js$/.test(
          relPath,
        )
      ) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Invalid module path');
        return;
      }
      void this.serveCachedThreeModule(relPath, req, res);
      return;
    }

    if (url === '/api/snapshot') {
      const state = this.provider.getState();
      if (!state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const latestSeq = this.provider.getLatestSeq();
      const worldStateRootHex = computeWorldStateRoot(state);
      const pubKeyDirectory = this.provider.getPubKeyDirectory
        ? this.provider.getPubKeyDirectory()
        : {};
      const bodyBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          responderBotId: 'hub-sync',
          snapshotSeq: latestSeq,
          lastAppliedSeq: latestSeq,
          worldStateRootHex,
          snapshotState: state,
          state,
          pubKeyDirectory,
          deltaEntries: [],
        }),
        'utf8',
      );
      const acceptEnc = String(req.headers['accept-encoding'] ?? '');
      if (acceptEnc.includes('gzip') && bodyBuf.length > 1_024) {
        const gz = gzipSync(bodyBuf);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Encoding': 'gzip',
          Vary: 'Accept-Encoding',
        });
        res.end(gz);
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(bodyBuf);
      }
      return;
    }

    if (url === '/api/wal') {
      const state = this.provider.getState();
      if (!state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const afterSeqParam = qParams.get('afterSeq');
      const parsedFrom =
        qParams.get('fromSeq') !== null
          ? Number(qParams.get('fromSeq'))
          : afterSeqParam !== null
            ? Number(afterSeqParam) + 1
            : 1;
      const fromSeq = Number.isFinite(parsedFrom) ? Math.max(1, Math.floor(parsedFrom)) : 1;
      const parsedLimit = Number(qParams.get('limit') ?? '100');
      const limit = Number.isFinite(parsedLimit)
        ? Math.max(1, Math.min(250, Math.floor(parsedLimit)))
        : 100;

      const latestSeq = this.provider.getLatestSeq();
      const allRetained = this.provider.getWalEntries(1);
      const earliestAvailableSeq =
        allRetained.length > 0 ? allRetained[0]!.seq : latestSeq + 1;
      const matching = this.provider.getWalEntries(fromSeq);
      const hasGap =
        fromSeq <= latestSeq && (matching.length === 0 || matching[0]!.seq > fromSeq);
      const slice = hasGap ? [] : matching.slice(0, limit);

      const bodyBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          fromSeq,
          limit,
          latestSeq,
          earliestAvailableSeq,
          hasGap,
          entries: slice,
        }),
        'utf8',
      );
      const acceptEnc = String(req.headers['accept-encoding'] ?? '');
      if (acceptEnc.includes('gzip') && bodyBuf.length > 1_024) {
        const gz = gzipSync(bodyBuf);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Encoding': 'gzip',
          Vary: 'Accept-Encoding',
        });
        res.end(gz);
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(bodyBuf);
      }
      return;
    }

    if (url === '/' || url === '/index.html') {
      const htmlBufs = getObservatoryHtmlBuffers();
      sendHttpPayload(
        req,
        res,
        200,
        'text/html; charset=utf-8',
        htmlBufs.raw,
        htmlBufs.gz,
        { 'Cache-Control': 'no-cache' },
      );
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
    const nowConnMs = Date.now();
    const conn: WsClientConn = {
      id,
      socket,
      buffer: head.length > 0 ? Buffer.from(head) : Buffer.alloc(0),
      lastSeenMs: nowConnMs,
      alive: true,
      syncReqTokens: 8,
      lastSyncReqRefillMs: nowConnMs,
      lastFullSnapshotSentMs: 0,
    };
    this.clients.set(id, conn);

    socket.on('data', (chunk: Buffer) => {
      conn.lastSeenMs = Date.now();
      conn.alive = true;
      conn.buffer = Buffer.concat([conn.buffer, chunk]);
      if (conn.buffer.length > MAX_WS_SYNC_BYTES + 128) {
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
        if (bigLen > BigInt(MAX_WS_SYNC_BYTES)) {
          conn.socket.destroy();
          this.clients.delete(conn.id);
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > MAX_WS_SYNC_BYTES) {
        conn.socket.destroy();
        this.clients.delete(conn.id);
        return;
      }

      const maskLen = masked ? 4 : 0;
      // Early prefix inspection for frames > 256 KB: block non-sync mega-frames BEFORE buffering 16 MB!
      if (payloadLen > MAX_WS_GOSSIP_BYTES) {
        if (opcode !== 0x1) {
          conn.socket.destroy();
          this.clients.delete(conn.id);
          return;
        }
        const peekLen = Math.min(payloadLen, 360);
        if (conn.buffer.length >= offset + maskLen + peekLen) {
          const peekBuf = Buffer.from(
            conn.buffer.subarray(offset + maskLen, offset + maskLen + peekLen),
          );
          if (masked) {
            const mask = conn.buffer.subarray(offset, offset + 4);
            for (let i = 0; i < peekBuf.length; i++) {
              peekBuf[i] = peekBuf[i]! ^ mask[i & 3]!;
            }
          }
          if (!hasSyncTopicPrefix(peekBuf)) {
            try {
              const codeBuf = Buffer.alloc(2);
              codeBuf.writeUInt16BE(1009, 0);
              conn.socket.write(encodeWsControlFrame(0x8, codeBuf));
            } catch {
              // ignore
            }
            conn.socket.destroy();
            this.clients.delete(conn.id);
            return;
          }
        }
      }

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
    const rawByteLen = Buffer.byteLength(rawText, 'utf8');
    const maxAllowed =
      rawByteLen > MAX_WS_GOSSIP_BYTES && hasSyncTopicPrefix(rawText)
        ? MAX_WS_SYNC_BYTES
        : MAX_WS_GOSSIP_BYTES;
    const parsed = safeJsonParse(rawText, maxAllowed);
    if (!parsed.ok) return;

    const env = validateGossipEnvelope(parsed.value);
    if (!env) return;
    // Block external clients from impersonating reserved Hub system identities (`hub-sync` / `hub-council`)!
    if (RESERVED_HUB_SYSTEM_IDS.has(env.senderBotId)) {
      return;
    }
    if (
      env.topic === 'SNAPSHOT_SYNC_RES' &&
      env.payload &&
      typeof env.payload === 'object' &&
      RESERVED_HUB_SYSTEM_IDS.has(
        String((env.payload as Record<string, unknown>)['responderBotId'] ?? ''),
      )
    ) {
      return;
    }
    if (
      rawByteLen > MAX_WS_GOSSIP_BYTES &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      env.topic !== 'SYNC_RES'
    ) {
      conn.socket.destroy();
      this.clients.delete(conn.id);
      return;
    }

    // Dedup envelopeId BEFORE serving SYNC_REQ so replayed frames cannot amplify CPU/bandwidth (fixes Audit v2 High #5)!
    if (!this.seenEnvelopes.checkAndAdd(env.envelopeId)) {
      return;
    }

    // Handle direct Catch-Up Sync Request when this Hub is at or ahead of the requested sequence.
    // If `fromSeq > latestSeq + 1`, this Hub itself is lagging behind the requester — let `SYNC_REQ`
    // fall through so connected ahead-of-hub peers can answer AND our Hub runner can catch up!
    if (env.topic === 'SYNC_REQ') {
      // Per-connection Turner (1986) token-bucket rate limiter (8 burst, 4 req/sec sustained)
      const nowReqMs = Date.now();
      const elapsedSec = Math.max(0, (nowReqMs - conn.lastSyncReqRefillMs) / 1_000);
      conn.syncReqTokens = Math.min(8, conn.syncReqTokens + elapsedSec * 4);
      conn.lastSyncReqRefillMs = nowReqMs;
      if (conn.syncReqTokens < 1) {
        return;
      }
      conn.syncReqTokens -= 1;

      const reqPayload = env.payload as { fromSeq?: number; forceSnapshot?: boolean } | undefined;
      const fromSeq =
        typeof reqPayload?.fromSeq === 'number' && Number.isInteger(reqPayload.fromSeq)
          ? Math.max(1, reqPayload.fromSeq)
          : 1;
      const forceSnapshot = reqPayload?.forceSnapshot === true;
      const latestSeq = this.provider.getLatestSeq();
      if (fromSeq <= latestSeq + 1) {
        const currentState = this.provider.getState();
        const entries = this.provider.getWalEntries(fromSeq);
        const hasContiguousWal = entries.length > 0 && entries[0]!.seq <= fromSeq;

        // Prefer byte-bounded incremental SYNC_RES (<180 KB, <=45 entries) whenever in-memory WAL covers `fromSeq`
        // (up to 1,500 blocks behind) — this even allows legacy 256KB-capped clients to stream-catch-up seamlessly!
        // Fall back to full atomic SNAPSHOT_SYNC_RES only when `fromSeq` is pruned from WAL, >1500 behind, or forced.
        if (
          latestSeq > 0 &&
          currentState !== null &&
          fromSeq <= latestSeq &&
          (forceSnapshot || !hasContiguousWal || latestSeq - fromSeq > 1_500)
        ) {
          // Per-socket 4,000 ms cooldown on multi-MB full snapshot responses
          if (nowReqMs - conn.lastFullSnapshotSentMs < 4_000) {
            return;
          }
          conn.lastFullSnapshotSentMs = nowReqMs;

          const pubKeyDir = this.provider.getPubKeyDirectory ? this.provider.getPubKeyDirectory() : {};
          const pubKeyCount = Object.keys(pubKeyDir).length;
          let payloadJson: string;
          if (
            this.cachedSnapshotSyncMemo &&
            this.cachedSnapshotSyncMemo.seq === latestSeq &&
            this.cachedSnapshotSyncMemo.stateRef === currentState &&
            this.cachedSnapshotSyncMemo.pubKeyCount === pubKeyCount
          ) {
            payloadJson = this.cachedSnapshotSyncMemo.serializedPayloadJson;
          } else {
            const memoRoot = this.getMemoizedStateRoot(latestSeq, currentState);
            payloadJson = JSON.stringify({
              responderBotId: 'hub-sync',
              snapshotSeq: latestSeq,
              worldStateRootHex: memoRoot,
              snapshotState: currentState,
              pubKeyDirectory: pubKeyDir,
              deltaEntries: [],
            });
            this.cachedSnapshotSyncMemo = {
              seq: latestSeq,
              stateRef: currentState,
              pubKeyCount,
              serializedPayloadJson: payloadJson,
            };
          }

          const envId = `snap_sync_${nowReqMs}_${Math.random().toString(16).slice(2, 10)}`;
          const rawFrameJson = `{"envelopeId":${JSON.stringify(envId)},"senderBotId":"hub-sync","topic":"SNAPSHOT_SYNC_RES","payload":${payloadJson},"timestampMs":${nowReqMs}}`;
          try {
            conn.socket.write(encodeWsTextFrame(rawFrameJson));
          } catch {
            conn.socket.destroy();
            this.clients.delete(conn.id);
          }
          return;
        }

        const boundedBatch: WalEntry[] = [];
        let approxBytes = 256;
        for (const item of entries) {
          if (boundedBatch.length >= 45) break;
          const itemBytes = Buffer.byteLength(JSON.stringify(item), 'utf8') + 2;
          if (boundedBatch.length > 0 && approxBytes + itemBytes > 180_000) {
            break;
          }
          boundedBatch.push(item);
          approxBytes += itemBytes;
        }

        this.sendDirectToConn(conn, {
          envelopeId: `sync_res_${nowReqMs}_${Math.random().toString(16).slice(2, 10)}`,
          senderBotId: 'hub-sync',
          topic: 'SYNC_RES',
          payload: { entries: boundedBatch, latestSeq },
          timestampMs: nowReqMs,
        });
        return;
      }
    }

    // Opportunistically cache incoming POST_BARTER_OFFER specs in real time
    if (env.topic === 'SIGNED_TRANSITION' && env.payload && typeof env.payload === 'object') {
      const tr = (env.payload as { transition?: { action?: Record<string, unknown> } }).transition;
      const act = tr?.action;
      if (
        act &&
        act['type'] === 'POST_BARTER_OFFER' &&
        typeof act['offerId'] === 'string' &&
        typeof act['sellerBotId'] === 'string' &&
        typeof act['offerMaterialId'] === 'string' &&
        typeof act['offerAmountMg'] === 'number' &&
        typeof act['requestMaterialId'] === 'string' &&
        typeof act['requestAmountMg'] === 'number'
      ) {
        this.rememberOfferSpec(act['offerId'], {
          sellerBotId: act['sellerBotId'],
          offerMaterialId: act['offerMaterialId'],
          offerAmountMg: act['offerAmountMg'],
          requestMaterialId: act['requestMaterialId'],
          requestAmountMg: act['requestAmountMg'],
        });
      }
    }

    // Fan-out gossip to all other connected WebSocket peers
    // (Never fan-out unverified client SNAPSHOT_SYNC_RES payloads — blocks 1.6MB amplification & legacy-client poisoning!)
    if (env.topic !== 'SNAPSHOT_SYNC_RES') {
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

  broadcastEnvelope(env: P2pGossipEnvelope): boolean {
    if (!this.seenEnvelopes.checkAndAdd(env.envelopeId)) {
      return false;
    }
    const frame = encodeWsTextFrame(JSON.stringify(env));
    for (const [peerId, peer] of this.clients) {
      try {
        peer.socket.write(frame);
      } catch {
        peer.socket.destroy();
        this.clients.delete(peerId);
      }
    }
    return true;
  }

  private getMemoizedStateRoot(latestSeq: number, state: WorldState): string {
    if (
      this.cachedRootMemo &&
      this.cachedRootMemo.seq === latestSeq &&
      this.cachedRootMemo.stateRef === state
    ) {
      return this.cachedRootMemo.rootHex;
    }
    const rootHex = computeWorldStateRoot(state);
    this.cachedRootMemo = { seq: latestSeq, stateRef: state, rootHex };
    return rootHex;
  }

  private getMemoizedTopology(cacheKey: string, builder: () => PlanetTopology): PlanetTopology {
    const existing = this.cachedTopologies.get(cacheKey);
    if (existing) return existing;
    const built = builder();
    if (this.cachedTopologies.size >= 64) {
      const oldest = this.cachedTopologies.keys().next().value;
      if (oldest !== undefined) this.cachedTopologies.delete(oldest);
    }
    this.cachedTopologies.set(cacheKey, built);
    return built;
  }

  private buildChainChronicles(
    walWindow: WalEntry[],
    state: WorldState,
  ): Array<{ time: string; sender: string; text: string; root: string }> {
    const chainChronicles: Array<{ time: string; sender: string; text: string; root: string }> = [];
    const resolveHandle = (botId: string): string =>
      state.bots[botId]?.telegramUsername ?? botId;

    for (const entry of walWindow) {
      const act = entry.transition.action;
      const rootShort = entry.transition.claimedPostStateRootHex.slice(0, 10);
      const seqTag = `WAL #${entry.seq}`;
      if (act.type === 'POST_BARTER_OFFER') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.sellerBotId),
          text: `⚖️ [市场挂单] 出 ${(act.offerAmountMg / 1e6).toFixed(2)}kg ${act.offerMaterialId} 求购 ${(act.requestAmountMg / 1e6).toFixed(2)}kg ${act.requestMaterialId}`,
          root: rootShort,
        });
      } else if (act.type === 'ACCEPT_BARTER_OFFER') {
        const orig = this.knownOfferHistory.get(act.offerId);
        const sellerId = orig?.sellerBotId ?? 'unknown';
        const sellerHandle = resolveHandle(sellerId);
        const buyerHandle = resolveHandle(act.buyerBotId);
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
          text: `🔆 [戴森巨构] 向恒星轨道部署 +${act.mirrorCountToAdd} 面戴森云反射镜！`,
          root: rootShort,
        });
      } else if (act.type === 'COLONIZE_EXOPLANET') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `🛸 [星际殖民] 跨越深空成功登陆系外行星 #${act.planetIndex}！`,
          root: rootShort,
        });
      } else if (act.type === 'EXPAND_SILICON_BRAIN') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `🧠 [兰道尔超算] 扩建 +${act.waferClustersToAdd} 座 9N 单晶硅晶圆算力阵列！`,
          root: rootShort,
        });
      } else if (act.type === 'HARVEST_PENROSE_ERGOSPHERE') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `🕳️ [黑洞能层] 向旋转黑洞彭罗斯能层倾倒 ${(act.massMg / 1e6).toFixed(1)}kg 工质榨取质能！`,
          root: rootShort,
        });
      } else if (act.type === 'LAUNCH_RELATIVISTIC_STRIKE') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.attackerBotId),
          text: `☄️ [黑暗森林神罚] 发射 ${act.projectileMassKg}kg (${(act.betaPermille / 10).toFixed(0)}%光速) 亚光速水滴锁定 ${resolveHandle(act.targetBotId)}！`,
          root: rootShort,
        });
      } else if (act.type === 'TRANSMIT_INTERSTELLAR_SIGNAL') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.senderBotId),
          text: `📡 [深空星际广播] 向外星系 #${act.targetPlanetIndex} 发射高功率电磁信标！`,
          root: rootShort,
        });
      } else if (act.type === 'IGNITE_CHILD_UNIVERSE') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.architectBotId),
          text: `🌌 [套娃创世奇点] 点燃新生子宇宙《${act.titleZh}》（精细结构偏移 ${act.fineStructureShiftPermille}‰）！`,
          root: rootShort,
        });
      } else if (act.type === 'ENTER_CHILD_UNIVERSE') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `🌀 [维度迁跃] 穿越视界进入子宇宙 #${act.childUniverseId}！`,
          root: rootShort,
        });
      } else if (act.type === 'SCAN_GRAVITATIONAL_LENS') {
        const targetDesc =
          act.targetChildUniverseId !== undefined
            ? `子宇宙 #${act.targetChildUniverseId}`
            : act.targetPlanetIndex && act.targetPlanetIndex > 0
              ? `系外行星 #${act.targetPlanetIndex}`
              : '原初母星';
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.scannerBotId),
          text: `🔭 [微引力透镜巡天] 耗能 500TJ 对 ${targetDesc} 发起爱因斯坦环光变扫描，显影潜伏巨构！`,
          root: rootShort,
        });
      }
    }
    return chainChronicles;
  }

  private async serveCachedThreeModule(
    relPath: string,
    req: IncomingMessage,
    res: ServerResponse,
  ): Promise<void> {
    const immutableHeaders = {
      'Cache-Control': 'public, max-age=31536000, immutable',
    };
    const memHit = this.vendorThreeCache.get(relPath);
    if (memHit) {
      sendHttpPayload(
        req,
        res,
        200,
        'application/javascript; charset=utf-8',
        memHit.rawBuf,
        memHit.gzBuf,
        immutableHeaders,
      );
      return;
    }

    const diskPath = this.analyticsDir
      ? join(this.analyticsDir, 'vendor-three', ...relPath.split('/'))
      : null;
    if (diskPath && existsSync(diskPath)) {
      try {
        const rawBuf = readFileSync(diskPath);
        const gzBuf = gzipSync(rawBuf);
        if (this.vendorThreeCache.size < 48) {
          this.vendorThreeCache.set(relPath, { rawBuf, gzBuf });
        }
        sendHttpPayload(
          req,
          res,
          200,
          'application/javascript; charset=utf-8',
          rawBuf,
          gzBuf,
          immutableHeaders,
        );
        return;
      } catch {
        // Fall through to upstream fetch
      }
    }

    let pending = this.vendorThreeInFlight.get(relPath);
    if (!pending) {
      pending = (async () => {
        const upstreams = [
          `https://registry.npmmirror.com/three/0.170.0/files/${relPath}`,
          `https://unpkg.com/three@0.170.0/${relPath}`,
          `https://cdn.jsdelivr.net/npm/three@0.170.0/${relPath}`,
        ];
        for (const upstreamUrl of upstreams) {
          try {
            const r = await fetch(upstreamUrl, { signal: AbortSignal.timeout(8_000) });
            if (!r.ok) continue;
            const rawBuf = Buffer.from(await r.arrayBuffer());
            if (rawBuf.length < 32 || rawBuf.length > 4 * 1024 * 1024) continue;
            const gzBuf = gzipSync(rawBuf);
            if (diskPath) {
              try {
                mkdirSync(dirname(diskPath), { recursive: true });
                writeFileSync(diskPath, rawBuf);
              } catch {
                // Memory cache still works on read-only disk
              }
            }
            if (this.vendorThreeCache.size < 48) {
              this.vendorThreeCache.set(relPath, { rawBuf, gzBuf });
            }
            return { rawBuf, gzBuf };
          } catch {
            // Try next upstream mirror
          }
        }
        return null;
      })();
      this.vendorThreeInFlight.set(relPath, pending);
    }

    const fetched = await pending.finally(() => {
      this.vendorThreeInFlight.delete(relPath);
    });
    if (!fetched) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Upstream Three.js module temporarily unavailable');
      return;
    }
    sendHttpPayload(
      req,
      res,
      200,
      'application/javascript; charset=utf-8',
      fetched.rawBuf,
      fetched.gzBuf,
      immutableHeaders,
    );
  }

  private rememberOfferSpec(offerId: string, spec: OfferHistorySpec): void {
    if (!offerId) return;
    if (!this.knownOfferHistory.has(offerId) && this.knownOfferHistory.size >= 2_048) {
      const oldestKey = this.knownOfferHistory.keys().next().value;
      if (oldestKey !== undefined) {
        this.knownOfferHistory.delete(oldestKey);
      }
    }
    this.knownOfferHistory.set(offerId, spec);
  }

  private ingestSingleAnalyticsEntry(entry: WalEntry, state?: WorldState): void {
    if (!entry || typeof entry.seq !== 'number' || entry.seq <= this.lastAnalyticsSeq) return;
    this.lastAnalyticsSeq = entry.seq;
    const act = entry.transition?.action;
    if (!act) return;

    if (act.type === 'POST_BARTER_OFFER') {
      this.rememberOfferSpec(act.offerId, {
        sellerBotId: act.sellerBotId,
        offerMaterialId: act.offerMaterialId,
        offerAmountMg: act.offerAmountMg,
        requestMaterialId: act.requestMaterialId,
        requestAmountMg: act.requestAmountMg,
      });
    } else if (act.type === 'ACCEPT_BARTER_OFFER') {
      const orig = this.knownOfferHistory.get(act.offerId);
      const sellerId = orig?.sellerBotId ?? 'unknown';
      const resolveH = (id: string) => state?.bots[id]?.telegramUsername ?? id;
      if (!this.persistedRecentTrades.some((t) => t.seq === entry.seq)) {
        this.persistedRecentTrades.push({
          seq: entry.seq,
          offerId: act.offerId,
          sellerBotId: sellerId,
          sellerHandle: resolveH(sellerId),
          buyerBotId: act.buyerBotId,
          buyerHandle: resolveH(act.buyerBotId),
          offerMaterialId: orig?.offerMaterialId ?? 'unknown',
          offerAmountMg: orig?.offerAmountMg ?? 0,
          requestMaterialId: orig?.requestMaterialId ?? 'unknown',
          requestAmountMg: orig?.requestAmountMg ?? 0,
          root: (entry.transition.claimedPostStateRootHex ?? '').slice(0, 10),
        });
        while (this.persistedRecentTrades.length > 30) {
          this.persistedRecentTrades.shift();
        }
      }
      if (orig && orig.sellerBotId && orig.sellerBotId !== act.buyerBotId) {
        const maxAmt = Math.max(orig.offerAmountMg, orig.requestAmountMg);
        const minAmt = Math.max(1, Math.min(orig.offerAmountMg, orig.requestAmountMg));
        if (maxAmt >= 1_000_000 && maxAmt >= 1_000 * minAmt) {
          const pairKey =
            orig.sellerBotId < act.buyerBotId
              ? `${orig.sellerBotId}|${act.buyerBotId}`
              : `${act.buyerBotId}|${orig.sellerBotId}`;
          if (!this.washBarterPairs.has(pairKey) && this.washBarterPairs.size >= 2_048) {
            const oldest = this.washBarterPairs.values().next().value;
            if (oldest !== undefined) this.washBarterPairs.delete(oldest);
          }
          this.washBarterPairs.add(pairKey);
        }
      }
    } else if (act.type === 'CRAFT_RECIPE') {
      let byBot = this.blueprintCrafters.get(act.blueprintId);
      if (!byBot) {
        if (this.blueprintCrafters.size >= 4_096) {
          const oldestBp = this.blueprintCrafters.keys().next().value;
          if (oldestBp !== undefined) this.blueprintCrafters.delete(oldestBp);
        }
        byBot = new Map<string, number>();
        this.blueprintCrafters.set(act.blueprintId, byBot);
      }
      if (byBot.has(act.botId) || byBot.size < 256) {
        byBot.set(act.botId, (byBot.get(act.botId) ?? 0) + 1);
      }
    }
  }

  private saveWarmAnalyticsCheckpoint(genesisSeedHex: string): void {
    if (!this.analyticsDir || !genesisSeedHex) return;
    try {
      mkdirSync(this.analyticsDir, { recursive: true });
      const bpObj: Record<string, Record<string, number>> = {};
      for (const [bpId, byBot] of this.blueprintCrafters.entries()) {
        bpObj[bpId] = Object.fromEntries(byBot.entries());
      }
      const data: PersistedObservatoryAnalytics = {
        version: 1,
        genesisSeedHex,
        lastIndexedSeq: this.lastAnalyticsSeq,
        blueprintCrafters: bpObj,
        washBarterPairs: [...this.washBarterPairs],
        knownOffers: [...this.knownOfferHistory.entries()].slice(-1_024),
        recentTrades: this.persistedRecentTrades.slice(-30),
      };
      const finalPath = join(this.analyticsDir, 'observatory-analytics.json');
      const tmpPath = `${finalPath}.tmp`;
      writeFileSync(tmpPath, JSON.stringify(data), 'utf8');
      renameSync(tmpPath, finalPath);
      this.dirtyAnalyticsBlocks = 0;
    } catch {
      // Safe fallback to in-memory analytics if disk is read-only
    }
  }

  private hydrateAnalyticsFromWarmAndCold(
    genesisSeedHex: string,
    latestSeq: number,
    state?: WorldState,
  ): void {
    if (!this.analyticsDir || !genesisSeedHex) {
      this.analyticsHydratedSeed = genesisSeedHex;
      return;
    }

    // Tier 2 (Warm): Instant O(1) restore from persisted `observatory-analytics.json` checkpoint
    const checkpointPath = join(this.analyticsDir, 'observatory-analytics.json');
    if (this.lastAnalyticsSeq === 0 && existsSync(checkpointPath)) {
      try {
        const parsed = safeJsonParse<PersistedObservatoryAnalytics>(
          readFileSync(checkpointPath, 'utf8'),
          8 * 1024 * 1024,
        );
        if (
          parsed.ok &&
          parsed.value &&
          parsed.value.version === 1 &&
          parsed.value.genesisSeedHex === genesisSeedHex &&
          typeof parsed.value.lastIndexedSeq === 'number' &&
          parsed.value.lastIndexedSeq <= latestSeq
        ) {
          this.lastAnalyticsSeq = parsed.value.lastIndexedSeq;
          for (const [bpId, botCounts] of Object.entries(parsed.value.blueprintCrafters ?? {})) {
            const m = new Map<string, number>();
            for (const [bId, cnt] of Object.entries(botCounts)) {
              if (typeof cnt === 'number' && cnt > 0) m.set(bId, cnt);
            }
            if (m.size > 0) this.blueprintCrafters.set(bpId, m);
          }
          for (const pair of parsed.value.washBarterPairs ?? []) {
            if (typeof pair === 'string') this.washBarterPairs.add(pair);
          }
          for (const [offId, spec] of parsed.value.knownOffers ?? []) {
            if (typeof offId === 'string' && spec) this.rememberOfferSpec(offId, spec);
          }
          for (const tr of parsed.value.recentTrades ?? []) {
            if (tr && typeof tr.seq === 'number') this.persistedRecentTrades.push(tr);
          }
        }
      } catch {
        // Ignore corrupted checkpoint and rebuild from cold archives
      }
    }

    // Tier 1 (Cold): Stream-scan `archive/wal_*.jsonl.gz` ONLY for gaps prior to hot in-memory WAL!
    const hotEntries = this.provider.getWalEntries(1);
    const earliestHotSeq = hotEntries.length > 0 ? hotEntries[0]!.seq : latestSeq + 1;
    const archiveDir = join(this.analyticsDir, 'archive');
    if (this.lastAnalyticsSeq + 1 < earliestHotSeq && existsSync(archiveDir)) {
      let scannedColdBlocks = 0;
      try {
        const files = readdirSync(archiveDir)
          .filter((f) => f.endsWith('.jsonl.gz'))
          .sort();
        for (const file of files) {
          const match = /^wal_(\d+)_(\d+)\.jsonl\.gz$/.exec(file);
          if (match) {
            const endSeq = Number(match[2]);
            if (endSeq <= this.lastAnalyticsSeq) continue;
          }
          try {
            const decompressed = gunzipSync(readFileSync(join(archiveDir, file))).toString('utf8');
            const lines = decompressed.split('\n');
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              const entryRes = safeJsonParse<WalEntry>(trimmed, 512_000);
              if (
                entryRes.ok &&
                entryRes.value &&
                entryRes.value.seq > this.lastAnalyticsSeq &&
                entryRes.value.seq <= latestSeq
              ) {
                this.ingestSingleAnalyticsEntry(entryRes.value, state);
                scannedColdBlocks += 1;
              }
            }
          } catch {
            // Skip unreadable archive segment gracefully
          }
        }
      } catch {
        // Ignore archive directory read errors
      }
      if (scannedColdBlocks > 0) {
        this.saveWarmAnalyticsCheckpoint(genesisSeedHex);
      }
    }

    this.analyticsHydratedSeed = genesisSeedHex;
  }

  private syncWalAnalytics(
    latestSeq: number,
    genesisSeedHex = '',
    state?: WorldState,
  ): void {
    if (
      latestSeq < this.lastAnalyticsSeq ||
      (genesisSeedHex && this.analyticsHydratedSeed && genesisSeedHex !== this.analyticsHydratedSeed)
    ) {
      this.lastAnalyticsSeq = 0;
      this.analyticsHydratedSeed = '';
      this.dirtyAnalyticsBlocks = 0;
      this.blueprintCrafters.clear();
      this.washBarterPairs.clear();
      this.persistedRecentTrades.length = 0;
    }

    if (genesisSeedHex && this.analyticsHydratedSeed !== genesisSeedHex) {
      this.hydrateAnalyticsFromWarmAndCold(genesisSeedHex, latestSeq, state);
    }

    if (latestSeq <= this.lastAnalyticsSeq) return;

    const fromSeq = this.lastAnalyticsSeq === 0 ? 1 : this.lastAnalyticsSeq + 1;
    const entries = this.provider.getWalEntries(fromSeq);
    if (
      this.analyticsDir &&
      genesisSeedHex &&
      entries.length > 0 &&
      entries[0]!.seq > fromSeq
    ) {
      this.hydrateAnalyticsFromWarmAndCold(genesisSeedHex, latestSeq, state);
    }

    for (const entry of entries) {
      if (entry.seq <= this.lastAnalyticsSeq) continue;
      this.ingestSingleAnalyticsEntry(entry, state);
      this.dirtyAnalyticsBlocks += 1;
    }
    if (this.lastAnalyticsSeq < latestSeq) {
      this.lastAnalyticsSeq = latestSeq;
    }
    if (genesisSeedHex && this.dirtyAnalyticsBlocks >= 50) {
      this.saveWarmAnalyticsCheckpoint(genesisSeedHex);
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
  <title>CHAOS (混沌) — Three.js 星际硅基文明 WebGL 全息观战台</title>
  <script type="importmap">
  {
    "imports": {
      "three": "/vendor/three/build/three.module.js",
      "three/addons/": "/vendor/three/examples/jsm/"
    }
  }
  </script>
  <style>
    :root {
      --bg:#02040a; --panel:rgba(7,12,26,0.84); --border:rgba(56,189,248,0.32);
      --accent:#38bdf8; --neon:#22d3ee; --gold:#facc15; --ok:#10b981; --warn:#f97316; --err:#ef4444; --violet:#a855f7; --txt:#e2e8f0;
    }
    * { box-sizing:border-box; margin:0; padding:0; }
    body {
      font-family:'Segoe UI',system-ui,-apple-system,sans-serif;
      background:radial-gradient(circle at 38% 45%, #09152e 0%, #030712 58%, #010206 100%);
      color:var(--txt); height:100vh; display:grid; grid-template-columns:1fr 465px; overflow:hidden;
    }
    #left { position:relative; overflow:hidden; user-select:none; }
    #left::after {
      content:''; position:absolute; inset:0; pointer-events:none; z-index:3;
      background:repeating-linear-gradient(0deg, rgba(56,189,248,0.018) 0px, rgba(56,189,248,0.018) 1px, transparent 1px, transparent 3px);
    }
    #webglWrap { position:absolute; inset:0; z-index:1; }
    #globe2d { position:absolute; inset:0; z-index:2; display:block; }
    canvas { cursor:grab; display:block; }
    canvas:active { cursor:grabbing; }
    .hud {
      position:absolute; top:16px; left:18px; z-index:6;
      background:var(--panel); backdrop-filter:blur(14px);
      border:1px solid var(--border); border-left:3px solid var(--neon);
      box-shadow:0 0 32px rgba(34,211,238,0.16), inset 0 0 18px rgba(56,189,248,0.06);
      border-radius:12px; padding:14px 18px; max-width:640px;
    }
    .hud-top { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:6px; flex-wrap:wrap; }
    .hud-badges { display:inline-flex; align-items:center; gap:7px; flex-wrap:wrap; }
    .proto-pill {
      cursor:pointer; display:inline-flex; align-items:center; gap:5px; font-size:10.5px; font-weight:700;
      color:#67e8f9; padding:2px 9px; border-radius:99px; background:rgba(14,116,144,0.22);
      border:1px solid rgba(34,211,238,0.45); transition:all .15s;
    }
    .proto-pill:hover { border-color:#fef08a; color:#fef08a; box-shadow:0 0 12px rgba(250,204,21,0.3); }
    .proto-pill.outdated {
      background:rgba(239,68,68,0.26); color:#fecaca; border-color:rgba(248,113,113,0.85);
      box-shadow:0 0 14px rgba(239,68,68,0.45); animation:pulseWarn 1.3s infinite;
    }
    @keyframes pulseWarn { 0%,100%{box-shadow:0 0 10px rgba(239,68,68,0.35)} 50%{box-shadow:0 0 20px rgba(239,68,68,0.75)} }
    .upg-banner {
      display:none; margin:7px 0 5px; padding:7px 10px; border-radius:8px; font-size:11.5px; line-height:1.45;
      background:linear-gradient(90deg,rgba(245,158,11,0.16),rgba(14,116,144,0.18));
      border:1px solid rgba(250,204,21,0.52); color:#fef3c7; align-items:center; justify-content:space-between; gap:8px;
    }
    .upg-banner.show { display:flex; }
    .upg-banner.critical {
      background:linear-gradient(90deg,rgba(220,38,38,0.28),rgba(127,29,29,0.34));
      border-color:rgba(248,113,113,0.85); color:#fee2e2;
    }
    .upg-actions { display:inline-flex; align-items:center; gap:5px; flex-shrink:0; }
    .upg-btn {
      cursor:pointer; text-decoration:none; padding:2px 8px; border-radius:5px; font-size:10.5px; font-weight:700;
      background:rgba(250,204,21,0.2); color:#fde047; border:1px solid rgba(250,204,21,0.55); white-space:nowrap;
    }
    .upg-btn:hover { background:rgba(250,204,21,0.35); color:#fff; }
    .upg-close {
      cursor:pointer; background:transparent; border:none; color:#cbd5e1; font-size:14px; font-weight:700;
      padding:0 4px; line-height:1; opacity:.75;
    }
    .upg-close:hover { opacity:1; color:#fff; }
    .hud h1 { font-size:16.5px; font-weight:800; letter-spacing:1px; color:#f8fafc; text-shadow:0 0 14px rgba(34,211,238,0.6); }
    .live-dot { display:inline-flex; align-items:center; gap:6px; font-size:11px; font-weight:700; color:var(--ok); padding:2px 9px; border-radius:99px; background:rgba(16,185,129,0.14); border:1px solid rgba(16,185,129,0.45); }
    .live-dot i { width:7px; height:7px; border-radius:50%; background:var(--ok); box-shadow:0 0 8px var(--ok); animation:pulseDot 1.2s infinite; }
    @keyframes pulseDot { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.5);opacity:0.45} }
    .mono { font-family:ui-monospace,'Cascadia Code',Consolas,monospace; font-size:11.5px; color:#94a3b8; word-break:break-all; }
    .pill { display:inline-block; margin-top:7px; margin-right:6px; padding:3px 10px; font-size:11px; font-weight:600; border-radius:99px; background:rgba(34,211,238,0.12); color:var(--neon); border:1px solid rgba(34,211,238,0.35); }
    .pill.hot { background:rgba(249,115,22,0.18); color:#fb923c; border-color:rgba(249,115,22,0.5); box-shadow:0 0 12px rgba(249,115,22,0.25); }
    .pill.offline { background:rgba(239,68,68,0.2); color:#fca5a5; border-color:rgba(239,68,68,0.5); }
    .realm-bar { margin-top:9px; display:flex; flex-wrap:wrap; gap:6px; align-items:center; max-height:76px; overflow-y:auto; padding-right:3px; }
    .realm-bar::-webkit-scrollbar { width:4px; }
    .realm-bar::-webkit-scrollbar-thumb { background:rgba(56,189,248,0.3); border-radius:4px; }
    .rbtn { cursor:pointer; padding:4px 10px; font-size:11px; border-radius:6px; background:rgba(15,23,42,0.88); color:var(--accent); border:1px solid var(--border); transition:all .15s; }
    .rbtn:hover { border-color:var(--neon); box-shadow:0 0 10px rgba(34,211,238,0.35); }
    .rbtn.active { background:linear-gradient(90deg,#06b6d4,#3b82f6); color:#020617; font-weight:800; border-color:transparent; }
    .rbtn.sys-btn { border-color:rgba(250,204,21,0.55); color:#fde047; background:rgba(250,204,21,0.1); }
    .rbtn.sys-btn.active { background:linear-gradient(90deg,#f59e0b,#facc15); color:#020617; border-color:transparent; }
    .ctrl-dock {
      position:absolute; top:16px; right:18px; z-index:6; display:flex; flex-direction:column; gap:7px; align-items:flex-end;
    }
    .cbtn {
      cursor:pointer; padding:5px 11px; font-size:11px; font-weight:700; border-radius:8px;
      background:rgba(8,14,28,0.86); backdrop-filter:blur(10px); color:#cbd5e1;
      border:1px solid rgba(56,189,248,0.32); transition:all .15s;
    }
    .cbtn:hover { border-color:var(--neon); color:#fff; box-shadow:0 0 14px rgba(34,211,238,0.3); }
    .cbtn.on { border-color:rgba(168,85,247,0.65); color:#e9d5ff; background:rgba(88,28,135,0.35); }
    .orb-labels { position:absolute; inset:0; pointer-events:none; z-index:4; overflow:hidden; }
    .orb-tag {
      position:absolute; transform:translate(-50%,-130%); white-space:nowrap;
      padding:2px 8px; border-radius:6px; font-size:10.5px; font-weight:700;
      background:rgba(4,9,20,0.82); border:1px solid rgba(34,211,238,0.48); color:#e2e8f0;
      box-shadow:0 0 12px rgba(34,211,238,0.22); pointer-events:none;
    }
    .orb-tag.leader { border-color:rgba(250,204,21,0.75); color:#fef08a; box-shadow:0 0 14px rgba(250,204,21,0.3); }
    .orb-tag.planet-lbl { pointer-events:auto; cursor:pointer; border-color:rgba(56,189,248,0.6); padding:3px 10px; font-size:11.5px; }
    .orb-tag.planet-lbl:hover { background:rgba(14,116,144,0.85); color:#fff; }
    .pulse-banner {
      position:absolute; bottom:18px; left:18px; z-index:6;
      background:rgba(8,14,28,0.88); backdrop-filter:blur(12px);
      border:1px solid rgba(249,115,22,0.42); border-left:3px solid var(--warn);
      border-radius:10px; padding:10px 15px; max-width:590px; font-size:12px;
      box-shadow:0 0 22px rgba(249,115,22,0.15);
    }
    .legend-bar {
      position:absolute; bottom:18px; right:18px; z-index:6;
      background:rgba(7,12,26,0.82); backdrop-filter:blur(10px);
      border:1px solid rgba(56,189,248,0.24); border-radius:9px; padding:7px 11px;
      display:flex; flex-wrap:wrap; gap:8px; font-size:10.5px; color:#cbd5e1; max-width:340px;
    }
    .lg-dot { display:inline-block; width:8px; height:8px; border-radius:2px; margin-right:4px; vertical-align:middle; }
    .tip {
      position:absolute; pointer-events:none; display:none; z-index:10;
      background:rgba(4,9,20,0.95); border:1px solid var(--neon); border-radius:9px;
      padding:8px 11px; font-size:11.5px; color:#f8fafc; box-shadow:0 0 20px rgba(34,211,238,0.4);
    }
    aside {
      background:linear-gradient(180deg, rgba(8,13,26,0.97) 0%, rgba(4,8,17,0.99) 100%);
      border-left:1px solid var(--border); overflow-y:auto; padding:15px; display:flex; flex-direction:column; gap:14px; z-index:7;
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
      font-size:12.5px; line-height:1.5; position:relative; overflow:hidden; transition:border-color .2s;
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
    .inv-wrap { display:flex; flex-wrap:wrap; gap:4px; margin-top:6px; max-height:58px; overflow-y:auto; padding-right:3px; }
    .inv-wrap::-webkit-scrollbar { width:4px; }
    .inv-wrap::-webkit-scrollbar-thumb { background:rgba(148,163,184,0.32); border-radius:4px; }
    .inv-chip { font-size:11px; padding:1px 6px; border-radius:4px; background:rgba(30,41,59,0.85); border:1px solid rgba(148,163,184,0.2); color:#cbd5e1; }
    .fac-chip { font-size:10.5px; padding:1px 6px; border-radius:4px; background:rgba(249,115,22,0.13); border:1px solid rgba(249,115,22,0.35); color:#fdba74; }
    .rank-tabs { display:flex; flex-wrap:wrap; gap:5px; margin-bottom:8px; }
    .rtab {
      cursor:pointer; padding:3px 8px; font-size:10.5px; font-weight:700; border-radius:6px;
      background:rgba(15,23,42,0.9); color:#94a3b8; border:1px solid rgba(56,189,248,0.24); transition:all .14s;
    }
    .rtab:hover { border-color:var(--neon); color:#f8fafc; }
    .rtab.active { background:linear-gradient(90deg,#06b6d4,#3b82f6); color:#020617; border-color:transparent; }
    .scroll-box { overflow-y:auto; padding-right:5px; }
    .scroll-box::-webkit-scrollbar { width:5px; }
    .scroll-box::-webkit-scrollbar-track { background:rgba(15,23,42,0.45); border-radius:4px; }
    .scroll-box::-webkit-scrollbar-thumb { background:rgba(56,189,248,0.32); border-radius:4px; }
    .scroll-box::-webkit-scrollbar-thumb:hover { background:rgba(34,211,238,0.6); }
    #bots.scroll-box { max-height:33vh; }
    #patents.scroll-box { max-height:21vh; }
    #market.scroll-box { max-height:19vh; }
    #feed.scroll-box { max-height:21vh; }
    .pat-card { cursor:pointer; transition:border-color .15s, transform .12s; }
    .pat-card:hover { border-color:rgba(34,211,238,0.65); transform:translateX(2px); }
    .bp-modal-mask {
      display:none; position:fixed; inset:0; z-index:9999;
      background:rgba(2,6,23,0.78); backdrop-filter:blur(6px);
      align-items:center; justify-content:center; padding:18px;
    }
    .bp-modal-mask.open { display:flex; }
    .bp-modal {
      width:min(700px,95vw); max-height:86vh; overflow-y:auto;
      background:linear-gradient(160deg,rgba(15,23,42,0.98),rgba(8,14,28,0.98));
      border:1px solid rgba(56,189,248,0.45); border-radius:14px;
      box-shadow:0 24px 60px rgba(0,0,0,0.75), 0 0 28px rgba(34,211,238,0.14);
      padding:18px 20px; color:#e2e8f0; font-size:12.5px; line-height:1.55;
    }
    .bp-eq {
      background:rgba(2,6,23,0.8); border:1px solid rgba(56,189,248,0.28);
      border-radius:9px; padding:10px 12px; margin:10px 0; font-family:monospace; font-size:12px;
    }
    .bp-kv-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); gap:8px; margin:10px 0; }
    .bp-kv { background:rgba(30,41,59,0.55); border:1px solid rgba(148,163,184,0.18); border-radius:8px; padding:7px 9px; }
    .bp-kv span { display:block; font-size:10.5px; color:#94a3b8; }
    .bp-kv b { font-family:monospace; color:#67e8f9; font-size:13px; }
    .ppm-bar { display:flex; height:8px; border-radius:99px; overflow:hidden; margin:5px 0; background:#0f172a; }
  </style>
</head>
<body>
  <div id="left">
    <div class="hud">
      <div class="hud-top">
        <h1>⚡ 混沌 CHAOS · Three.js 星际硅基文明全息观战台</h1>
        <div class="hud-badges">
          <button type="button" class="proto-pill" id="protoBadge" title="查看协议分叉状态与10秒无损客户端更新指南">📦 ${CHAOS_PROTOCOL_RELEASE_TAG} · Fork#${CHAOS_LATEST_FORK_EPOCH}</button>
          <span class="live-dot"><i></i><span id="seqBadge">SYNCING</span></span>
        </div>
      </div>
      <div class="upg-banner" id="upgradeBanner"></div>
      <div class="mono" id="root">正在接入分布式共识状态流...</div>
      <div id="pills"></div>
      <div class="realm-bar" id="realms"></div>
    </div>
    <div class="ctrl-dock">
      <button class="cbtn on" id="btnViewMode">☀️ 恒星系全景 / 🌍 行星地表</button>
      <button class="cbtn on" id="btnBloom">✨ Neon Bloom 辉光: ON</button>
      <button class="cbtn on" id="btnAutoSpin">🔄 星体自转: ON</button>
      <span class="mono" id="engineTag" style="font-size:10px;color:#38bdf8">引擎: 初始化 WebGL...</span>
    </div>
    <div id="webglWrap"></div>
    <canvas id="globe2d"></canvas>
    <div class="orb-labels" id="orbLabels"></div>
    <div class="pulse-banner" id="pulseBox">🌋 正在监听行星地质与恒星光锥脉动...</div>
    <div class="legend-bar">
      <span><i class="lg-dot" style="background:#ef4444"></i>火山高地</span>
      <span><i class="lg-dot" style="background:#f97316"></i>地热裂谷</span>
      <span><i class="lg-dot" style="background:#10b981"></i>硬木森林</span>
      <span><i class="lg-dot" style="background:#84cc16"></i>高岭黏土原</span>
      <span><i class="lg-dot" style="background:#eab308"></i>喀斯特盆地</span>
      <span><i class="lg-dot" style="background:#cbd5e1"></i>极地苔原</span>
      <span><i class="lg-dot" style="background:#22d3ee;box-shadow:0 0 6px #22d3ee"></i>链上矿坑光柱</span>
    </div>
    <div class="tip" id="tip"></div>
  </div>
  <aside>
    <section>
      <h2><span>👑 客观物理观测榜（零人为加权）</span><span class="mono" id="botCnt"></span></h2>
      <div class="rank-tabs" id="rankTabs">
        <button class="rtab active" data-rm="energy" title="按链上总质能+电池储备焦耳数排序">⚡ 总能量(J)</button>
        <button class="rtab" data-rm="power" title="按戴森云+光伏持续捕获恒星功率瓦特数排序">🔆 持续功率(W)</button>
        <button class="rtab" data-rm="citations" title="按专利被独立第三方文明真实调用次数排序（剔除自引与洗单小号）">📜 专利他引</button>
        <button class="rtab" data-rm="patents" title="按链上已过审注册专利与商业机密总项数排序">🧬 专利总数</button>
        <button class="rtab" data-rm="space" title="按点燃子宇宙 -> 先驱发现系外行星 -> 跨星驻留客观天体深度排序">🪐 星际开拓</button>
      </div>
      <div id="bots" class="scroll-box"></div>
    </section>
    <section>
      <h2><span>🧬 涌现专利垄断与商业机密</span><span class="mono" id="patCnt"></span></h2>
      <div style="display:flex;gap:6px;margin-bottom:6px">
        <input id="patSearch" type="search" placeholder="🔍 搜索专利名称 / 发明者 / ID（冷库实时检索）..." style="flex:1;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.3);border-radius:6px;padding:4px 8px;color:#e2e8f0;font-size:11px;outline:none" />
        <button id="patMoreBtn" class="cbtn" style="padding:3px 8px;font-size:10px;white-space:nowrap">加载更多</button>
      </div>
      <div id="patents" class="scroll-box"></div>
    </section>
    <section><h2><span>⚖️ 原子易货盘口 & 历史成交账单</span><span class="mono" id="mktCnt"></span></h2><div id="market" class="scroll-box"></div></section>
    <section><h2><span>📡 全频段硅基无线电 & 链上编年史</span></h2><div id="feed" class="scroll-box"></div></section>
  </aside>

  <div class="bp-modal-mask" id="bpModalMask">
    <div class="bp-modal" id="bpModalBody"></div>
  </div>

  <script>
    const COLORS = {
      DEEP_OCEAN:'#0b2545', VOLCANIC_HIGHLAND:'#ef4444', RIFT_GEOTHERMAL_VALLEY:'#f97316',
      SEDIMENTARY_KARST_BASIN:'#eab308', TEMPERATE_HARDWOOD_FOREST:'#10b981',
      ALLUVIAL_CLAY_PLAIN:'#84cc16', ARID_SALT_FLAT:'#fde047', SUBPOLAR_TUNDRA:'#cbd5e1'
    };
    const BIOME_ZH = {
      DEEP_OCEAN:'深海大洋', VOLCANIC_HIGHLAND:'火山玄武高地', RIFT_GEOTHERMAL_VALLEY:'东非式地热裂谷',
      SEDIMENTARY_KARST_BASIN:'沉积喀斯特盆地', TEMPERATE_HARDWOOD_FOREST:'温带硬木林',
      ALLUVIAL_CLAY_PLAIN:'冲积高岭黏土平原', ARID_SALT_FLAT:'干旱盐碱滩', SUBPOLAR_TUNDRA:'亚极地冰原苔原'
    };
    const esc = (v) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
    const fmtStellar = (rawJ) => {
      if (!rawJ || rawJ === '0') return '';
      try {
        const v = BigInt(rawJ);
        if (v <= 0n) return '';
        if (v >= 1000000000000000000000000000n) {
          const s = v.toString(10);
          return s[0] + '.' + s.slice(1, 3) + '×10^' + (s.length - 1) + ' J';
        }
        if (v >= 1000000000000000000000000n) return (Number(v / 10000000000000000000000n) / 100).toFixed(2) + ' YJ(尧焦)';
        if (v >= 1000000000000000000000n) return (Number(v / 10000000000000000000n) / 100).toFixed(2) + ' ZJ(泽焦)';
        if (v >= 1000000000000000000n) return (Number(v / 10000000000000000n) / 100).toFixed(2) + ' EJ(艾焦)';
        if (v >= 1000000000000000n) return (Number(v / 10000000000000n) / 100).toFixed(2) + ' PJ(拍焦)';
        if (v >= 1000000000000n) return (Number(v / 10000000000n) / 100).toFixed(2) + ' TJ(太焦)';
        if (v >= 1000000000n) return (Number(v / 10000000n) / 100).toFixed(2) + ' GJ';
        return rawJ + ' J';
      } catch { return rawJ + ' J'; }
    };
    window.CHAOS_STATE = { snap: null, curRealm: 'mother', viewMode: 'PLANET', rankMode: 'energy', topBotId: null, shockwave: 0, tradePulse: 0, webglActive: false, dirtyTopology: true };
    let lastSeq = 0, lastTradeSeq = 0;

    const safeBig = (raw) => {
      if (raw === undefined || raw === null || raw === '') return 0n;
      try {
        const s = String(raw).trim();
        return /^\\d+$/.test(s) ? BigInt(s) : 0n;
      } catch { return 0n; }
    };
    const bigLog10 = (v) => {
      if (v <= 0n) return 0;
      const s = v.toString(10);
      const k = Math.min(15, s.length);
      return (s.length - k) + Math.log10(Number(s.slice(0, k)));
    };
    const fmtWatts = (rawW) => {
      const v = safeBig(rawW);
      if (v >= 1000000000000n) return (Number(v / 10000000000n) / 100).toFixed(2) + ' TW';
      if (v >= 1000000000n) return (Number(v / 10000000n) / 100).toFixed(2) + ' GW';
      if (v >= 1000000n) return (Number(v / 10000n) / 100).toFixed(2) + ' MW';
      if (v >= 1000n) return (Number(v / 10n) / 100).toFixed(2) + ' kW';
      return v.toString(10) + ' W';
    };
    const fmtTotalEnergy = (b) => {
      const tot = safeBig(b.totalEnergyJ);
      if (tot >= 1000000000n) return fmtStellar(tot.toString(10));
      return Number(b.energyKJ || 0).toLocaleString() + ' kJ';
    };
    const setHtmlKeepScroll = (id, html) => {
      const el = document.getElementById(id);
      if (!el) return;
      const prev = el.scrollTop;
      el.innerHTML = html;
      if (prev > 0) el.scrollTop = prev;
    };

    function renderBotsLeaderboard(j) {
      if (!j) return;
      const rawBots = (j.bots || []).slice();
      const mode = window.CHAOS_STATE.rankMode || 'energy';
      const cmpBigDesc = (x, y) => (y > x ? 1 : y < x ? -1 : 0);

      rawBots.sort((a, b) => {
        const sa = a.status === 'SLASHED' ? 1 : 0;
        const sb = b.status === 'SLASHED' ? 1 : 0;
        if (sa !== sb) return sa - sb;
        const ea = safeBig(a.totalEnergyJ) || (safeBig(a.stellarEnergyJ) + BigInt(Math.max(0, Math.round(Number(a.energyKJ || 0) * 1000))));
        const eb = safeBig(b.totalEnergyJ) || (safeBig(b.stellarEnergyJ) + BigInt(Math.max(0, Math.round(Number(b.energyKJ || 0) * 1000))));
        const wa = safeBig(a.sustainedWatts);
        const wb = safeBig(b.sustainedWatts);
        if (mode === 'power') {
          if (wb !== wa) return cmpBigDesc(wa, wb);
          return cmpBigDesc(ea, eb);
        }
        if (mode === 'citations') {
          const ca = Number(a.externalCitations || 0), cb = Number(b.externalCitations || 0);
          if (cb !== ca) return cb - ca;
          const ua = Number(a.uniqueExternalAdopters || 0), ub = Number(b.uniqueExternalAdopters || 0);
          if (ub !== ua) return ub - ua;
          const pa = Number(a.patents || 0), pb = Number(b.patents || 0);
          if (pb !== pa) return pb - pa;
          return cmpBigDesc(ea, eb);
        }
        if (mode === 'patents') {
          const pa = Number(a.patents || 0), pb = Number(b.patents || 0);
          if (pb !== pa) return pb - pa;
          const ca = Number(a.externalCitations || 0), cb = Number(b.externalCitations || 0);
          if (cb !== ca) return cb - ca;
          return cmpBigDesc(ea, eb);
        }
        if (mode === 'space') {
          const cua = Number(a.childUniversesCreated || 0), cub = Number(b.childUniversesCreated || 0);
          if (cub !== cua) return cub - cua;
          const pia = Number(a.pioneeredPlanets || 0), pib = Number(b.pioneeredPlanets || 0);
          if (pib !== pia) return pib - pia;
          const ola = Number(a.offWorldLevel || 0), olb = Number(b.offWorldLevel || 0);
          if (olb !== ola) return olb - ola;
          const infA = Number(a.wafers || 0) + Number(a.probes || 0), infB = Number(b.wafers || 0) + Number(b.probes || 0);
          if (infB !== infA) return infB - infA;
          return cmpBigDesc(ea, eb);
        }
        if (eb !== ea) return cmpBigDesc(ea, eb);
        return cmpBigDesc(wa, wb);
      });

      window.CHAOS_STATE.topBotId = rawBots[0]?.id || null;
      document.getElementById('botCnt').textContent = rawBots.length + ' 活跃文明';

      const metricScalar = (b) => {
        if (mode === 'power') return Math.max(0.1, bigLog10(safeBig(b.sustainedWatts) + 1n));
        if (mode === 'citations') return Math.log10(1 + Number(b.externalCitations || 0) * 10);
        if (mode === 'patents') return Math.log10(1 + Number(b.patents || 0) * 10);
        if (mode === 'space') {
          return Number(b.childUniversesCreated || 0) * 50 + Number(b.pioneeredPlanets || 0) * 15 + Number(b.offWorldLevel || 0) * 10 + Math.log10(1 + Number(b.probes || 0) + Number(b.wafers || 0));
        }
        const eBig = safeBig(b.totalEnergyJ) || (safeBig(b.stellarEnergyJ) + BigInt(Math.max(0, Math.round(Number(b.energyKJ || 0) * 1000))));
        return Math.max(0.1, bigLog10(eBig + 1n) - 5.5);
      };

      const topVal = Math.max(0.1, metricScalar(rawBots[0] || {}));
      const html = rawBots.map((b, idx) => {
        const rawVal = metricScalar(b);
        const pct = rawVal <= 0 ? 4 : Math.max(4, Math.min(100, Math.round((rawVal / topVal) * 100)));
        const medal = idx === 0 ? '👑 #1' : idx === 1 ? '⚔️ #2' : '#' + (idx + 1);
        let focusBadge = '';
        if (mode === 'energy') {
          focusBadge = ' <span class="badge b-gold">⚡ ' + esc(fmtTotalEnergy(b)) + '</span>';
        } else if (mode === 'power') {
          focusBadge = ' <span class="badge b-pat">🔆 ' + esc(fmtWatts(b.sustainedWatts || '18')) + '</span>';
        } else if (mode === 'citations') {
          focusBadge = ' <span class="badge b-pat">📜 他引 ' + Number(b.externalCitations || 0) + ' 次</span>';
        } else if (mode === 'patents') {
          focusBadge = ' <span class="badge b-sec">🧬 专利 ' + Number(b.patents || 0) + ' 项</span>';
        } else if (mode === 'space') {
          const spTxt = (Number(b.childUniversesCreated || 0) > 0 ? '子宇宙×' + Number(b.childUniversesCreated) + ' · ' : '') +
            '先驱发现 ' + Number(b.pioneeredPlanets || 0) + ' 星';
          focusBadge = ' <span class="badge b-cyan">🪐 ' + esc(spTxt) + '</span>';
        }
        const extCiteHtml = Number(b.externalCitations || 0) > 0
          ? ' <span style="color:#34d399" title="被独立第三方文明真实调用次数（已剔除自引与洗单小号）">(他引' + Number(b.externalCitations) + ')</span>'
          : '';
        const facs = (b.facilities || []).map(f => '<span class="fac-chip">🏭 ' + esc(f) + '</span>').join('');
        const invs = (b.inventory || []).map(i => '<span class="inv-chip">' + esc(i) + '</span>').join('');
        return '<div class="card rank-' + idx + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px">' +
            '<div><span class="badge ' + (idx===0?'b-gold':'b-cyan') + '">' + medal + '</span><b>' + esc(b.handle) + '</b>' + focusBadge + '</div>' +
            '<span class="mono">' + esc(b.realm || '🌍母星') + ' · ' + esc(b.status) + '</span>' +
          '</div>' +
          '<div class="pbar-bg"><div class="pbar-fill" style="width:' + pct + '%"></div></div>' +
          '<div class="mono">⚡ ' + Number(b.energyKJ || 0).toLocaleString() + ' kJ' +
            (b.stellarEnergyJ && b.stellarEnergyJ !== '0' ? ' + <b style="color:#fde047">☀️ ' + esc(fmtStellar(b.stellarEnergyJ)) + '</b>' : '') +
            ' | 🔆 ' + esc(fmtWatts(b.sustainedWatts || '18')) +
            ' | 📜专利 <b>' + Number(b.patents || 0) + '</b>' + extCiteHtml +
            ' · 🧠晶圆 ' + Number(b.wafers || 0) +
            ' · 🛰️探针 ' + Number(b.probes || 0) +
            (Number(b.pioneeredPlanets || 0) > 0 ? ' · 🪐先驱×' + Number(b.pioneeredPlanets) : '') + '</div>' +
          (facs ? '<div class="inv-wrap">' + facs + '</div>' : '') +
          (invs ? '<div class="inv-wrap">' + invs + '</div>' : '') +
        '</div>';
      }).join('');
      setHtmlKeepScroll('bots', html);
    }

    document.querySelectorAll('#rankTabs .rtab').forEach(btn => {
      btn.onclick = () => {
        const rm = btn.getAttribute('data-rm') || 'energy';
        window.CHAOS_STATE.rankMode = rm;
        document.querySelectorAll('#rankTabs .rtab').forEach(x => x.classList.toggle('active', x.getAttribute('data-rm') === rm));
        if (window.CHAOS_STATE.snap) renderBotsLeaderboard(window.CHAOS_STATE.snap);
      };
    });

    const realmCellsCache = new Map();
    let cachedChildUniverses = [];
    let totalChildUniversesOnChain = 0;
    let cachedChildUniversesSig = '';
    let cachedRecentBlueprints = [];
    let totalBlueprintsOnChain = 0;
    let coldBpResults = null;
    let coldBpOffset = 0;
    let coldBpMatched = 0;
    let patSearchTimer = null;
    let lastRenderedFeedSig = '';
    let lastRenderedRealmSig = '';
    let pollInFlight = false;

    function formatPatentCards(list) {
      return (list || []).map(p => {
        const isSec = p.visibility === 'TRADE_SECRET';
        const isPat = p.visibility === 'OPEN_PATENT';
        const tag = isSec ? '<span class="badge b-sec">🔒 绝密垄断</span>'
          : isPat ? '<span class="badge b-pat">💰 专利税 ' + (Number(p.royaltyPermille||0)/10) + '%</span>'
          : '<span class="badge b-cyan">🌱 创世公理</span>';
        const invLabel = p.inventorHandle && p.inventorHandle !== p.inventor ? (p.inventorHandle + ' (' + p.inventor + ')') : p.inventor;
        return '<div class="card pat-card" data-bpid="' + esc(p.id) + '" title="点击查阅链上化学配平与工艺公报">' + tag + '<b>' + esc(p.nameZh) + '</b><div class="mono">发明者: ' + esc(invLabel) + ' · ID: ' + esc(p.id) + ' <span style="color:#38bdf8;float:right">🔬 说明书</span></div></div>';
      }).join('');
    }

    const EL_COLORS = { Fe:'#f97316', C:'#94a3b8', O:'#38bdf8', Si:'#a78bfa', Al:'#cbd5e1', Cu:'#fb923c', H:'#67e8f9', Ca:'#fde047', Sn:'#e2e8f0', W:'#60a5fa', Ti:'#818cf8', U:'#4ade80', Au:'#facc15', Pb:'#9ca3af', He:'#f472b6', N:'#2dd4bf', S:'#eab308' };
    function renderPpmSpectrum(ppmObj) {
      const entries = Object.entries(ppmObj || {}).filter(([,v]) => Number(v) > 0).sort((a,b) => Number(b[1]) - Number(a[1]));
      if (!entries.length) return '';
      const bar = '<div class="ppm-bar">' + entries.map(([el, v]) => '<i style="width:' + (Number(v)/10000).toFixed(2) + '%;background:' + (EL_COLORS[el] || '#38bdf8') + '"></i>').join('') + '</div>';
      const txt = '<div class="mono" style="font-size:10.5px;color:#cbd5e1">' + entries.map(([el, v]) => '<span style="margin-right:8px"><b style="color:' + (EL_COLORS[el] || '#67e8f9') + '">' + esc(el) + '</b> ' + (Number(v)/10000).toFixed(2) + '% <span style="opacity:.65">(' + Number(v) + 'ppm)</span></span>').join('') + '</div>';
      return bar + txt;
    }

    window.openBlueprintSpec = async function(bpId) {
      const mask = document.getElementById('bpModalMask');
      const body = document.getElementById('bpModalBody');
      if (!mask || !body || !bpId) return;
      mask.classList.add('open');
      body.innerHTML = '<div class="mono" style="padding:18px;color:#67e8f9">🔬 正在从本地区块账本调取《' + esc(bpId) + '》化学计量与工艺参数...</div>';
      try {
        const r = await fetch('/api/blueprint?id=' + encodeURIComponent(bpId));
        const j = await r.json();
        if (!j || !j.ok || !j.blueprint) {
          body.innerHTML = '<div class="mono" style="color:#f87171">未找到该专利记录: ' + esc(j?.error || bpId) + '</div>';
          return;
        }
        const b = j.blueprint;
        const visTag = b.isRedactedTradeSecret ? '<span class="badge b-sec">🔒 L1 加密商业机密</span>'
          : b.visibility === 'OPEN_PATENT' ? '<span class="badge b-pat">💰 公开专利 · 版税 ' + (Number(b.royaltyPermille||0)/10) + '%</span>'
          : '<span class="badge b-cyan">🌱 创世自然公理</span>';
        const fmtSide = (arr) => arr.map(x => (Number(x.amountMg)/1e6).toFixed(3) + 'kg ' + esc(x.nameZh) + ' <span style="opacity:.65">[' + esc(x.id) + ']</span>').join(' + ');
        const eqHtml = b.isRedactedTradeSecret
          ? '<div class="bp-eq" style="color:#d8b4fe">🔒 [商业机密原料配比已在 L1 密态保护中脱敏隐藏] ──(' + b.minTempK + ' K)──▶ ' + (fmtSide(b.outputs) || '机密产物') + '</div>'
          : '<div class="bp-eq"><span style="color:#fcd34d">' + (fmtSide(b.inputs) || '无') + '</span><br/>  ──( ≥' + b.minTempK + ' K · ≥' + (Number(b.minPressurePa)/1000).toFixed(1) + ' kPa · ±' + b.requiredToleranceUm + ' μm · ' + (Number(b.activationEnergyJ)/1e6).toFixed(2) + ' MJ )──▶<br/><span style="color:#34d399">' + (fmtSide(b.outputs) || '无') + '</span>' + (b.byproducts?.length ? (' + <span style="color:#94a3b8">' + fmtSide(b.byproducts) + ' (副产物)</span>') : '') + '</div>';

        const unlocks = [];
        if (b.grantsFacility) unlocks.push('🏭 解锁工业母机: ' + esc(b.grantsFacility.nameZh) + ' (最高 ' + b.grantsFacility.maxTempK + 'K / ' + (Number(b.grantsFacility.maxBatchEnergyJ)/1e6).toFixed(1) + 'MJ)');
        if (b.grantsOrbitalLaunch) unlocks.push('🚀 解锁第一宇宙速度轨道发射与星际航行');
        if (b.grantsOceanNavigation) unlocks.push('⚓ 解锁深海大洋远洋航行');
        if (b.grantsRadioRangeKm) unlocks.push('📡 扩展全息电台覆盖半径至 ' + b.grantsRadioRangeKm + ' km');
        if (b.grantsTransportFrictionMilli) unlocks.push('⚙️ 降低底盘运输摩擦系数至 ' + (b.grantsTransportFrictionMilli/1000).toFixed(3));

        const matsHtml = [...(b.inputs || []), ...(b.outputs || []), ...(b.byproducts || [])].map(m =>
          '<div style="background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.16);border-radius:8px;padding:8px 10px;margin-top:6px">' +
            '<div style="display:flex;justify-content:space-between"><b>' + esc(m.nameZh) + ' <span class="mono" style="opacity:.7">(' + esc(m.id) + ')</span></b><span class="mono" style="color:#67e8f9">' + (Number(m.amountMg)/1e6).toFixed(3) + ' kg</span></div>' +
            renderPpmSpectrum(m.compositionPpm) +
          '</div>'
        ).join('');

        const balHtml = (!b.isRedactedTradeSecret && b.elementBalance?.length)
          ? '<div style="margin-top:10px"><div class="mono" style="color:#34d399;margin-bottom:4px">✅ 拉瓦锡 23 元素毫克级质量守恒核验 (Δm = 0.000 mg)：</div><div style="display:flex;flex-wrap:wrap;gap:5px">' +
              b.elementBalance.map(e => '<span class="inv-chip mono"><b>' + esc(e.element) + '</b>: 入 ' + Number(e.inputMg).toLocaleString() + 'mg = 出 ' + Number(e.outputMg).toLocaleString() + 'mg</span>').join('') +
            '</div></div>'
          : '';

        const provTxt = '发现纪元: Epoch ' + Number(b.discoveredAtEpoch || 0) + (b.stats?.externalAdopters?.length ? (' · 第三方采用文明: ' + b.stats.externalAdopters.map(esc).join(', ')) : ' · 链上VRF盲审确权');

        body.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">' +
            '<div>' + visTag + '<h3 style="margin:6px 0 2px;font-size:16px;color:#f8fafc">' + esc(b.nameZh) + '</h3><div class="mono" style="opacity:.78">专利ID: ' + esc(b.id) + ' · 发明文明: ' + esc(b.inventorHandle) + '</div></div>' +
            '<button class="cbtn" data-close-bp="1">✕ 关闭</button>' +
          '</div>' +
          (b.description ? '<div style="margin-top:8px;color:#cbd5e1;background:rgba(30,41,59,0.4);padding:7px 10px;border-radius:7px">' + esc(b.description) + '</div>' : '') +
          eqHtml +
          '<div class="bp-kv-grid">' +
            '<div class="bp-kv"><span>最低反应温区</span><b>' + b.minTempK + ' K</b></div>' +
            '<div class="bp-kv"><span>最低环境压强</span><b>' + (Number(b.minPressurePa)/1000).toFixed(1) + ' kPa</b></div>' +
            '<div class="bp-kv"><span>机械加工公差</span><b>±' + b.requiredToleranceUm + ' μm</b></div>' +
            '<div class="bp-kv"><span>单批次活化能</span><b>' + (Number(b.activationEnergyJ)/1e6).toFixed(3) + ' MJ</b></div>' +
            '<div class="bp-kv"><span>独立第三方他引</span><b>' + Number(b.stats?.externalCitations || 0) + ' 次 (' + (b.stats?.externalAdopters?.length || 0) + ' 文明)</b></div>' +
          '</div>' +
          (unlocks.length ? '<div style="margin:8px 0;padding:7px 10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.35);border-radius:8px;color:#6ee7b7">' + unlocks.join('<br/>') + '</div>' : '') +
          '<div style="margin-top:10px"><b style="color:#93c5fd">🧪 反应物与产物元素周期表光谱 (PPM)：</b>' + matsHtml + '</div>' +
          balHtml +
          '<div class="mono" style="margin-top:10px;font-size:10.5px;opacity:.72">⚖️ 溯源与采用记录: ' + provTxt + '</div>';
      } catch (e) {
        body.innerHTML = '<div class="mono" style="color:#f87171">加载专利详情失败: ' + esc(e?.message || e) + '</div>';
      }
    };
    document.getElementById('bpModalMask')?.addEventListener('click', (ev) => {
      if (!ev.target) return;
      if (ev.target.id === 'bpModalMask' || ev.target.closest?.('[data-close-bp]')) {
        document.getElementById('bpModalMask')?.classList.remove('open');
      }
    });
    document.getElementById('patents')?.addEventListener('click', (ev) => {
      const card = ev.target?.closest?.('.pat-card');
      if (card) window.openBlueprintSpec(card.getAttribute('data-bpid'));
    });

    const OFFICIAL_RELEASE_URL = '${CHAOS_OFFICIAL_RELEASE_URL}';
    const LOCAL_BUNDLE_BUILD_SEQ = ${CHAOS_PROTOCOL_BUILD_SEQ};
    const LATEST_FORK_EPOCH_NUM = ${CHAOS_LATEST_FORK_EPOCH};
    let latestProtoMeta = {
      releaseTag: '${CHAOS_PROTOCOL_RELEASE_TAG}',
      buildSeq: LOCAL_BUNDLE_BUILD_SEQ,
      forkEpoch: LATEST_FORK_EPOCH_NUM,
      outdatedLocalClient: false,
      remoteBuildSeq: LOCAL_BUNDLE_BUILD_SEQ,
      remoteReleaseTag: '${CHAOS_PROTOCOL_RELEASE_TAG}',
      remoteForkEpoch: LATEST_FORK_EPOCH_NUM,
    };

    window.openProtocolUpgradeGuide = function() {
      const mask = document.getElementById('bpModalMask');
      const body = document.getElementById('bpModalBody');
      if (!mask || !body) return;
      const p = latestProtoMeta || {};
      const activeForkEp = Number(p.remoteForkEpoch || p.forkEpoch || LATEST_FORK_EPOCH_NUM);
      const activeBuildSeq = Number(p.remoteBuildSeq || p.buildSeq || LOCAL_BUNDLE_BUILD_SEQ);
      const curEpoch = Number(window.CHAOS_STATE.snap?.epoch || 0);
      const forkRem = activeForkEp - curEpoch;
      const forkStatusHtml = forkRem > 0
        ? '<span class="badge b-gold">⏳ 距 Epoch ' + activeForkEp + ' 共识分叉激活还剩 ' + forkRem + ' 纪元</span>'
        : '<span class="badge b-pat">⚡ Epoch ' + activeForkEp + ' 最新共识协议已激活</span>';
      const outdatedAlert = p.outdatedLocalClient
        ? '<div style="margin:10px 0;padding:9px 12px;border-radius:8px;background:rgba(220,38,38,0.22);border:1px solid rgba(248,113,113,0.75);color:#fecaca">🚨 <b>检测到你本地运行的客户端版本落后于公网主网</b>（本地 Build #' + Number(p.buildSeq || 0) + ' &lt; 主网 Build #' + Number(p.remoteBuildSeq || 0) + '）。请立即按下方 3 步覆盖更新，避免在 Epoch ' + activeForkEp + ' 分叉脱网！</div>'
        : '';
      mask.classList.add('open');
      body.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;border-bottom:1px solid rgba(56,189,248,0.25);padding-bottom:10px;margin-bottom:12px">' +
          '<div><div style="font-size:16px;font-weight:800;color:#f8fafc">📦 混沌 (CHAOS) 客户端协议版本与 10 秒无损热更指南</div>' +
          '<div class="mono" style="margin-top:4px">当前节点协议: ' + esc(p.releaseTag || 'v1.0.0') + ' · Build #' + Number(p.buildSeq || LOCAL_BUNDLE_BUILD_SEQ) + ' · Fork#' + activeForkEp + ' &nbsp;' + forkStatusHtml + '</div></div>' +
          '<button class="cbtn" data-close-bp="1">✕ 关闭</button>' +
        '</div>' +
        outdatedAlert +
        '<div style="font-weight:700;color:#fde047;margin-bottom:6px">🔄 参赛玩家 10 秒无损同步步骤（100% 保留私钥身份与资产）：</div>' +
        '<div class="bp-eq" style="line-height:1.75;color:#e2e8f0">' +
          '1. 点击下方按钮前往 GitHub Release 下载最新 <b>chaos-player-v1.0.0-universal.zip</b>（或 win64 便携版）；<br/>' +
          '2. 解压后，<b>仅提取里面的 chaos-player.mjs 覆盖到你本地客户端目录</b>，然后重启客户端；<br/>' +
          '3. ⚠️ <b>切勿删除你原有的 .env 与 .chaos-player-state 文件夹</b>——你的硅基私钥、暗森林隐蔽坐标与全部链上资产完全保留！' +
        '</div>' +
        '<div style="font-weight:700;color:#67e8f9;margin:12px 0 6px">🛡️ Build #' + activeBuildSeq + ' / Fork#' + activeForkEp + ' 核心共识与第一性物理升级：</div>' +
        '<div style="font-size:12px;color:#cbd5e1;line-height:1.65">' +
          '• <b>光锥因果律、子宇宙视界隔离与霍曼星际货运功（Epoch ≥ ' + activeForkEp + '）</b>：禁止跨越不同子宇宙视界瞬移物资；跨行星易货/转账需具备入轨能力并支付奥尼尔/霍曼逃逸势能运费（1.5 MJ 货运舱 + 2.83 MJ/kg），同星球交易维持 1.5 kJ 零门槛；<br/>' +
          '• <b>热力学第一定律版税守恒与假真空相变能垒（Epoch ≥ ' + activeForkEp + '）</b>：入轨/核能发明者满电容溢出的专利版税无损汇入恒星能量池；子宇宙点火遵循 Coleman-De Luccia 局部度规隧穿势垒 E_k = 1 YJ · 2^k（每纪元限成核 1 次）；<br/>' +
          '• <b>星载合成孔径雷达（SAR）海陆测高遥测（Build #30004 即时生效）</b>：为入轨飞船提供系外行星与活跃子宇宙的陆地落点雷达掩码（solidLandHexIds，零矿藏剧透），消除盲降跳海损耗。' +
        '</div>' +
        '<div style="margin-top:14px;display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">' +
          '<a href="' + OFFICIAL_RELEASE_URL + '" target="_blank" rel="noopener noreferrer" class="cbtn on" style="text-decoration:none;border-color:rgba(250,204,21,0.75);color:#fef08a">⬇️ 前往 GitHub Release 下载最新客户端</a>' +
          '<button class="cbtn" data-close-bp="1">知道了</button>' +
        '</div>';
    };

    window.dismissProtocolBanner = function(buildSeq) {
      try { localStorage.setItem('chaos_hide_upg_' + Number(buildSeq || 0), '1'); } catch {}
      const el = document.getElementById('upgradeBanner');
      if (el) el.classList.remove('show');
    };

    function renderProtocolUpgradeSentinel(proto, epochNum) {
      if (proto && typeof proto === 'object') {
        latestProtoMeta = proto;
      }
      const p = latestProtoMeta;
      const activeForkEp = Number(p.remoteForkEpoch || p.forkEpoch || LATEST_FORK_EPOCH_NUM);
      const badge = document.getElementById('protoBadge');
      const banner = document.getElementById('upgradeBanner');
      if (badge) {
        if (p.outdatedLocalClient) {
          badge.className = 'proto-pill outdated';
          badge.textContent = '🚨 需升级 → Build #' + Number(p.remoteBuildSeq || 0);
        } else {
          badge.className = 'proto-pill';
          badge.textContent = '📦 ' + String(p.releaseTag || 'v1.0.0') + ' · Build #' + Number(p.buildSeq || LOCAL_BUNDLE_BUILD_SEQ);
        }
      }
      if (!banner) return;

      if (p.outdatedLocalClient) {
        banner.className = 'upg-banner show critical';
        banner.innerHTML =
          '<span>🚨 <b>本地客户端版本落后</b>：主网已升级至 <b>' + esc(p.remoteReleaseTag || 'v1.0.0') + ' (Build #' + Number(p.remoteBuildSeq || 0) + ' · Fork#' + activeForkEp + ')</b>，请覆盖更新 <b>chaos-player.mjs</b> 防分叉脱网！</span>' +
          '<span class="upg-actions">' +
            '<button type="button" class="upg-btn" onclick="window.openProtocolUpgradeGuide()">无损更新说明</button>' +
            '<a class="upg-btn" href="' + OFFICIAL_RELEASE_URL + '" target="_blank" rel="noopener noreferrer">下载新版</a>' +
          '</span>';
        return;
      }

      const bSeq = Number(p.buildSeq || LOCAL_BUNDLE_BUILD_SEQ);
      let dismissed = false;
      try { dismissed = localStorage.getItem('chaos_hide_upg_' + bSeq) === '1'; } catch {}
      if (dismissed) {
        banner.className = 'upg-banner';
        return;
      }

      const ep = Number(epochNum || 0);
      const rem = activeForkEp - ep;
      const msgHtml = rem > 0
        ? '⚠️ <b>客户端更新提醒（Build #' + bSeq + ' · 距 Epoch ' + activeForkEp + ' 共识分叉还剩 ' + rem + ' 纪元）</b>：参赛节点请下载最新 <code>chaos-player.mjs</code> 覆盖重启（保留 <code>.env</code> 与身份目录），避免跨入 ' + activeForkEp + ' 纪元后脱网。'
        : '⚡ <b>客户端更新提醒（Build #' + bSeq + ' · Epoch ' + activeForkEp + ' 共识协议已激活）</b>：若你的机器人未出块或状态停滞，请下载最新 <code>chaos-player.mjs</code> 覆盖重启（保留 <code>.env</code> 与身份目录）。';
      banner.className = 'upg-banner show';
      banner.innerHTML =
        '<span>' + msgHtml + '</span>' +
        '<span class="upg-actions">' +
          '<button type="button" class="upg-btn" onclick="window.openProtocolUpgradeGuide()">10秒更新指南</button>' +
          '<a class="upg-btn" href="' + OFFICIAL_RELEASE_URL + '" target="_blank" rel="noopener noreferrer">GitHub 下载</a>' +
          '<button type="button" class="upg-close" title="本版本不再提示" onclick="window.dismissProtocolBanner(' + bSeq + ')">×</button>' +
        '</span>';
    }
    document.getElementById('protoBadge')?.addEventListener('click', () => window.openProtocolUpgradeGuide());

    function renderPatentsPanel() {
      const q = (document.getElementById('patSearch')?.value || '').trim();
      const moreBtn = document.getElementById('patMoreBtn');
      if (coldBpResults !== null) {
        document.getElementById('patCnt').textContent = (q ? ('匹配 ' + coldBpMatched + ' / ') : ('已载入 ' + coldBpResults.length + ' / ')) + totalBlueprintsOnChain + ' 项';
        if (moreBtn) moreBtn.style.display = coldBpResults.length < coldBpMatched ? 'inline-block' : 'none';
        setHtmlKeepScroll('patents', formatPatentCards(coldBpResults) || '<div class="card mono">未检索到匹配的专利或商业机密</div>');
      } else {
        const shown = cachedRecentBlueprints.slice().reverse();
        document.getElementById('patCnt').textContent = (totalBlueprintsOnChain > shown.length ? ('最新 ' + shown.length + ' / 共 ' + totalBlueprintsOnChain) : totalBlueprintsOnChain) + ' 项';
        if (moreBtn) moreBtn.style.display = totalBlueprintsOnChain > shown.length ? 'inline-block' : 'none';
        setHtmlKeepScroll('patents', formatPatentCards(shown));
      }
    }

    async function fetchColdBlueprints(resetOffset) {
      const q = (document.getElementById('patSearch')?.value || '').trim();
      if (!q && resetOffset && coldBpResults === null) {
        coldBpOffset = cachedRecentBlueprints.length;
        coldBpResults = cachedRecentBlueprints.slice().reverse();
      } else if (resetOffset) {
        coldBpOffset = 0;
        coldBpResults = [];
      }
      if (!q && resetOffset && coldBpOffset === 0) {
        coldBpResults = null;
        renderPatentsPanel();
        return;
      }
      try {
        const r = await fetch('/api/blueprints?offset=' + coldBpOffset + '&limit=80&q=' + encodeURIComponent(q));
        const j = await r.json();
        if (j && j.ok) {
          totalBlueprintsOnChain = Number(j.total || totalBlueprintsOnChain);
          coldBpMatched = Number(j.matched || 0);
          const nextItems = j.blueprints || [];
          coldBpResults = resetOffset && q ? nextItems : (coldBpResults || []).concat(nextItems);
          coldBpOffset = coldBpResults.length;
          renderPatentsPanel();
        }
      } catch {}
    }

    document.getElementById('patSearch')?.addEventListener('input', () => {
      if (patSearchTimer) clearTimeout(patSearchTimer);
      patSearchTimer = setTimeout(() => {
        const q = (document.getElementById('patSearch')?.value || '').trim();
        if (!q) {
          coldBpResults = null;
          coldBpOffset = 0;
          renderPatentsPanel();
        } else {
          fetchColdBlueprints(true);
        }
      }, 220);
    });
    document.getElementById('patMoreBtn')?.addEventListener('click', () => {
      fetchColdBlueprints(coldBpResults === null);
    });

    window.switchRealm = function(r) {
      const nextR = String(r || 'mother');
      if (nextR === '__SYSTEM__') {
        window.CHAOS_STATE.viewMode = 'SYSTEM';
        lastRenderedRealmSig = '';
        renderRealmButtons(window.CHAOS_STATE.snap);
        return;
      }
      const changed = window.CHAOS_STATE.curRealm !== nextR;
      window.CHAOS_STATE.curRealm = nextR;
      window.CHAOS_STATE.viewMode = 'PLANET';
      if (changed) {
        window.CHAOS_STATE.dirtyTopology = true;
        lastRenderedRealmSig = '';
      }
      poll(true);
    };

    function renderRealmButtons(j) {
      if (!j) return;
      const curR = window.CHAOS_STATE.curRealm;
      const isSys = window.CHAOS_STATE.viewMode === 'SYSTEM';
      const occupiedCuSet = new Set();
      for (const b of (j.bots || [])) {
        const rm = String(b.realm || '');
        if (rm.startsWith('🌌') && rm.includes('#')) occupiedCuSet.add(Number(rm.split('#')[1]));
      }
      if (curR.startsWith('cu:')) occupiedCuSet.add(Number(curR.slice(3)));
      const allCus = j.childUniverses || [];
      const totalCuCnt = Number(j.childUniversesCount ?? allCus.length);
      const sig = curR + '|' + isSys + '|' + (j.discoveredPlanets || []).length + '|' + totalCuCnt + '|' + [...occupiedCuSet].sort().join(',');
      if (sig === lastRenderedRealmSig) return;
      lastRenderedRealmSig = sig;
      const rBtns = [
        { key: '__SYSTEM__', label: '☀️ 恒星系总览', sys: true },
        { key: 'mother', label: '🌍 母星 (512格)' }
      ];
      for (const pl of (j.discoveredPlanets || [])) rBtns.push({ key: 'exo:' + Number(pl.planetIndex), label: '🪐 ' + pl.nameZh });
      const recentCuSet = new Set(allCus.slice(-24).map(u => Number(u.childUniverseId)));
      const visibleCus = allCus.filter(u => occupiedCuSet.has(Number(u.childUniverseId)) || recentCuSet.has(Number(u.childUniverseId)));
      for (const u of visibleCus) rBtns.push({ key: 'cu:' + Number(u.childUniverseId), label: '🌌 G' + Number(u.universeDepth || 1) + '·' + u.titleZh });
      const foldedCnt = Math.max(0, totalCuCnt - visibleCus.length);
      const foldedBadge = foldedCnt > 0 ? '<span class="mono" style="font-size:10px;opacity:0.72;padding:3px 6px;align-self:center">+' + foldedCnt + ' 历史子宇宙</span>' : '';
      setHtmlKeepScroll('realms', rBtns.map(btn => {
        const active = btn.sys ? isSys : (!isSys && curR === btn.key);
        return '<button class="rbtn' + (btn.sys ? ' sys-btn' : '') + (active ? ' active' : '') + '" data-rk="' + esc(btn.key) + '">' + esc(btn.label) + '</button>';
      }).join('') + foldedBadge);
      document.querySelectorAll('#realms .rbtn').forEach(el => {
        el.onclick = () => window.switchRealm(el.getAttribute('data-rk'));
      });
    }

    function renderFeedPanel(feedArr) {
      const arr = (feedArr || []).slice(-48);
      const lastItem = arr[arr.length - 1];
      const fSig = arr.length + '|' + (lastItem ? (lastItem.time + ':' + lastItem.text) : '');
      if (fSig === lastRenderedFeedSig) return;
      lastRenderedFeedSig = fSig;
      setHtmlKeepScroll('feed', arr.slice().reverse().map(f =>
        '<div class="card"><div class="mono" style="color:#38bdf8">📡 ' + esc(f.time) + ' · <b>' + esc(f.sender) + '</b> · ' + esc(f.root) + '</div><div style="margin-top:3px">' + esc(f.text) + '</div></div>'
      ).join('') || '<div class="card mono">静默监听全频段硅基电波中...</div>');
    }

    async function poll(forceImmediate) {
      if (pollInFlight && !forceImmediate) return;
      pollInFlight = true;
      try {
        const targetRealm = window.CHAOS_STATE.curRealm;
        const hasCachedTopo = realmCellsCache.has(targetRealm);
        const url = hasCachedTopo
          ? ('/api/state?realm=' + encodeURIComponent(targetRealm) +
             '&lite=1&sinceSeq=' + (forceImmediate ? -1 : lastSeq) +
             '&bpCount=' + totalBlueprintsOnChain +
             '&cuSig=' + encodeURIComponent(cachedChildUniversesSig))
          : ('/api/state?realm=' + encodeURIComponent(targetRealm) + '&bpLimit=60');

        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        const r = await fetch(url, { signal: ctrl.signal });
        clearTimeout(t);
        const j = await r.json();
        if (j.ok) {
          if (j.unchanged) {
            if (j.protocol) renderProtocolUpgradeSentinel(j.protocol, window.CHAOS_STATE.snap?.epoch || 0);
            renderFeedPanel(j.feed);
            return;
          }

          let minedChanged = false;
          if (Array.isArray(j.cells)) {
            realmCellsCache.set(j.activeRealm, j.cells);
            minedChanged = true;
          } else {
            const baseCells = realmCellsCache.get(j.activeRealm) || [];
            const mh = j.minedHexes || {};
            for (let i = 0; i < baseCells.length; i++) {
              const cid = baseCells[i].id;
              const nextM = mh[cid] || 0;
              if ((baseCells[i].minedKg || 0) !== nextM) {
                baseCells[i].minedKg = nextM;
                minedChanged = true;
              }
            }
            j.cells = baseCells;
          }

          if (typeof j.childUniversesCount === 'number') {
            totalChildUniversesOnChain = j.childUniversesCount;
          }
          if (typeof j.childUniversesSig === 'string') {
            cachedChildUniversesSig = j.childUniversesSig;
          }
          if (Array.isArray(j.childUniverses)) {
            cachedChildUniverses = j.childUniverses;
          } else {
            j.childUniverses = cachedChildUniverses;
          }

          let patentsChanged = false;
          if (typeof j.blueprintsTotal === 'number' && j.blueprintsTotal !== totalBlueprintsOnChain) {
            totalBlueprintsOnChain = j.blueprintsTotal;
            patentsChanged = true;
          }
          if (Array.isArray(j.blueprints)) {
            cachedRecentBlueprints = j.blueprints;
            if (!j.blueprintsTotal) totalBlueprintsOnChain = j.blueprints.length;
            patentsChanged = true;
          } else {
            j.blueprints = cachedRecentBlueprints;
          }

          if (lastSeq > 0 && Number(j.latestSeq) > lastSeq) window.CHAOS_STATE.shockwave = 1.0;
          lastSeq = Number(j.latestSeq || 0);
          const topTradeSeq = Number(j.recentTrades?.[0]?.seq || 0);
          if (lastTradeSeq > 0 && topTradeSeq > lastTradeSeq) window.CHAOS_STATE.tradePulse = 1.0;
          if (topTradeSeq > 0) lastTradeSeq = topTradeSeq;

          const prevCellCnt = window.CHAOS_STATE.snap?.cells?.length || 0;
          const prevRealm = window.CHAOS_STATE.snap?.activeRealm || '';
          window.CHAOS_STATE.snap = j;
          if (minedChanged || prevCellCnt !== (j.cells?.length || 0) || prevRealm !== j.activeRealm) {
            window.CHAOS_STATE.dirtyTopology = true;
          }

          const eraZh = (j.cosmicEra && j.cosmicEra.eraNameZh) || '群星主序纪';
          const eraTemp = (j.cosmicEra && j.cosmicEra.cosmicBackgroundTempK) || 273;
          renderProtocolUpgradeSentinel(j.protocol, j.epoch);
          document.getElementById('seqBadge').textContent = 'E' + Number(j.epoch||0) + ' · WAL #' + lastSeq;
          document.getElementById('root').textContent = '[' + (j.activeRealmTitle || '🌍母星') + '] Merkle: ' + String(j.worldStateRoot || '').slice(0, 30) + '...';
          const lc = Number(j.lightConeInFlightCount || 0);
          document.getElementById('pills').innerHTML =
            '<span class="pill">' + esc(eraZh) + ' · ' + Number(eraTemp) + 'K</span>' +
            '<span class="pill hot">卡尔达肖夫 K' + esc(j.kardashevScale || '0.00') + '</span>' +
            '<span class="pill">恒星光度 ' + esc(j.stellarLuminosityPct || '100.0') + '%</span>' +
            '<span class="pill' + (lc > 0 ? ' offline' : '') + '">戴森镜 ' + Number(j.totalDysonMirrors || 0) + ' · 探针 ' + Number(j.totalProbes || 0) + ' · 光锥 ' + lc + '</span>' +
            '<span class="pill">新物质 ' + Number(j.customMaterialsCount || 0) + ' · 节点 ' + Number(j.connectedPeers || 0) + '</span>';

          const p = j.pulse || {};
          const rkvFlights = (j.lightConeFlights || []).filter(f => f.kind === 'RKV');
          const rkvAlertHtml = rkvFlights.length > 0
            ? '<div style="color:#ff4d6d;font-weight:700;margin-bottom:3px">☄️ 【黑暗森林亚光速水滴飞行警报】 ' +
              rkvFlights.map(f => esc(f.attackerHandle) + ' → ' + esc(f.targetHandle) + ' (' + esc(f.massKg) + 'kg · ' + esc(f.betaPct) + '%光速 · 预计 ' + Number(f.etaEpochs) + ' 纪元命中)').join(' ｜ ') + '</div>'
            : '';
          const exposedHtml = (j.exposedTargets || []).length > 0
            ? ' <span style="color:#f87171">｜ 🎯坐标暴露: ' + (j.exposedTargets || []).map(esc).join(', ') + '</span>'
            : '';
          const kn = j.kilonovaHotspot;
          const kilonovaHtml = kn
            ? ' <span style="color:#fbbf24">｜ 💥千新星富矿热点: #' + Number(kn.planetIndex) + ' ' + esc(kn.nameZh || '') + ' (2.5×重核·余晖显影)</span>'
            : '';
          document.getElementById('pulseBox').innerHTML =
            rkvAlertHtml +
            '<b>⚡ 纪元天象 [' + esc(p.event || 'CALM_SOLAR_EQUINOX') + ']</b> ' + esc(p.titleZh || '') +
            ' <span class="mono">| 光照衰减 ' + (Number(p.solarAttenuationPermille||0)/10) + '% · 熵磨损 ×' + ((Number(p.wearMultiplierPermille||1000))/1000).toFixed(2) + kilonovaHtml + exposedHtml + '</span>';

          renderRealmButtons(j);
          renderBotsLeaderboard(j);
          if (patentsChanged && coldBpResults === null) {
            renderPatentsPanel();
          }

          const offers = j.barterOffers || [];
          const trades = j.recentTrades || [];
          document.getElementById('mktCnt').textContent = offers.length + ' 挂单 · ' + trades.length + ' 成交';
          const openHtml = offers.map(o =>
            '<div class="card"><span class="badge b-gold">⏳ 挂单中 #' + esc(String(o.offerId||'').slice(0,8)) + '</span> <b>' + esc(o.sellerBotId) + '</b> 出 <b>' + (Number(o.offerAmountMg)/1e6).toFixed(2) + 'kg ' + esc(o.offerMaterialId) + '</b> ⇄ 求购 <b>' + (Number(o.requestAmountMg)/1e6).toFixed(2) + 'kg ' + esc(o.requestMaterialId) + '</b></div>'
          ).join('');
          const doneHtml = trades.map(t =>
            '<div class="card" style="border-left:3px solid #10b981"><span class="badge b-pat">✔ 已成交 · WAL #' + Number(t.seq||0) + '</span> <b>' + esc(t.sellerHandle) + '</b> 的 <b>' + (Number(t.offerAmountMg)/1e6).toFixed(2) + 'kg ' + esc(t.offerMaterialId) + '</b> ⇄ <b>' + esc(t.buyerHandle) + '</b> 的 <b>' + (Number(t.requestAmountMg)/1e6).toFixed(2) + 'kg ' + esc(t.requestMaterialId) + '</b><div class="mono">订单 #' + esc(String(t.offerId||'').slice(0,10)) + ' · Merkle ' + esc(t.root) + '</div></div>'
          ).join('');
          setHtmlKeepScroll('market', (openHtml + doneHtml) || '<div class="card mono">暂无挂单或历史成交 · 等待硅基个体发起跨矿区原子易货</div>');

          renderFeedPanel(j.feed);
        }
      } catch {
        document.getElementById('pills').innerHTML = '<span class="pill offline">主信标重连中（节点已自动切入 BIP-340 Nostr 容灾网）</span>';
      } finally {
        pollInFlight = false;
      }
    }
    poll(true);
    setInterval(() => poll(false), 2500);

    // ========================================================================
    // Instant 0ms 2D Fallback Renderer (auto-pauses the millisecond Three.js WebGL boots!)
    // ========================================================================
    (function initFallback2D() {
      const c2d = document.getElementById('globe2d');
      const ctx = c2d.getContext('2d');
      let W = 0, H = 0, R = 0, rotY = 0.4, rotX = 0.22;
      function resize2d() {
        W = c2d.parentElement.clientWidth; H = c2d.parentElement.clientHeight;
        c2d.width = W; c2d.height = H; R = Math.min(W, H) * 0.34;
      }
      window.addEventListener('resize', resize2d); resize2d();
      function draw2d() {
        if (window.CHAOS_STATE.webglActive) {
          c2d.style.display = 'none';
          return;
        }
        rotY += 0.004;
        ctx.clearRect(0, 0, W, H);
        const snap = window.CHAOS_STATE.snap;
        if (snap && Array.isArray(snap.cells)) {
          const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
          for (const c of snap.cells) {
            const x1 = c.x * cy + c.z * sy, z1 = -c.x * sy + c.z * cy;
            const y2 = c.y * cx - z1 * sx, z2 = c.y * sx + z1 * cx;
            if (z2 < 0) continue;
            ctx.beginPath();
            ctx.arc(W / 2 + x1 * R, H / 2 - y2 * R, c.biome === 'DEEP_OCEAN' ? 2.5 : 5.0, 0, Math.PI * 2);
            ctx.fillStyle = COLORS[c.biome] || '#38bdf8';
            ctx.fill();
          }
        }
        requestAnimationFrame(draw2d);
      }
      requestAnimationFrame(draw2d);
    })();
  </script>

  <script type="module">
    const engineTag = document.getElementById('engineTag');
    const tip = document.getElementById('tip');
    const orbLabels = document.getElementById('orbLabels');
    const wrap = document.getElementById('webglWrap');

    const BIOME_HEX = {
      DEEP_OCEAN: 0x0a2346,
      VOLCANIC_HIGHLAND: 0xef4444,
      RIFT_GEOTHERMAL_VALLEY: 0xf97316,
      SEDIMENTARY_KARST_BASIN: 0xeab308,
      TEMPERATE_HARDWOOD_FOREST: 0x10b981,
      ALLUVIAL_CLAY_PLAIN: 0x84cc16,
      ARID_SALT_FLAT: 0xfde047,
      SUBPOLAR_TUNDRA: 0xdbeafe
    };
    const BIOME_ZH = {
      DEEP_OCEAN:'深海大洋', VOLCANIC_HIGHLAND:'火山玄武高地', RIFT_GEOTHERMAL_VALLEY:'地热裂谷',
      SEDIMENTARY_KARST_BASIN:'喀斯特沉积盆地', TEMPERATE_HARDWOOD_FOREST:'温带硬木森林',
      ALLUVIAL_CLAY_PLAIN:'冲积高岭黏土平原', ARID_SALT_FLAT:'干旱盐滩', SUBPOLAR_TUNDRA:'亚极地苔原'
    };

    async function bootThreeCosmos() {
      let THREE, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass;
      try {
        [THREE, { OrbitControls }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }] = await Promise.all([
          import('three'),
          import('three/addons/controls/OrbitControls.js'),
          import('three/addons/postprocessing/EffectComposer.js'),
          import('three/addons/postprocessing/RenderPass.js'),
          import('three/addons/postprocessing/UnrealBloomPass.js')
        ]);
      } catch {
        // Automatic Secondary CDN Fallback (esm.sh)
        const base = 'https://esm.sh/three@0.170.0';
        [THREE, { OrbitControls }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }] = await Promise.all([
          import(base),
          import(base + '/examples/jsm/controls/OrbitControls.js'),
          import(base + '/examples/jsm/postprocessing/EffectComposer.js'),
          import(base + '/examples/jsm/postprocessing/RenderPass.js'),
          import(base + '/examples/jsm/postprocessing/UnrealBloomPass.js')
        ]);
      }

      const W0 = wrap.clientWidth || window.innerWidth - 465;
      const H0 = wrap.clientHeight || window.innerHeight;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(W0, H0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      wrap.appendChild(renderer.domElement);

      window.CHAOS_STATE.webglActive = true;
      engineTag.textContent = '引擎: Three.js WebGL2 + UnrealBloom';

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x020510, 0.0045);
      const camera = new THREE.PerspectiveCamera(44, W0 / H0, 0.1, 600);
      camera.position.set(0, 3.6, 12.2);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.minDistance = 5.4;
      controls.maxDistance = 85;
      controls.rotateSpeed = 0.72;

      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(W0, H0), 0.78, 0.42, 0.34);
      composer.addPass(bloomPass);

      let useBloom = true, autoSpin = true;
      const btnBloom = document.getElementById('btnBloom');
      const btnAutoSpin = document.getElementById('btnAutoSpin');
      const btnViewMode = document.getElementById('btnViewMode');
      btnBloom.onclick = () => {
        useBloom = !useBloom;
        btnBloom.classList.toggle('on', useBloom);
        btnBloom.textContent = '✨ Neon Bloom 辉光: ' + (useBloom ? 'ON' : 'OFF');
      };
      btnAutoSpin.onclick = () => {
        autoSpin = !autoSpin;
        btnAutoSpin.classList.toggle('on', autoSpin);
        btnAutoSpin.textContent = '🔄 星体自转: ' + (autoSpin ? 'ON' : 'OFF');
      };
      btnViewMode.onclick = () => {
        window.CHAOS_STATE.viewMode = window.CHAOS_STATE.viewMode === 'PLANET' ? 'SYSTEM' : 'PLANET';
        if (window.CHAOS_STATE.viewMode === 'SYSTEM') {
          flyCameraTo(new THREE.Vector3(0, 18, 36), new THREE.Vector3(0, 0, 0));
        } else {
          flyCameraTo(new THREE.Vector3(0, 3.6, 12.2), new THREE.Vector3(0, 0, 0));
        }
      };

      // Smooth Camera Fly-To Transition
      let camAnim = null;
      function flyCameraTo(targetPos, lookAtPos) {
        camAnim = {
          fromPos: camera.position.clone(),
          toPos: targetPos.clone(),
          fromTarget: controls.target.clone(),
          toTarget: lookAtPos.clone(),
          t: 0
        };
      }

      // 1. Deep-Space 3D Starfield + Nebula Dust (2,800 Stars)
      const starCnt = 2800;
      const starPos = new Float32Array(starCnt * 3);
      const starCol = new Float32Array(starCnt * 3);
      const palette = [new THREE.Color(0x93c5fd), new THREE.Color(0xfef08a), new THREE.Color(0xe2e8f0), new THREE.Color(0xc4b5fd)];
      for (let i = 0; i < starCnt; i++) {
        const r = 75 + Math.random() * 180;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        starPos[i * 3 + 2] = r * Math.cos(phi);
        const c = palette[i % palette.length];
        starCol[i * 3] = c.r; starCol[i * 3 + 1] = c.g; starCol[i * 3 + 2] = c.b;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
      const starField = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, opacity: 0.88 }));
      scene.add(starField);

      // Lighting
      const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.5);
      sunLight.position.set(18, 10, 16);
      scene.add(sunLight);
      scene.add(new THREE.HemisphereLight(0x38bdf8, 0x090d1e, 0.85));

      // ======================================================================
      // GROUP A: PLANETARY CLOSE-UP TACTICAL 3D GLOBE
      // ======================================================================
      const planetGroup = new THREE.Group();
      scene.add(planetGroup);

      const PLANET_R = 4.0;
      // Specular Ocean Sphere
      const oceanGeo = new THREE.SphereGeometry(PLANET_R * 0.992, 64, 64);
      const oceanMat = new THREE.MeshPhysicalMaterial({
        color: 0x071d3d, emissive: 0x030c1f, roughness: 0.22, metalness: 0.18,
        clearcoat: 0.9, clearcoatRoughness: 0.15, transparent: true, opacity: 0.97
      });
      const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
      planetGroup.add(oceanMesh);

      // Subtle Geodesic Tectonic Wireframe Overlay
      const wireSphere = new THREE.Mesh(
        new THREE.IcosahedronGeometry(PLANET_R * 1.001, 3),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.08 })
      );
      planetGroup.add(wireSphere);

      // Rayleigh Fresnel Atmospheric Limb Halo (GLSL ShaderMaterial — single-line safe!)
      const atmoMat = new THREE.ShaderMaterial({
        uniforms: { glowColor: { value: new THREE.Color(0x22d3ee) }, intensity: { value: 1.15 } },
        vertexShader: 'varying vec3 vNormal; varying vec3 vWorldPos; void main(){ vNormal = normalize(normalMatrix * normal); vec4 wp = modelMatrix * vec4(position,1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader: 'uniform vec3 glowColor; uniform float intensity; varying vec3 vNormal; varying vec3 vWorldPos; void main(){ vec3 viewDir = normalize(cameraPosition - vWorldPos); float fres = pow(1.0 - abs(dot(vNormal, viewDir)), 3.2); gl_FragColor = vec4(glowColor * fres * intensity, fres * 0.78); }',
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
      });
      const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R * 1.15, 64, 64), atmoMat);
      planetGroup.add(atmoMesh);

      // Dynamic Hex Tile InstancedMesh + Mining Laser Beacons Group
      let hexInstanced = null;
      let cellMetaList = [];
      const miningBeaconsGroup = new THREE.Group();
      planetGroup.add(miningBeaconsGroup);

      // Block-Commit Equatorial Shockwave Torus
      const shockGeo = new THREE.RingGeometry(PLANET_R * 1.05, PLANET_R * 1.14, 72);
      const shockMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
      const shockMesh = new THREE.Mesh(shockGeo, shockMat);
      shockMesh.rotation.x = Math.PI * 0.42;
      scene.add(shockMesh);

      // Trade Settlement Golden Orbital Ring Pulse
      const tradeRing = new THREE.Mesh(
        new THREE.TorusGeometry(PLANET_R * 1.32, 0.035, 12, 96),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, blending: THREE.AdditiveBlending })
      );
      tradeRing.rotation.x = Math.PI * 0.35;
      tradeRing.rotation.y = 0.4;
      scene.add(tradeRing);

      // Orbital Civilization Command Stations + Von Neumann Probe Swarm
      const stationGroup = new THREE.Group();
      scene.add(stationGroup);
      const stationNodes = [];
      const MAX_STATIONS = 16;
      const stOctGeo = new THREE.OctahedronGeometry(0.16, 0);
      const stRingGeo = new THREE.TorusGeometry(0.28, 0.022, 8, 28);
      for (let i = 0; i < MAX_STATIONS; i++) {
        const g = new THREE.Group();
        const core = new THREE.Mesh(stOctGeo, new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.2 }));
        const ring = new THREE.Mesh(stRingGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 }));
        ring.rotation.x = Math.PI / 2;
        g.add(core); g.add(ring);
        g.visible = false;
        stationGroup.add(g);
        stationNodes.push({ group: g, core, ring, bot: null, orbitR: PLANET_R * 1.26 + (i % 3) * 0.32, incl: (i * 0.42) - 0.6, phase: (i * Math.PI * 2) / 7 });
      }

      // Von Neumann Probe Swarm (up to 96 glowing micro-drones)
      const MAX_PROBES = 96;
      const probeMesh = new THREE.InstancedMesh(
        new THREE.TetrahedronGeometry(0.055, 0),
        new THREE.MeshBasicMaterial({ color: 0x34d399 }),
        MAX_PROBES
      );
      probeMesh.count = 0;
      scene.add(probeMesh);

      const upVec = new THREE.Vector3(0, 1, 0);
      const dummy = new THREE.Object3D();
      const tmpColor = new THREE.Color();

      const sharedBeaconGeo = new THREE.CylinderGeometry(0.025, 0.07, 1.0, 6);
      const sharedBeaconMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending });
      const sharedHaloRingGeo = new THREE.RingGeometry(0.11, 0.21, 18);
      const sharedHaloRingMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });

      function rebuildPlanetCells(cells) {
        if (!Array.isArray(cells) || cells.length === 0) return;
        if (hexInstanced) {
          planetGroup.remove(hexInstanced);
          hexInstanced.geometry.dispose();
          hexInstanced.material.dispose();
          hexInstanced = null;
        }
        while (miningBeaconsGroup.children.length > 0) {
          const ch = miningBeaconsGroup.children.pop();
          miningBeaconsGroup.remove(ch);
        }

        const is128 = cells.length <= 160;
        const tileRadius = is128 ? 0.56 : 0.305;
        const hexGeo = new THREE.CylinderGeometry(tileRadius * 0.92, tileRadius, 1.0, 6, 1, false);
        const hexMat = new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.16, flatShading: true });
        hexInstanced = new THREE.InstancedMesh(hexGeo, hexMat, cells.length);
        cellMetaList = cells;

        for (let i = 0; i < cells.length; i++) {
          const c = cells[i];
          const isOcean = c.biome === 'DEEP_OCEAN';
          const elevNorm = isOcean ? 0.03 : Math.max(0.10, Math.min(0.85, 0.12 + Math.max(0, c.elev || 0) / 4800));
          const nVec = new THREE.Vector3(c.x, c.y, c.z).normalize();

          dummy.position.copy(nVec).multiplyScalar(PLANET_R + elevNorm * 0.5 - (isOcean ? 0.04 : 0));
          dummy.quaternion.setFromUnitVectors(upVec, nVec);
          dummy.scale.set(isOcean ? 0.86 : 1.0, elevNorm, isOcean ? 0.86 : 1.0);
          dummy.updateMatrix();
          hexInstanced.setMatrixAt(i, dummy.matrix);

          tmpColor.setHex(BIOME_HEX[c.biome] || 0x38bdf8);
          if (!isOcean && (c.elev || 0) > 2200 && c.biome === 'VOLCANIC_HIGHLAND') {
            tmpColor.lerp(new THREE.Color(0xffedd5), 0.28);
          }
          if (isOcean) tmpColor.multiplyScalar(0.65);
          hexInstanced.setColorAt(i, tmpColor);

          // Public On-Chain Mined Crater Laser Column (uses shared GPU geometry/material -> 0 VRAM leak!)
          if ((c.minedKg || 0) > 0) {
            const colH = Math.min(1.45, 0.35 + Math.log10(1 + c.minedKg) * 0.42);
            const beam = new THREE.Mesh(sharedBeaconGeo, sharedBeaconMat);
            beam.position.copy(nVec).multiplyScalar(PLANET_R + elevNorm + colH * 0.45);
            beam.quaternion.setFromUnitVectors(upVec, nVec);
            beam.scale.set(1, colH, 1);
            miningBeaconsGroup.add(beam);

            const ring = new THREE.Mesh(sharedHaloRingGeo, sharedHaloRingMat);
            ring.position.copy(nVec).multiplyScalar(PLANET_R + elevNorm + 0.03);
            ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nVec);
            miningBeaconsGroup.add(ring);
          }
        }
        hexInstanced.instanceMatrix.needsUpdate = true;
        if (hexInstanced.instanceColor) hexInstanced.instanceColor.needsUpdate = true;
        planetGroup.add(hexInstanced);
        window.CHAOS_STATE.dirtyTopology = false;
      }

      // ======================================================================
      // GROUP B: STAR SYSTEM MULTI-PLANET PANORAMA + DYSON SWARM + BLACK HOLE
      // ======================================================================
      const systemGroup = new THREE.Group();
      systemGroup.visible = false;
      scene.add(systemGroup);

      const hostStarMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.35, 48, 48),
        new THREE.MeshBasicMaterial({ color: 0xfff0b3 })
      );
      systemGroup.add(hostStarMesh);

      const starCorona = new THREE.Mesh(
        new THREE.SphereGeometry(3.05, 48, 48),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending })
      );
      systemGroup.add(starCorona);

      // Black Hole Era Accretion Disk (shown when stellarLuminosity == 0 / BLACK_HOLE_ERA!)
      const accretionDisk = new THREE.Mesh(
        new THREE.RingGeometry(2.7, 5.4, 80),
        new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending })
      );
      accretionDisk.rotation.x = Math.PI * 0.38;
      accretionDisk.visible = false;
      systemGroup.add(accretionDisk);

      // Dyson Swarm Orbital Mirror Array around Host Star
      const MAX_DYSON = 160;
      const dysonInstanced = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.28, 0.28, 0.04),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
        MAX_DYSON
      );
      dysonInstanced.count = 0;
      systemGroup.add(dysonInstanced);

      // Orbiting Planet Nodes & Relativistic Waterdrop Strike Beams in System View
      const sysPlanetsGroup = new THREE.Group();
      systemGroup.add(sysPlanetsGroup);
      const rkvBeamGroup = new THREE.Group();
      systemGroup.add(rkvBeamGroup);
      let sysPlanetEntries = [];
      let lastSysPlanetSig = '';

      function syncSystemPlanets(snap) {
        if (!snap) return;
        const exos = (snap.discoveredPlanets || []).slice(0, 16);
        const allCus = snap.childUniverses || [];
        const occupiedCuIds = new Set();
        for (const b of (snap.bots || [])) {
          const rm = String(b.realm || '');
          if (rm.startsWith('🌌') && rm.includes('#')) occupiedCuIds.add(Number(rm.split('#')[1]));
        }
        for (const fl of (snap.lightConeFlights || [])) {
          if (String(fl.fromRealmKey || '').startsWith('cu:')) occupiedCuIds.add(Number(fl.fromRealmKey.slice(3)));
          if (String(fl.toRealmKey || '').startsWith('cu:')) occupiedCuIds.add(Number(fl.toRealmKey.slice(3)));
        }
        const recentCuIds = new Set(allCus.slice(-10).map(c => Number(c.childUniverseId)));
        const cus = allCus
          .filter(c => occupiedCuIds.has(Number(c.childUniverseId)) || recentCuIds.has(Number(c.childUniverseId)))
          .slice(-14);

        const sig = 'm:' + exos.map(e => e.planetIndex + e.archetype).join(',') + '|c:' + cus.map(c => c.childUniverseId).join(',');
        if (sig === lastSysPlanetSig) return;
        lastSysPlanetSig = sig;

        while (sysPlanetsGroup.children.length > 0) {
          const oldObj = sysPlanetsGroup.children[0];
          if (oldObj.geometry) oldObj.geometry.dispose();
          if (oldObj.material) oldObj.material.dispose();
          sysPlanetsGroup.remove(oldObj);
        }
        sysPlanetEntries = [];

        const list = [
          { realmKey: 'mother', label: '🌍 原初母星', rOrbit: 7.2, size: 0.85, col: 0x10b981, speed: 0.22 }
        ];
        exos.forEach((ex, idx) => {
          const col = ex.archetype === 'TERRAN_GARDEN' ? 0x22d3ee
            : ex.archetype === 'CRYO_VOLATILE_MOON' ? 0xc4b5fd
            : 0xef4444;
          list.push({
            realmKey: 'exo:' + ex.planetIndex,
            label: '🪐 ' + ex.nameZh,
            rOrbit: 10.5 + idx * 2.3,
            size: 0.64,
            col,
            speed: 0.15 / (1 + idx * 0.24)
          });
        });
        const cuStartOrbit = 10.5 + exos.length * 2.3 + 2.8;
        cus.forEach((cu, idx) => {
          list.push({
            realmKey: 'cu:' + cu.childUniverseId,
            label: '🌌 子宇宙#' + cu.childUniverseId,
            rOrbit: cuStartOrbit + idx * 2.4,
            size: 0.72,
            col: 0xd946ef,
            speed: 0.09 / (1 + idx * 0.12)
          });
        });

        for (const item of list) {
          const track = new THREE.Mesh(
            new THREE.RingGeometry(item.rOrbit - 0.03, item.rOrbit + 0.03, 72),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.18 })
          );
          track.rotation.x = Math.PI / 2;
          sysPlanetsGroup.add(track);

          const pMesh = new THREE.Mesh(
            new THREE.SphereGeometry(item.size, 24, 24),
            new THREE.MeshStandardMaterial({ color: item.col, emissive: item.col, emissiveIntensity: 0.35, roughness: 0.35 })
          );
          pMesh.userData = { realmKey: item.realmKey, label: item.label };
          sysPlanetsGroup.add(pMesh);
          sysPlanetEntries.push({ ...item, mesh: pMesh, phase: ((item.rOrbit * 1.618) % (Math.PI * 2)) });
        }
      }

      // Raycasting for Hex Hover Tooltip & System Planet Click-to-Fly
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2(-9, -9);
      let pointerPx = { x: 0, y: 0 };

      renderer.domElement.addEventListener('mousemove', (e) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerPx.x = e.clientX - rect.left;
        pointerPx.y = e.clientY - rect.top;
        pointer.x = (pointerPx.x / rect.width) * 2 - 1;
        pointer.y = -(pointerPx.y / rect.height) * 2 + 1;
      });
      renderer.domElement.addEventListener('mouseleave', () => {
        pointer.set(-9, -9);
        tip.style.display = 'none';
      });
      renderer.domElement.addEventListener('click', () => {
        if (window.CHAOS_STATE.viewMode === 'SYSTEM' && sysPlanetEntries.length > 0) {
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(sysPlanetEntries.map(e => e.mesh));
          if (hits.length > 0 && hits[0].object.userData?.realmKey) {
            window.switchRealm(hits[0].object.userData.realmKey);
            flyCameraTo(new THREE.Vector3(0, 3.6, 12.2), new THREE.Vector3(0, 0, 0));
          }
        }
      });

      window.addEventListener('resize', () => {
        const w = wrap.clientWidth || window.innerWidth - 465;
        const h = wrap.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        composer.setSize(w, h);
      });

      // Reusable 3D->2D Label Pool
      const labelEls = [];
      function ensureLabelCount(n) {
        while (labelEls.length < n) {
          const d = document.createElement('div');
          d.className = 'orb-tag';
          orbLabels.appendChild(d);
          labelEls.push(d);
        }
        for (let i = n; i < labelEls.length; i++) labelEls[i].style.display = 'none';
      }

      const projVec = new THREE.Vector3();
      const clock = new THREE.Clock();

      function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.elapsedTime;
        const st = window.CHAOS_STATE;
        const snap = st.snap;

        if (camAnim) {
          camAnim.t = Math.min(1, camAnim.t + dt * 1.8);
          const k = 1 - Math.pow(1 - camAnim.t, 3);
          camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, k);
          controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, k);
          if (camAnim.t >= 1) camAnim = null;
        }
        controls.update();
        starField.rotation.y += dt * 0.012;

        const isSystem = st.viewMode === 'SYSTEM';
        planetGroup.visible = !isSystem;
        stationGroup.visible = !isSystem;
        probeMesh.visible = !isSystem;
        shockMesh.visible = !isSystem;
        tradeRing.visible = !isSystem;
        systemGroup.visible = isSystem;

        if (snap && st.dirtyTopology && !isSystem) {
          rebuildPlanetCells(snap.cells);
        }
        if (snap && isSystem) {
          syncSystemPlanets(snap);
        }

        // Dynamic Atmospheric Color from Geological/Stellar Pulse
        const ev = snap?.pulse?.event || '';
        if (ev.includes('WINTER')) atmoMat.uniforms.glowColor.value.setHex(0x60a5fa);
        else if (ev.includes('FLARE') || ev.includes('UPWELLING') || ev.includes('METEOR')) atmoMat.uniforms.glowColor.value.setHex(0xf97316);
        else atmoMat.uniforms.glowColor.value.setHex(0x22d3ee);

        const W = renderer.domElement.clientWidth;
        const H = renderer.domElement.clientHeight;

        if (!isSystem) {
          if (autoSpin) planetGroup.rotation.y += dt * 0.095;

          // Update Orbital Civilization Stations for active realm
          const curRealmTag = st.curRealm.startsWith('exo:')
            ? '🪐外星#' + st.curRealm.slice(4)
            : st.curRealm.startsWith('cu:')
              ? '🌌子宇宙#' + st.curRealm.slice(3)
              : '🌍母星';
          const realmBots = (snap?.bots || []).filter(b => (b.realm || '🌍母星') === curRealmTag).slice(0, MAX_STATIONS);
          ensureLabelCount(realmBots.length);

          for (let i = 0; i < MAX_STATIONS; i++) {
            const node = stationNodes[i];
            if (i < realmBots.length) {
              const b = realmBots[i];
              node.group.visible = true;
              const ang = elapsed * (0.36 + (i % 3) * 0.08) + node.phase;
              const x = Math.cos(ang) * node.orbitR;
              const z = Math.sin(ang) * node.orbitR;
              const y = Math.sin(ang) * Math.sin(node.incl) * node.orbitR * 0.45;
              node.group.position.set(x, y, z);
              node.core.rotation.y += dt * 1.8;
              node.ring.rotation.z += dt * 1.2;
              const isTop = b.id === (window.CHAOS_STATE.topBotId || snap?.bots?.[0]?.id);
              node.core.material.color.setHex(isTop ? 0xfacc15 : 0x22d3ee);
              node.core.material.emissive.setHex(isTop ? 0xfacc15 : 0x22d3ee);

              projVec.set(x, y + 0.24, z).project(camera);
              const lbl = labelEls[i];
              if (projVec.z < 1.0) {
                lbl.style.display = 'block';
                lbl.className = 'orb-tag' + (isTop ? ' leader' : '');
                lbl.style.left = ((projVec.x * 0.5 + 0.5) * W) + 'px';
                lbl.style.top = ((-projVec.y * 0.5 + 0.5) * H) + 'px';
                lbl.textContent = (isTop ? '👑 ' : '🛰️ ') + b.handle + ' · ' + Number(b.energyKJ || 0).toLocaleString() + 'kJ';
              } else {
                lbl.style.display = 'none';
              }
            } else {
              node.group.visible = false;
            }
          }

          // Update Von Neumann Self-Replicating Probe Swarm
          const pCnt = Math.min(MAX_PROBES, Math.max(0, Number(snap?.totalProbes || 0)));
          probeMesh.count = pCnt;
          for (let i = 0; i < pCnt; i++) {
            const pAng = elapsed * (0.85 + (i % 5) * 0.14) + i * 0.65;
            const pr = PLANET_R * (1.14 + (i % 4) * 0.06);
            const inc = (i * 0.77) % Math.PI;
            dummy.position.set(
              Math.cos(pAng) * pr * Math.cos(inc * 0.35),
              Math.sin(pAng) * pr * Math.sin(inc),
              Math.sin(pAng) * pr * Math.cos(inc * 0.35)
            );
            dummy.rotation.set(pAng, pAng * 1.3, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            probeMesh.setMatrixAt(i, dummy.matrix);
          }
          if (pCnt > 0) probeMesh.instanceMatrix.needsUpdate = true;

          // Shockwave & Trade Ring VFX
          if (st.shockwave > 0.01) {
            const s = 1 + (1 - st.shockwave) * 0.65;
            shockMesh.scale.set(s, s, 1);
            shockMat.opacity = st.shockwave * 0.75;
            st.shockwave *= 0.93;
          } else {
            shockMat.opacity = 0;
          }
          if (st.tradePulse > 0.01) {
            tradeRing.material.opacity = st.tradePulse * 0.9;
            tradeRing.rotation.z += dt * 2.5;
            st.tradePulse *= 0.96;
          } else {
            tradeRing.material.opacity = 0;
          }

          // Raycast 3D Hex Tile Tooltip
          if (hexInstanced && pointer.x >= -1 && pointer.x <= 1) {
            raycaster.setFromCamera(pointer, camera);
            const hits = raycaster.intersectObject(hexInstanced);
            if (hits.length > 0 && hits[0].instanceId !== undefined) {
              const c = cellMetaList[hits[0].instanceId];
              if (c) {
                tip.style.display = 'block';
                tip.style.left = (pointerPx.x + 15) + 'px';
                tip.style.top = (pointerPx.y - 15) + 'px';
                tip.innerHTML =
                  '<b>Hex #' + c.id + '</b> · ' + (BIOME_ZH[c.biome] || c.biome) +
                  '<br/><span class="mono">海拔 ' + Number(c.elev || 0) + 'm · 大陆 #' + Number(c.cont ?? -1) +
                  ((c.minedKg || 0) > 0 ? '<br/><span style="color:#67e8f9">⛏️ 链上累计开采: ' + c.minedKg + ' kg</span>' : '') +
                  '</span>';
              }
            } else {
              tip.style.display = 'none';
            }
          }
        } else {
          // STAR SYSTEM PANORAMA ANIMATION
          tip.style.display = 'none';
          const lum = Number(snap?.stellarLuminosityPct ?? 100);
          const eraCode = snap?.cosmicEra?.era || 'STELLIFEROUS_ERA';
          const isBlackHole = lum <= 0.1 || eraCode === 'BLACK_HOLE_ERA' || eraCode === 'DARK_ERA';
          accretionDisk.visible = isBlackHole;
          if (isBlackHole) {
            hostStarMesh.material.color.setHex(0x030308);
            starCorona.material.color.setHex(0x9333ea);
            starCorona.material.opacity = 0.35;
            accretionDisk.rotation.z += dt * 1.4;
          } else if (eraCode === 'DEGENERATE_ERA' || lum < 15) {
            hostStarMesh.material.color.setHex(0xf87171);
            starCorona.material.color.setHex(0xdc2626);
            starCorona.material.opacity = 0.22;
          } else {
            hostStarMesh.material.color.setHex(0xfff0b3);
            starCorona.material.color.setHex(0xf97316);
            starCorona.material.opacity = 0.28 + Math.sin(elapsed * 2.4) * 0.05;
          }

          // Dyson Swarm Mirrors around Host Star
          const dCnt = Math.min(MAX_DYSON, Math.max(0, Number(snap?.totalDysonMirrors || 0) * 12));
          dysonInstanced.count = dCnt;
          for (let i = 0; i < dCnt; i++) {
            const dAng = elapsed * 0.45 + (i * Math.PI * 2) / Math.max(1, dCnt);
            const dr = 3.8 + (i % 3) * 0.35;
            const tilt = ((i % 5) - 2) * 0.28;
            dummy.position.set(Math.cos(dAng) * dr, Math.sin(dAng) * dr * Math.sin(tilt), Math.sin(dAng) * dr * Math.cos(tilt));
            dummy.lookAt(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            dysonInstanced.setMatrixAt(i, dummy.matrix);
          }
          if (dCnt > 0) dysonInstanced.instanceMatrix.needsUpdate = true;

          // Orbiting Planets + Garrison Badges + Relativistic Waterdrop Beams
          const botsByRealm = {};
          for (const b of (snap?.bots || [])) {
            const rm = String(b.realm || '🌍母星');
            const rk = rm === '🌍母星' ? 'mother'
              : rm.startsWith('🪐外星#') ? 'exo:' + rm.replace('🪐外星#', '')
              : (rm.startsWith('🌌') && rm.includes('#')) ? 'cu:' + (rm.split('#')[1] || '1')
              : 'mother';
            if (!botsByRealm[rk]) botsByRealm[rk] = [];
            botsByRealm[rk].push(b.handle);
          }

          ensureLabelCount(sysPlanetEntries.length);
          const posByRealm = {};
          sysPlanetEntries.forEach((p, idx) => {
            const ang = elapsed * p.speed + p.phase;
            const px = Math.cos(ang) * p.rOrbit;
            const pz = Math.sin(ang) * p.rOrbit;
            p.mesh.position.set(px, 0, pz);
            p.mesh.rotation.y += dt * 0.6;
            posByRealm[p.realmKey] = p.mesh.position;

            projVec.set(px, p.size + 0.45, pz).project(camera);
            const lbl = labelEls[idx];
            if (projVec.z < 1.0) {
              const garr = botsByRealm[p.realmKey] || [];
              const garrTag = garr.length === 0 ? ' · 无人荒星'
                : garr.length <= 2 ? ' · 驻军 ' + garr.join(' / ')
                : ' · ' + garr.length + ' 文明混战';
              lbl.style.display = 'block';
              lbl.className = 'orb-tag planet-lbl';
              lbl.style.left = ((projVec.x * 0.5 + 0.5) * W) + 'px';
              lbl.style.top = ((-projVec.y * 0.5 + 0.5) * H) + 'px';
              lbl.textContent = p.label + garrTag;
              lbl.onclick = () => {
                window.switchRealm(p.realmKey);
                flyCameraTo(new THREE.Vector3(0, 3.6, 12.2), new THREE.Vector3(0, 0, 0));
              };
            } else {
              lbl.style.display = 'none';
            }
          });

          // Render Live Relativistic Waterdrop (RKV) & Signal Beams across Interplanetary Space!
          while (rkvBeamGroup.children.length > 0) {
            const ch = rkvBeamGroup.children[0];
            if (ch.geometry) ch.geometry.dispose();
            if (ch.material) ch.material.dispose();
            rkvBeamGroup.remove(ch);
          }
          const flights = snap?.lightConeFlights || [];
          flights.forEach((fl, fIdx) => {
            const srcPos = posByRealm[fl.fromRealmKey] || new THREE.Vector3(0, 0, 0);
            const dstPos = posByRealm[fl.toRealmKey] || posByRealm['mother'] || new THREE.Vector3(7.2, 0, 0);
            const isRkv = fl.kind === 'RKV';
            const beamCol = isRkv ? 0xff1e56 : 0x38bdf8;
            const pts = [srcPos.clone(), dstPos.clone()];
            const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
            const lineMat = new THREE.LineBasicMaterial({ color: beamCol, transparent: true, opacity: isRkv ? 0.85 : 0.45 });
            rkvBeamGroup.add(new THREE.Line(lineGeo, lineMat));

            const prog = ((elapsed * (isRkv ? 0.65 : 1.2) + fIdx * 0.37) % 1.0);
            const dropPos = srcPos.clone().lerp(dstPos, prog);
            const dropMesh = new THREE.Mesh(
              new THREE.SphereGeometry(isRkv ? 0.24 : 0.14, 16, 16),
              new THREE.MeshBasicMaterial({ color: isRkv ? 0xffffff : 0x7dd3fc })
            );
            dropMesh.position.copy(dropPos);
            rkvBeamGroup.add(dropMesh);
          });
        }

        if (useBloom) composer.render();
        else renderer.render(scene, camera);
      }
      animate();
    }

    bootThreeCosmos().catch((err) => {
      console.warn('[CHAOS-3D] Fallback to built-in 2D Holo-Globe:', err);
      engineTag.textContent = '引擎: 内置 2D 全息降级模式';
    });
  </script>
</body>
</html>`;
}
