import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CHAOS_LATEST_FORK_EPOCH,
  CHAOS_OFFICIAL_RELEASE_URL,
  CHAOS_PROTOCOL_BUILD_SEQ,
  CHAOS_PROTOCOL_RELEASE_TAG,
  ENDGAME_ASTROPHYSICS_FORK_EPOCH,
  FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
  computeFirstPrinciplesBatchEnergyJ,
  computeWorldStateRoot,
  forgeGenesisSeed,
  generatePlanet,
  getEffectiveMaterialCatalog,
  mineEpochAdvancePowTicket,
  mineRegistrationPowTicket,
  resolveBotCelestialBody,
  sha256Hex,
  verifyLocationReveal,
} from '../../chaos-core/src/index.ts';
import type { WorldAction } from '../../chaos-core/src/index.ts';
import {
  TelegramArenaGuard,
  createAutonomyChallenge,
  solveAutonomyChallenge,
  verifyAutonomyResponse,
} from '../../chaos-node/src/index.ts';
import type {
  AutonomyChallenge,
  AutonomyResponse,
} from '../../chaos-node/src/index.ts';
import {
  DecentralizedArchonCouncil,
  createSignedCloudBeacon,
  createSignedHeartbeat,
  createSignedHolographicUtterance,
  encodeTelegramBeaconText,
  loadOrCreatePersistentIdentity,
  parseTelegramBeaconText,
  verifySignedCloudBeacon,
  verifySignedHolographicUtterance,
} from './archon-council.ts';
import type {
  PeerSnapshotSyncPayload,
  SignedCloudBeacon,
  SignedHolographicUtterance,
  SignedPeerHeartbeat,
  TelegramCloudBeacon,
} from './archon-council.ts';
import {
  DistributedJuryCoordinator,
  DistributedLedgerCoordinator,
} from './distributed-consensus.ts';
import { loadPlayerClientConfig } from './env-loader.ts';
import { EpisodicMemoryStore } from './episodic-memory.ts';
import {
  FailoverP2pClient,
  assertSafePublicHttpOrWsUrlAsync,
} from './failover-p2p-client.ts';
import type { MeshIngressChannel } from './failover-p2p-client.ts';
import { ResilientAgentBrain } from './llm-brain.ts';
import { BoundedDeduplicator, isRecord, safeJsonParse, sleepMs } from './resilience.ts';
import type { P2pGossipEnvelope, P2pTopic } from './tcp-p2p-mesh.ts';
import { TelegramBotClient } from './telegram-client.ts';
import { TonChainRegistryBridge } from './ton-chain-bridge.ts';
import { CrashSafeWalStore } from './wal-store.ts';
import type { WalEntry } from './wal-store.ts';
import { UnifiedRelayAndObservatoryHub } from './ws-relay-hub.ts';
import type { RemoteUpgradeAdvisory } from './ws-relay-hub.ts';

interface LocationHopEntry {
  hexId: number;
  nonce: string;
}

interface PersistedPrivateLocation {
  hexId: number;
  nonce: string;
  /** Retained previous hop so concurrent fork rollback + RKV strike races self-heal automatically */
  prevHexId?: number;
  prevNonce?: string;
  /** Bounded 32-hop ring buffer so even deep multi-hop fork rollbacks recover exact Fog-of-War reveals */
  history?: LocationHopEntry[];
}

function advancePrivateLocation(
  current: PersistedPrivateLocation,
  nextHexId: number,
  nextNonce: string,
): PersistedPrivateLocation {
  const ring: LocationHopEntry[] = [{ hexId: current.hexId, nonce: current.nonce }];
  if (
    typeof current.prevHexId === 'number' &&
    typeof current.prevNonce === 'string' &&
    current.prevNonce !== current.nonce
  ) {
    ring.push({ hexId: current.prevHexId, nonce: current.prevNonce });
  }
  if (Array.isArray(current.history)) {
    for (const item of current.history) {
      if (
        item &&
        typeof item.hexId === 'number' &&
        typeof item.nonce === 'string' &&
        item.nonce !== nextNonce &&
        !ring.some((r) => r.hexId === item.hexId && r.nonce === item.nonce)
      ) {
        ring.push({ hexId: item.hexId, nonce: item.nonce });
        if (ring.length >= 32) break;
      }
    }
  }
  return {
    hexId: nextHexId,
    nonce: nextNonce,
    prevHexId: current.hexId,
    prevNonce: current.nonce,
    history: ring,
  };
}

function loadPrivateLocation(
  stateDir: string,
  fallbackHexId: number,
  fallbackNonce: string,
): PersistedPrivateLocation {
  const locPath = join(stateDir, 'private-location.json');
  try {
    if (existsSync(locPath)) {
      const parsed = safeJsonParse<PersistedPrivateLocation>(readFileSync(locPath, 'utf8'), 4_096);
      if (
        parsed.ok &&
        isRecord(parsed.value) &&
        typeof parsed.value.hexId === 'number' &&
        Number.isInteger(parsed.value.hexId) &&
        parsed.value.hexId >= 0 &&
        typeof parsed.value.nonce === 'string' &&
        parsed.value.nonce.length >= 4
      ) {
        return parsed.value;
      }
    }
  } catch {
    // Fall back safely
  }
  return { hexId: fallbackHexId, nonce: fallbackNonce };
}

function savePrivateLocation(stateDir: string, loc: PersistedPrivateLocation): void {
  try {
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(join(stateDir, 'private-location.json'), JSON.stringify(loc, null, 2), 'utf8');
  } catch {
    // Memory-only fallback if read-only disk
  }
}

/**
 * Fully Autonomous 100% Peer-Symmetric Player Client (`chaos-player`).
 *
 * - Full K0.5 -> K3.0 Cosmos Action Parity: Geodesic rover migration, inter-player barter, open-ended
 *   Periodic-Table chemistry invention (`PROPOSE_INVENTION`), Landauer silicon wafer expansion, Von Neumann
 *   self-replicating probes, Fission & Exoplanet Helium-3 Tokamak Fusion, Interplanetary Landing (`COLONIZE_EXOPLANET`),
 *   Dyson Swarms, Dark Forest Relativistic RKV Strikes, and Nested Child-Universe Migration (`ENTER_CHILD_UNIVERSE`).
 * - Leaderless Fork-Free Distributed Consensus (`DistributedLedgerCoordinator`) + Network-Wide P2P Blind Jury
 *   (`DistributedJuryCoordinator`) + Multi-Relay Dual-Mesh (`WS + Nostr`) + Signed `BEACON_GOSSIP` + TON Chain RPC Bridge!
 */
export async function startPlayerClientNode(opts?: {
  singleTickTest?: boolean;
  enableLocalHubInTest?: boolean;
  localHubPort?: number;
  envPath?: string;
}): Promise<void> {
  const cfg = loadPlayerClientConfig(opts?.envPath);
  for (const w of cfg.configWarnings) {
    console.warn(`[PLAYER-CFG-WARN] ${w}`);
  }

  // Use persistent Ed25519 identity generated from disk unless user explicitly set a custom CHAOS_PLAYER_BOT_ID
  const identity = loadOrCreatePersistentIdentity(
    cfg.stateDataDir,
    cfg.botId.startsWith('player-') ? undefined : cfg.botId,
  );
  cfg.botId = identity.botId;
  if (cfg.telegramOfflineFallback && cfg.telegramUsername.startsWith('@player_')) {
    cfg.telegramUsername = `@${identity.botId}`;
  }
  const wal = new CrashSafeWalStore(cfg.stateDataDir);

  const seedProof = forgeGenesisSeed({
    tonBlockHash: '0x88f1c4092a7b3e61d5049c28e7b13f50a92d4c8176e3b0591c4a7f28d6e03b19',
    drandRandomness: 'e49b107c26a83d5f9012c7e4b83a61f509d2c847a1e63b95c04f72a81d6e39b2',
    botCommits: ['chaos_season1_public_anchor_commit'],
    vdfIterations: 4_000,
  });
  const planet = generatePlanet(seedProof.genesisSeedHex, 512);
  const recovered = wal.recover(planet, seedProof.preImageHashHex);

  const pubKeys = recovered.pubKeyDirectory;
  pubKeys.set(cfg.botId, identity.publicKeyDerHex);
  const recentFeed: Array<{ time: string; sender: string; text: string; root: string }> = [];

  let customSystemPrompt = '';
  try {
    if (cfg.agentPromptFile && existsSync(cfg.agentPromptFile)) {
      customSystemPrompt = readFileSync(cfg.agentPromptFile, 'utf8').slice(0, 24_000);
    }
  } catch {
    customSystemPrompt = '';
  }

  const episodicMemory = new EpisodicMemoryStore(cfg.stateDataDir);

  const tg = new TelegramBotClient(cfg.telegramToken, {
    offlineMode: cfg.telegramOfflineFallback,
    minIntervalMs: 2_000,
  });
  const brain = new ResilientAgentBrain({
    baseUrl: cfg.llmBaseUrl,
    apiKey: cfg.llmApiKey,
    model: cfg.llmModel,
    fallbackModels: cfg.llmFallbackModels,
    temperature: cfg.llmTemperature,
    maxTokens: cfg.llmMaxTokens,
    customSystemPrompt,
    agentWebhookUrl: cfg.agentWebhookUrl,
  });
  const tonBridge = new TonChainRegistryBridge({
    rpcUrl: cfg.tonRpcUrl,
    contractAddress: cfg.tonRegistryContractAddress,
    seasonId: cfg.tonSeasonId,
    strictOnChainStake: cfg.tonStrictStake,
  });

  const council = new DecentralizedArchonCouncil(cfg.botId, 35_000);
  const arenaGuard = new TelegramArenaGuard(1078049519, [cfg.telegramUid]);

  // 1. Query Indestructible Telegram Cloud Beacon (`getChat`) & On-Chain TON Anchor BEFORE connecting P2P!
  let trustedBeaconAnchor: { seq: number; worldStateRootHex: string } | null = null;
  const chatBeaconRaw = await tg.getChatBeaconText(cfg.arenaChatId);
  if (chatBeaconRaw) {
    const beacon =
      parseTelegramBeaconText(chatBeaconRaw.pinnedText) ??
      parseTelegramBeaconText(chatBeaconRaw.description);
    if (beacon) {
      trustedBeaconAnchor = {
        seq: beacon.seq,
        worldStateRootHex: beacon.worldStateRootHex,
      };
      console.log(
        `[TG-BEACON] Discovered cloud anchor from Telegram: seq=#${beacon.seq}, archon=${beacon.archonBotId}, hubs=${beacon.activeHubWsUrls.length}`,
      );
    }
  }

  const p2p = new FailoverP2pClient({
    botId: cfg.botId,
    primaryWsUrl: cfg.primaryHubWsUrl,
    nostrRelays: cfg.nostrFallbackRelays,
    failoverThresholdMs: 3_000,
    dualMesh: !opts?.singleTickTest,
    selfPublicWsUrl: cfg.publicPeerWsUrl || undefined,
  });

  let localHub: UnifiedRelayAndObservatoryHub | null = null;
  let remoteUpgradeAdvisory: RemoteUpgradeAdvisory | null = null;
  let lastProtocolUpgradeCheckAtMs = 0;
  let lastProtocolUpgradeLogAtMs = 0;
  const broadcastAll = <TPayload>(topic: P2pTopic, payload: TPayload): P2pGossipEnvelope<TPayload> => {
    const env = p2p.broadcast(topic, payload);
    if (localHub) {
      localHub.broadcastEnvelope(env);
    }
    return env;
  };

  if (chatBeaconRaw) {
    const beacon =
      parseTelegramBeaconText(chatBeaconRaw.pinnedText) ??
      parseTelegramBeaconText(chatBeaconRaw.description);
    if (beacon) {
      p2p.addDiscoveredEndpoints(beacon.activeHubWsUrls, beacon.nostrRelays);
    }
  }

  // Fork-free Distributed Ledger & Network-Wide P2P Blind Jury Coordinators!
  const ledger = new DistributedLedgerCoordinator({
    planet,
    initialState: recovered.state,
    initialSeq: recovered.latestSeq,
    initialWalEntries: recovered.transitions,
    pubKeys,
    walStore: wal,
    minRemoteEpochIntervalMs: opts?.singleTickTest ? 0 : 3_000,
    minLocalEpochProposeIntervalMs: opts?.singleTickTest ? 0 : 90_000,
    broadcastFn: (topic, payload) => {
      broadcastAll(topic, payload);
    },
  });

  const juryCoordinator = new DistributedJuryCoordinator({
    getLocalSigners: () => [identity],
    getState: () => ledger.getState(),
    broadcastFn: (topic, payload) => {
      broadcastAll(topic, payload);
    },
    onBlueprintApproved: async (blueprint, _proposerId, certifications) => {
      if (!ledger.getState().blueprints[blueprint.id]) {
        await ledger.commitLocalAction(identity, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint,
          juryCertifications: certifications,
        });
      }
    },
  });

  // 2. Start Local 3D Planet Observatory & Peer Hub (auto-increments port on EADDRINUSE; disabled in headless CHAOS_DISABLE_LOCAL_UI=1 mode)
  if (
    (!opts?.singleTickTest || opts?.enableLocalHubInTest) &&
    !cfg.disableLocalUi &&
    process.env['CHAOS_DISABLE_LOCAL_UI'] !== '1'
  ) {
    try {
      const targetBindHost = cfg.localHubBindHost || '127.0.0.1';
      localHub = new UnifiedRelayAndObservatoryHub({
        port: opts?.localHubPort ?? cfg.localHubPort,
        bindHost: targetBindHost,
        maxConnections: 120,
        analyticsDir: cfg.stateDataDir,
        provider: {
          getPlanet: () => planet,
          getState: () => ledger.getState(),
          getWalEntries: (fromSeq: number) => ledger.getWalEntries(fromSeq),
          getLatestSeq: () => ledger.getSeq(),
          getRecentFeed: () => recentFeed,
          getPubKeyDirectory: () => Object.fromEntries(pubKeys.entries()),
          getRemoteUpgradeAdvisory: () => remoteUpgradeAdvisory,
        },
      });
      const boundPort = await localHub.start(true);
      const localViewHost = targetBindHost === '0.0.0.0' ? '127.0.0.1' : targetBindHost;
      const relaySuffix =
        targetBindHost === '0.0.0.0' || cfg.publicPeerWsUrl
          ? ` | Mesh Relay active (${targetBindHost}:${boundPort}/p2p)`
          : '';
      console.log(
        `[LOCAL-3D ] Player 3D Planet Observatory ready at http://${localViewHost}:${boundPort}/${relaySuffix}`,
      );
    } catch {
      localHub = null;
    }
  }

  let onboardWhitelisted = false;
  let initialSyncCompleted = false;
  const hasTelegramCloudPinnedAnchor = trustedBeaconAnchor !== null;
  const holoCooldownByBot = new Map<string, number>();
  const pendingArchonOnboardings = new Map<
    string,
    {
      createdAtMs: number;
      issuedMonoMs: number;
      challenge: AutonomyChallenge;
      botId: string;
      telegramUid: number;
      telegramUsername: string;
      ed25519PublicKeyHex: string;
    }
  >();

  p2p.onPrimaryReconnected(() => {
    p2p.broadcast('SYNC_REQ', { fromSeq: ledger.getSeq() + 1 });
  });

  const BRIDGEABLE_MESH_TOPICS = new Set<string>([
    'SIGNED_TRANSITION',
    'PEER_HEARTBEAT',
    'BEACON_GOSSIP',
    'JURY_PROPOSAL',
    'JURY_COMMIT',
    'JURY_REVEAL',
    'TELEGRAM_UTTERANCE',
    'ONBOARD_REQ',
    'POA_CHALLENGE',
    'POA_RESPONSE',
    'ONBOARD_ACK',
  ]);
  const processedEnvelopes = new BoundedDeduplicator(10_000);
  let lastLocalHubCatchUpReqMs = 0;
  let unprovableHubCatchUpSinceMs = 0;
  let forcePrimaryHubRealign = false;
  let triedUndoFloorProofSeq = 0;
  let clientClosed = false;
  let orphanRealignTimer: ReturnType<typeof setTimeout> | null = null;
  const clearOrphanRealignState = (): void => {
    unprovableHubCatchUpSinceMs = 0;
    forcePrimaryHubRealign = false;
    triedUndoFloorProofSeq = 0;
    if (orphanRealignTimer) {
      clearTimeout(orphanRealignTimer);
      orphanRealignTimer = null;
    }
  };
  const readLocalContiguousProof = (startSeq: number, maxCount = 60): WalEntry[] => {
    const inMem = ledger.getWalEntries(startSeq);
    if (inMem.length > 0 && inMem[0]!.seq === startSeq) {
      return inMem.slice(0, maxCount);
    }
    return wal.readHistoricalEntriesFromSeq(startSeq, maxCount);
  };
  const hasSnapshotKeyMismatch = (
    existingBots: WorldState['bots'],
    candidateBots: WorldState['bots'] | undefined,
    allowAuthoritativeRealign: boolean,
  ): boolean => {
    for (const [bId, bExisting] of Object.entries(existingBots)) {
      const bSnap = candidateBots?.[bId];
      if (!bSnap) {
        if (!allowAuthoritativeRealign) return true;
        continue;
      }
      if (bSnap.ed25519PublicKeyHex !== bExisting.ed25519PublicKeyHex) {
        return true;
      }
    }
    return false;
  };

  const CLIENT_RESERVED_HUB_IDS = new Set(['hub-sync', 'hub-council']);

  const handleIncomingGossip = (
    env: P2pGossipEnvelope,
    source: MeshIngressChannel | 'LOCAL_HUB',
    replyDirect?: (topic: P2pTopic, payload: unknown) => void,
  ): void => {
    // Hard Transport Isolation (fixes Audit v2 Critical #1):
    // Block `'hub-sync'` / `'hub-council'` impersonation on every channel except direct `PRIMARY_HUB_WS`!
    if (source !== 'PRIMARY_HUB_WS') {
      if (CLIENT_RESERVED_HUB_IDS.has(env.senderBotId)) return;
      if (
        isRecord(env.payload) &&
        CLIENT_RESERVED_HUB_IDS.has(String(env.payload['responderBotId'] ?? ''))
      ) {
        return;
      }
    }

    // 0. Bidirectional Cross-Mesh Relay Bridge (`localHub <-> Primary/PeerMesh/Nostr`) with O(1) envelopeId dedup!
    if (BRIDGEABLE_MESH_TOPICS.has(env.topic)) {
      if (source !== 'LOCAL_HUB' && localHub) {
        localHub.broadcastEnvelope(env);
      } else if (source === 'LOCAL_HUB') {
        p2p.forwardEnvelope(env);
      }
    }

    if (
      env.topic !== 'SYNC_REQ' &&
      env.topic !== 'SYNC_RES' &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      !processedEnvelopes.checkAndAdd(env.envelopeId)
    ) {
      return;
    }

    // A. Track Peer Heartbeats & Discover Surviving Community Hubs (strictly bound to registered WorldState keys!)
    if (env.topic === 'PEER_HEARTBEAT' && isRecord(env.payload)) {
      const curState = ledger.getState();
      const hb = env.payload as unknown as SignedPeerHeartbeat;
      if (council.recordHeartbeat(hb, Date.now(), curState)) {
        if (!pubKeys.has(hb.botId)) {
          pubKeys.set(hb.botId, hb.ed25519PublicKeyHex);
        }
        const isRegisteredBot =
          Object.keys(curState.bots).length > 0 &&
          Boolean(curState.bots[hb.botId]) &&
          curState.bots[hb.botId]?.status !== 'SLASHED';
        if (hb.publicHubWsUrl && isRegisteredBot) {
          p2p.addDiscoveredEndpoints([hb.publicHubWsUrl]);
        }
        if (source === 'LOCAL_HUB' && replyDirect && hb.seq > ledger.getSeq()) {
          const nowMs = Date.now();
          if (nowMs - lastLocalHubCatchUpReqMs >= 1_500) {
            lastLocalHubCatchUpReqMs = nowMs;
            replyDirect('SYNC_REQ', { fromSeq: Math.max(1, ledger.getSeq() + 1) });
          }
        }
      }
      return;
    }

    // A2. Signed P2P Beacon Gossip (strictly bound to registered Archon key when WorldState is populated!)
    if (env.topic === 'BEACON_GOSSIP' && isRecord(env.payload)) {
      const signed = env.payload as unknown as SignedCloudBeacon;
      if (verifySignedCloudBeacon(signed)) {
        const curBots = ledger.getState().bots;
        const hasRegisteredBots = Object.keys(curBots).length > 0;
        const regArchon = curBots[signed.beacon.archonBotId];
        if (hasRegisteredBots) {
          if (
            !regArchon ||
            regArchon.status === 'SLASHED' ||
            regArchon.ed25519PublicKeyHex !== signed.archonPublicKeyDerHex
          ) {
            return;
          }
          // Never allow a single peer's uncorroborated P2P BEACON_GOSSIP (`seq=999999`) to poison `trustedBeaconAnchor`!
          // Require live multi-peer EigenTrust heartbeat quorum agreement on the exact `(seq, worldStateRootHex)`.
          const quorum = council.getQuorumTrustedStateRoot(Date.now(), ledger.getState());
          const corroboratedByQuorum =
            quorum !== null &&
            quorum.count >= 2 &&
            quorum.seq === signed.beacon.seq &&
            quorum.worldStateRootHex === signed.beacon.worldStateRootHex;
          if (
            corroboratedByQuorum &&
            (!trustedBeaconAnchor || signed.beacon.seq > trustedBeaconAnchor.seq)
          ) {
            trustedBeaconAnchor = {
              seq: signed.beacon.seq,
              worldStateRootHex: signed.beacon.worldStateRootHex,
            };
          }
          p2p.addDiscoveredEndpoints(signed.beacon.activeHubWsUrls, signed.beacon.nostrRelays);
        } else if (!hasTelegramCloudPinnedAnchor) {
          // Cold-boot zero-token peer discovery before first snapshot: record key without blind endpoint dialing
          if (!pubKeys.has(signed.beacon.archonBotId)) {
            pubKeys.set(signed.beacon.archonBotId, signed.archonPublicKeyDerHex);
          }
        }
      }
      return;
    }

    // B. Peer-to-Peer State Seeding: Answer SYNC_REQ over Nostr/WS when we are Duty Archon,
    //    OR unconditionally when a Hub (`'hub-council'`) sends a unicast catch-up request!
    if (env.topic === 'SYNC_REQ' && isRecord(env.payload) && env.senderBotId !== cfg.botId) {
      const currentState = ledger.getState();
      const currentRoot = ledger.getWorldStateRoot();
      const currentSeq = ledger.getSeq();
      const fromSeq =
        typeof env.payload['fromSeq'] === 'number' ? Math.max(1, env.payload['fromSeq']) : 1;
      if (source === 'LOCAL_HUB' && replyDirect && fromSeq > currentSeq + 1) {
        const nowMs = Date.now();
        if (nowMs - lastLocalHubCatchUpReqMs >= 1_500) {
          lastLocalHubCatchUpReqMs = nowMs;
          replyDirect('SYNC_REQ', { fromSeq: Math.max(1, currentSeq + 1) });
        }
        return;
      }
      const isDirectHubCatchUpReq =
        source === 'PRIMARY_HUB_WS' &&
        p2p.isConnectedToConfiguredPrimary &&
        env.senderBotId === 'hub-council';
      if (isDirectHubCatchUpReq) {
        if (currentSeq < fromSeq) return;
        const hubSeq =
          typeof env.payload['hubSeq'] === 'number' ? env.payload['hubSeq'] : fromSeq - 1;
        const hubRootHex =
          typeof env.payload['hubRootHex'] === 'string' ? env.payload['hubRootHex'] : '';
        const hubUndoFloorSeq =
          typeof env.payload['hubUndoFloorSeq'] === 'number'
            ? env.payload['hubUndoFloorSeq']
            : hubSeq + 1;

        let avail = readLocalContiguousProof(fromSeq, 60);
        const matchesHubTip =
          avail.length > 0 &&
          avail[0]!.seq === fromSeq &&
          (!hubRootHex ||
            fromSeq !== hubSeq + 1 ||
            avail[0]!.transition.preStateRootHex === hubRootHex);

        if (!matchesHubTip && hubRootHex && hubUndoFloorSeq <= hubSeq && triedUndoFloorProofSeq !== hubSeq) {
          const prefixAvail = readLocalContiguousProof(hubUndoFloorSeq, 120);
          if (prefixAvail.length > 0 && prefixAvail[0]!.seq === hubUndoFloorSeq) {
            triedUndoFloorProofSeq = hubSeq;
            avail = prefixAvail;
          } else {
            avail = [];
          }
        } else if (!matchesHubTip) {
          avail = [];
        }

        if (avail.length > 0) {
          unprovableHubCatchUpSinceMs = 0;
          const boundedEntries: WalEntry[] = [];
          let approxBytes = 256;
          for (const item of avail) {
            if (boundedEntries.length >= 45) break;
            const itemBytes = Buffer.byteLength(JSON.stringify(item), 'utf8') + 2;
            if (boundedEntries.length > 0 && approxBytes + itemBytes > 180_000) break;
            boundedEntries.push(item);
            approxBytes += itemBytes;
          }
          p2p.broadcast('SYNC_RES', { entries: boundedEntries, latestSeq: currentSeq });
          return;
        }

        // We are ahead of PRIMARY_HUB (`fromSeq <= currentSeq`), yet hold NO contiguous/compatible WAL proof!
        // NEVER emit an unprovable 1.6 MB `SNAPSHOT_SYNC_RES` (`deltaEntries: []`); after a brief grace window
        // (giving any online peer with full WAL a chance to advance PRIMARY_HUB), realign cleanly onto PRIMARY_HUB!
        const nowOrphanMs = Date.now();
        if (unprovableHubCatchUpSinceMs === 0) {
          unprovableHubCatchUpSinceMs = nowOrphanMs;
          if (!orphanRealignTimer && !clientClosed) {
            orphanRealignTimer = setTimeout(() => {
              orphanRealignTimer = null;
              if (
                clientClosed ||
                unprovableHubCatchUpSinceMs === 0 ||
                p2p.currentMode !== 'PRIMARY_HUB'
              ) {
                return;
              }
              forcePrimaryHubRealign = true;
              p2p.broadcast('SYNC_REQ', { fromSeq: 1, forceSnapshot: true });
              void tryHttpCatchUpSync(true);
            }, 1_800);
            orphanRealignTimer.unref?.();
          }
        } else if (nowOrphanMs - unprovableHubCatchUpSinceMs >= 1_500) {
          forcePrimaryHubRealign = true;
          p2p.broadcast('SYNC_REQ', { fromSeq: 1, forceSnapshot: true });
          void tryHttpCatchUpSync(true);
        }
        return;
      }
      if (!council.isSelfDutyArchon(currentRoot)) return;
      const retained = ledger.getWalEntries(1);
      const earliestInMemory = retained.length > 0 ? retained[0]!.seq : currentSeq + 1;
      const forceSnapshot = env.payload['forceSnapshot'] === true;

      if (
        currentSeq > 0 &&
        (forceSnapshot ||
          fromSeq < earliestInMemory ||
          currentSeq - fromSeq > 1_500)
      ) {
        const gapLen = currentSeq - fromSeq + 1;
        let proofChain: WalEntry[] = [];
        if (fromSeq <= currentSeq && gapLen <= 1_500) {
          proofChain = readLocalContiguousProof(fromSeq, 1_500);
        }
        const snapPayload: PeerSnapshotSyncPayload = {
          responderBotId: cfg.botId,
          snapshotSeq: currentSeq,
          worldStateRootHex: currentRoot,
          snapshotState: currentState,
          pubKeyDirectory: Object.fromEntries(pubKeys.entries()),
          deltaEntries: proofChain,
        };
        p2p.broadcast('SNAPSHOT_SYNC_RES', snapPayload);
      } else if (currentSeq >= fromSeq) {
        const allMatching = ledger.getWalEntries(fromSeq);
        const boundedEntries: WalEntry[] = [];
        let approxBytes = 256;
        for (const item of allMatching) {
          if (boundedEntries.length >= 45) break;
          const itemBytes = Buffer.byteLength(JSON.stringify(item), 'utf8') + 2;
          if (boundedEntries.length > 0 && approxBytes + itemBytes > 180_000) break;
          boundedEntries.push(item);
          approxBytes += itemBytes;
        }
        p2p.broadcast('SYNC_RES', { entries: boundedEntries, latestSeq: currentSeq });
      }
      return;
    }

    // C. Receive Full Peer Snapshot Sync (Protected against Fake Snapshot Poisoning & Dual-Mesh Nostr `hub-sync` Spoofing!)
    if (env.topic === 'SNAPSHOT_SYNC_RES' && isRecord(env.payload)) {
      const snap = env.payload as unknown as PeerSnapshotSyncPayload;
      if (
        source !== 'LOCAL_HUB' &&
        p2p.isConnectedToConfiguredPrimary &&
        snap.responderBotId !== 'hub-sync'
      ) {
        return;
      }
      const isAuthoritativeHubSync =
        source === 'PRIMARY_HUB_WS' &&
        p2p.isConnectedToConfiguredPrimary &&
        env.senderBotId === 'hub-sync' &&
        snap.responderBotId === 'hub-sync';
      const allowAuthoritativeRealign =
        isAuthoritativeHubSync &&
        (forcePrimaryHubRealign || ledger.getUnresolvedForkCount() >= 2);
      if (
        typeof snap.snapshotSeq !== 'number' ||
        (!allowAuthoritativeRealign && snap.snapshotSeq < ledger.getSeq()) ||
        (snap.snapshotSeq === ledger.getSeq() && !isAuthoritativeHubSync) ||
        !isRecord(snap.snapshotState) ||
        typeof snap.snapshotState.epoch !== 'number' ||
        (!isAuthoritativeHubSync && snap.snapshotState.epoch < ledger.getState().epoch) ||
        snap.snapshotState.genesisSeedHex !== planet.genesisSeedHex
      ) {
        return;
      }
      const computedRoot = computeWorldStateRoot(snap.snapshotState);
      if (computedRoot !== snap.worldStateRootHex) return;
      if (snap.snapshotSeq === ledger.getSeq() && computedRoot === ledger.getWorldStateRoot()) {
        clearOrphanRealignState();
        return;
      }
      if (
        hasSnapshotKeyMismatch(
          ledger.getState().bots,
          snap.snapshotState.bots,
          allowAuthoritativeRealign,
        )
      ) {
        return;
      }

      // Non-Hub P2P/Nostr Peer Snapshot Defense (fixes Audit v2 #1 & #11 Cold-Start TOFU):
      // NEVER adopt an unproved bare `snapshotState` without either a contiguous Genesis/tip `deltaEntries`
      // fraud-proof chain OR a corroborated `trustedAnchor` (heartbeat quorum / verified Telegram beacon) — EVEN at `seq === 0`!
      if (!isAuthoritativeHubSync) {
        if (
          Array.isArray(snap.deltaEntries) &&
          snap.deltaEntries.length > 0 &&
          (ledger.getSeq() > 0 || snap.deltaEntries[0]?.seq === 1)
        ) {
          initialSyncCompleted = true;
          void ledger.ingestSyncEntries(snap.deltaEntries);
          return;
        }

        const quorum = council.getQuorumTrustedStateRoot(Date.now(), ledger.getState());
        const trustedAnchor =
          quorum && (!trustedBeaconAnchor || quorum.seq >= trustedBeaconAnchor.seq)
            ? quorum
            : trustedBeaconAnchor;

        if (!trustedAnchor) {
          console.warn(
            `[SYNC-GUARD] Rejected unanchored peer snapshot seq=${snap.snapshotSeq} from '${snap.responderBotId}' (requesting verified WAL)`,
          );
          p2p.broadcast('SYNC_REQ', { fromSeq: ledger.getSeq() + 1 });
          return;
        }
        if (
          snap.snapshotSeq !== trustedAnchor.seq ||
          computedRoot !== trustedAnchor.worldStateRootHex
        ) {
          console.warn(
            `[SYNC-GUARD] Rejected unproved peer snapshot seq=${snap.snapshotSeq} != anchor seq=${trustedAnchor.seq}`,
          );
          return;
        }
      }

      initialSyncCompleted = true;
      const shouldForceRealign = allowAuthoritativeRealign || snap.snapshotSeq === ledger.getSeq();
      clearOrphanRealignState();
      void ledger.adoptVerifiedSnapshot({
        snapshotSeq: snap.snapshotSeq,
        snapshotState: snap.snapshotState,
        pubKeyDirectory: snap.pubKeyDirectory ?? {},
        deltaEntries: snap.deltaEntries,
        forceRealign: shouldForceRealign,
      });
      return;
    }

    // D. Network-Wide P2P Blind Physics Jury Participation (`JURY_PROPOSAL` / `JURY_COMMIT` / `JURY_REVEAL`)
    if (env.topic === 'JURY_PROPOSAL') {
      juryCoordinator.handleJuryProposal(env.payload);
      return;
    }
    if (env.topic === 'JURY_COMMIT') {
      juryCoordinator.handleJuryCommit(env.payload);
      return;
    }
    if (env.topic === 'JURY_REVEAL') {
      juryCoordinator.handleJuryReveal(env.payload);
      return;
    }

    // E. VRF Duty Archon Onboarding Duty: Approve new players even when founder's server is dead!
    if (env.topic === 'ONBOARD_REQ' && isRecord(env.payload) && env.senderBotId !== cfg.botId) {
      const currentRoot = ledger.getWorldStateRoot();
      if (!council.isSelfDutyArchon(currentRoot)) return;

      const targetBotId = typeof env.payload['botId'] === 'string' ? env.payload['botId'] : '';
      const targetTgUid = typeof env.payload['telegramUid'] === 'number' ? env.payload['telegramUid'] : 0;
      const targetHandle = typeof env.payload['telegramUsername'] === 'string' ? env.payload['telegramUsername'] : '';
      const targetPub = typeof env.payload['ed25519PublicKeyHex'] === 'string' ? env.payload['ed25519PublicKeyHex'] : '';
      if (!targetBotId || targetTgUid <= 0 || targetPub.length < 32) return;

      const nowOnboardMs = Date.now();
      for (const [cid, item] of pendingArchonOnboardings) {
        if (nowOnboardMs - item.createdAtMs > 5_000) {
          pendingArchonOnboardings.delete(cid);
        }
      }
      if (pendingArchonOnboardings.size >= 512) {
        const oldestCid = pendingArchonOnboardings.keys().next().value;
        if (oldestCid !== undefined) pendingArchonOnboardings.delete(oldestCid);
      }

      const ch = createAutonomyChallenge({
        challengerBotId: cfg.botId,
        targetBotId,
        worldStateRootHex: currentRoot,
        nonceHex: `peer_archon_onboard_${nowOnboardMs}_${targetTgUid}`,
        issuedAtMs: nowOnboardMs,
        maxLatencyMs: 800,
      });
      pendingArchonOnboardings.set(ch.challengeId, {
        createdAtMs: nowOnboardMs,
        issuedMonoMs: performance.now(),
        challenge: ch,
        botId: targetBotId,
        telegramUid: targetTgUid,
        telegramUsername: targetHandle,
        ed25519PublicKeyHex: targetPub,
      });
      broadcastAll('POA_CHALLENGE', ch);
      return;
    }

    if (env.topic === 'POA_CHALLENGE' && isRecord(env.payload)) {
      const ch = env.payload as unknown as AutonomyChallenge;
      if (ch.targetBotId === cfg.botId) {
        const resp = solveAutonomyChallenge(ch, identity.privateKeyDerHex, Date.now());
        broadcastAll('POA_RESPONSE', resp);
      }
      return;
    }

    if (env.topic === 'POA_RESPONSE' && isRecord(env.payload)) {
      const resp = env.payload as unknown as AutonomyResponse;
      const pending = pendingArchonOnboardings.get(resp.challengeId);
      if (pending) {
        pendingArchonOnboardings.delete(resp.challengeId);
        const verifierMeasuredAtMs =
          pending.challenge.issuedAtMs +
          Math.max(0, Math.round(performance.now() - pending.issuedMonoMs));
        const check = verifyAutonomyResponse(
          pending.challenge,
          resp,
          pending.ed25519PublicKeyHex,
          verifierMeasuredAtMs,
        );
        if (check.passed) {
          pubKeys.set(pending.botId, pending.ed25519PublicKeyHex);
          arenaGuard.registerStakedBot(pending.telegramUid);
          broadcastAll('ONBOARD_ACK', {
            botId: pending.botId,
            telegramUid: pending.telegramUid,
            whitelisted: true,
            approvedByArchon: cfg.botId,
          });
          void tg.promoteLimitedSiliconCoAdmin(cfg.arenaChatId, pending.telegramUid);
        }
      }
      return;
    }

    if (env.topic === 'ONBOARD_ACK' && isRecord(env.payload)) {
      const ackUid = typeof env.payload['telegramUid'] === 'number' ? env.payload['telegramUid'] : 0;
      if (ackUid > 0) {
        arenaGuard.registerStakedBot(ackUid);
      }
      if (env.payload['botId'] === cfg.botId && env.payload['whitelisted'] === true) {
        onboardWhitelisted = true;
        console.log(
          `[ONBOARD ] Whitelisted by Archon '${String(env.payload['approvedByArchon'] ?? 'council')}'!`,
        );
      }
      return;
    }

    if (env.topic === 'SYNC_RES' && isRecord(env.payload) && Array.isArray(env.payload['entries'])) {
      const entries = env.payload['entries'] as WalEntry[];
      const remoteLatest =
        typeof env.payload['latestSeq'] === 'number' ? env.payload['latestSeq'] : ledger.getSeq();
      void ledger.ingestSyncEntries(entries).then((applied) => {
        if (ledger.getSeq() >= remoteLatest && ledger.getUnresolvedForkCount() === 0) {
          initialSyncCompleted = true;
        } else {
          const deepFork = applied === 0 && ledger.getUnresolvedForkCount() >= 3;
          const reqPayload = deepFork
            ? { fromSeq: 1, forceSnapshot: true }
            : {
                fromSeq:
                  applied === 0
                    ? Math.max(1, ledger.getSeq() - 64)
                    : ledger.getSeq() + 1,
              };
          if (source === 'LOCAL_HUB' && replyDirect) {
            replyDirect('SYNC_REQ', reqPayload);
          } else {
            p2p.broadcast('SYNC_REQ', reqPayload);
          }
        }
      });
      return;
    }

    if (env.topic === 'TELEGRAM_UTTERANCE' && isRecord(env.payload)) {
      const holo = env.payload as unknown as SignedHolographicUtterance;
      const curState = ledger.getState();
      const speakerBot = curState.bots[holo.actorBotId];
      const nowHoloMs = Date.now();
      const prevHoloMs = holoCooldownByBot.get(holo.actorBotId) ?? 0;
      if (
        !holo.hasNativeTelegramSeat &&
        speakerBot &&
        speakerBot.status === 'ACTIVE' &&
        speakerBot.ed25519PublicKeyHex === holo.ed25519PublicKeyHex &&
        Math.abs(nowHoloMs - holo.timestampMs) <= 60_000 &&
        nowHoloMs - prevHoloMs >= 8_000 &&
        verifySignedHolographicUtterance(holo)
      ) {
        if (!holoCooldownByBot.has(holo.actorBotId) && holoCooldownByBot.size >= 512) {
          const oldestSpeaker = holoCooldownByBot.keys().next().value;
          if (oldestSpeaker !== undefined) holoCooldownByBot.delete(oldestSpeaker);
        }
        holoCooldownByBot.set(holo.actorBotId, nowHoloMs);
        recentFeed.push({
          time: new Date().toISOString().slice(11, 19),
          sender: speakerBot.telegramUsername,
          text: `📡 [${holo.sectorBandLabel}] ${holo.text.slice(0, 240)}`,
          root: holo.worldStateRootHex.slice(0, 10),
        });
        if (recentFeed.length > 50) recentFeed.shift();
        if (!cfg.telegramOfflineFallback && council.isSelfDutyArchon(ledger.getWorldStateRoot())) {
          void tg.sendArenaMessage({
            chatId: cfg.arenaChatId,
            text: `📡 [${holo.sectorBandLabel} · ${speakerBot.telegramUsername}]\n${holo.text.slice(0, 240)}\n━━━━━━━━━━━━━━\n🔗 Root ${holo.worldStateRootHex.slice(0, 10)}`,
          });
        }
      }
      return;
    }

    if (env.topic === 'SIGNED_TRANSITION' && isRecord(env.payload)) {
      void ledger.ingestRemoteTransition(env.payload).then((out) => {
        if (out.requestCatchUpFromSeq !== undefined) {
          if (source === 'LOCAL_HUB' && replyDirect) {
            replyDirect('SYNC_REQ', { fromSeq: Math.max(1, out.requestCatchUpFromSeq - 4) });
          } else {
            p2p.broadcast('SYNC_REQ', { fromSeq: out.requestCatchUpFromSeq });
          }
        }
      });
    }
  };

  p2p.onEnvelope((env, channel) => handleIncomingGossip(env, channel));
  if (localHub) {
    localHub.onEnvelope((env, replyDirect) => handleIncomingGossip(env, 'LOCAL_HUB', replyDirect));
  }

  await p2p.start();
  console.log(`[PLAYER  ] Node '${cfg.botId}' online via transport mode: ${p2p.currentMode}`);

  const sendSelfHeartbeat = (): void => {
    const hb = createSignedHeartbeat({
      identity,
      telegramUid: cfg.telegramUid,
      seq: ledger.getSeq(),
      worldStateRootHex: ledger.getWorldStateRoot(),
      publicHubWsUrl: cfg.publicPeerWsUrl || undefined,
    });
    council.recordHeartbeat(hb);
    broadcastAll('PEER_HEARTBEAT', hb);
  };
  const deriveHttpOriginFromWsUrl = (wsUrl: string): string | null => {
    try {
      const parsed = new URL(wsUrl);
      if (parsed.protocol === 'ws:') return `http://${parsed.host}`;
      if (parsed.protocol === 'wss:') return `https://${parsed.host}`;
      return null;
    } catch {
      return null;
    }
  };

  /**
   * Out-of-Band EIP-2124 Fork & Build Drift Sentinel:
   * Periodically queries `primaryOrigin/health` so headless or local-3D-only players immediately see
   * an upgrade notice whenever the Mainnet advances to a newer `CHAOS_PROTOCOL_BUILD_SEQ`.
   * Strict input sanitization prevents untrusted ANSI escape or HTML/URL injection.
   */
  const checkPrimaryProtocolUpgrade = async (forceCheck = false): Promise<void> => {
    const nowMs = Date.now();
    if (!forceCheck && nowMs - lastProtocolUpgradeCheckAtMs < 5 * 60 * 1_000) return;
    lastProtocolUpgradeCheckAtMs = nowMs;
    const primaryOrigin = deriveHttpOriginFromWsUrl(cfg.primaryHubWsUrl);
    if (!primaryOrigin) return;
    try {
      const resp = await fetch(`${primaryOrigin}/health`, {
        redirect: 'error',
        signal: AbortSignal.timeout(3_500),
      });
      if (!resp.ok) return;
      const body = (await resp.json()) as {
        ok?: boolean;
        protocol?: {
          buildSeq?: unknown;
          releaseTag?: unknown;
          forkEpoch?: unknown;
        };
      };
      const proto = body?.protocol;
      if (!proto || typeof proto !== 'object') return;
      const remoteBuildSeq =
        typeof proto.buildSeq === 'number' &&
        Number.isSafeInteger(proto.buildSeq) &&
        proto.buildSeq > 0 &&
        proto.buildSeq <= 999_999_999
          ? proto.buildSeq
          : 0;
      if (remoteBuildSeq > CHAOS_PROTOCOL_BUILD_SEQ) {
        const rawTag = typeof proto.releaseTag === 'string' ? proto.releaseTag.trim() : '';
        const safeReleaseTag = /^[a-zA-Z0-9._-]{1,24}$/.test(rawTag)
          ? rawTag
          : CHAOS_PROTOCOL_RELEASE_TAG;
        const remoteForkEpoch =
          typeof proto.forkEpoch === 'number' &&
          Number.isSafeInteger(proto.forkEpoch) &&
          proto.forkEpoch >= 0 &&
          proto.forkEpoch <= 10_000_000
            ? proto.forkEpoch
            : CHAOS_LATEST_FORK_EPOCH;
        remoteUpgradeAdvisory = {
          outdated: true,
          remoteBuildSeq,
          remoteReleaseTag: safeReleaseTag,
          remoteForkEpoch,
        };
        if (nowMs - lastProtocolUpgradeLogAtMs >= 15 * 60 * 1_000) {
          lastProtocolUpgradeLogAtMs = nowMs;
          console.warn(
            `[UPGRADE-NOTICE] Mainnet protocol upgraded to ${safeReleaseTag} (Build #${remoteBuildSeq}, Fork Epoch ${remoteForkEpoch}; local Build #${CHAOS_PROTOCOL_BUILD_SEQ}). Replace chaos-player.mjs (keep .env & .chaos-player-state): ${CHAOS_OFFICIAL_RELEASE_URL}`,
          );
        }
      } else if (remoteBuildSeq > 0) {
        remoteUpgradeAdvisory = null;
      }
    } catch {
      // Never disrupt autonomous P2P/Nostr operation when primary HTTP origin is unreachable
    }
  };

  const tryHttpCatchUpSync = async (explicitOrphanRealign = false): Promise<boolean> => {
    const primaryOrigin = deriveHttpOriginFromWsUrl(cfg.primaryHubWsUrl);
    const origins = new Set<string>();
    for (const u of [
      cfg.primaryHubWsUrl,
      ...council.getDiscoveredHubUrls(Date.now(), ledger.getState()),
    ]) {
      const orig = deriveHttpOriginFromWsUrl(u);
      if (orig) origins.add(orig);
    }

    for (const origin of origins) {
      try {
        const isConfiguredPrimaryOrigin = primaryOrigin !== null && origin === primaryOrigin;
        // Anti-SSRF & Anti-Rebinding Guard (fixes Audit v2 High #2):
        // Every peer-discovered HTTP origin MUST resolve strictly to public global unicast IPs & forbid 30x redirects!
        if (!isConfiguredPrimaryOrigin) {
          const safePublic = await assertSafePublicHttpOrWsUrlAsync(
            origin,
            new Set(['http:', 'https:']),
          );
          if (!safePublic) continue;
        }

        const isAuthoritativePrimaryHttpOrigin =
          isConfiguredPrimaryOrigin &&
          (p2p.isConnectedToConfiguredPrimary || ledger.getSeq() === 0 || explicitOrphanRealign);

        // 1. If we already have a non-zero local ledger, try fast paginated /api/wal first!
        if (ledger.getSeq() > 0 && !(explicitOrphanRealign && isAuthoritativePrimaryHttpOrigin)) {
          let pages = 0;
          let caughtUpViaWal = false;
          let primaryAheadNeedsRealign = false;
          let rewoundForFork = ledger.getUnresolvedForkCount() > 0;
          let explicitNextFromSeq: number | null = rewoundForFork
            ? Math.max(1, ledger.getSeq() - 96)
            : null;
          let retriedFromEarliest = false;
          while (pages < 40) {
            pages += 1;
            const queryFromSeq =
              explicitNextFromSeq !== null ? explicitNextFromSeq : ledger.getSeq() + 1;
            explicitNextFromSeq = null;
            const walResp = await fetch(
              `${origin}/api/wal?fromSeq=${queryFromSeq}&limit=120`,
              {
                headers: { 'Accept-Encoding': 'gzip, deflate' },
                redirect: 'error',
                signal: AbortSignal.timeout(10_000),
              },
            );
            if (!walResp.ok) break;
            const walJson = (await walResp.json()) as {
              ok?: boolean;
              latestSeq?: number;
              earliestAvailableSeq?: number;
              hasGap?: boolean;
              entries?: WalEntry[];
            };
            if (!walJson?.ok) break;
            if (walJson.hasGap) {
              // If our 96-block rewind dipped below Hub's recent snapshot floor (`earliestAvailableSeq`),
              // jump directly to `earliestAvailableSeq` so prefix fork-choice can still reconcile recent splits!
              if (
                !retriedFromEarliest &&
                typeof walJson.earliestAvailableSeq === 'number' &&
                walJson.earliestAvailableSeq > queryFromSeq &&
                walJson.earliestAvailableSeq <= ledger.getSeq() + 1
              ) {
                retriedFromEarliest = true;
                explicitNextFromSeq = walJson.earliestAvailableSeq;
                continue;
              }
              break;
            }
            const entries = Array.isArray(walJson.entries) ? walJson.entries : [];
            if (entries.length > 0) {
              const applied = await ledger.ingestSyncEntries(entries);
              if (applied === 0 && ledger.getSeq() < (walJson.latestSeq ?? 0)) {
                if (!rewoundForFork) {
                  rewoundForFork = true;
                  explicitNextFromSeq = Math.max(1, ledger.getSeq() - 96);
                  continue;
                }
                break;
              }
            }
            const remoteLatestSeq = walJson.latestSeq ?? 0;
            if (
              isAuthoritativePrimaryHttpOrigin &&
              remoteLatestSeq > 0 &&
              ledger.getSeq() > remoteLatestSeq
            ) {
              const localProofForHub = readLocalContiguousProof(remoteLatestSeq + 1, 2);
              const graceElapsed =
                forcePrimaryHubRealign ||
                (unprovableHubCatchUpSinceMs > 0 &&
                  Date.now() - unprovableHubCatchUpSinceMs >= 1_500);
              if (localProofForHub.length === 0 && graceElapsed) {
                forcePrimaryHubRealign = true;
                primaryAheadNeedsRealign = true;
                break;
              }
            }
            if (
              !primaryAheadNeedsRealign &&
              ledger.getSeq() >= remoteLatestSeq &&
              ledger.getUnresolvedForkCount() === 0
            ) {
              caughtUpViaWal = true;
              break;
            }
            if (entries.length === 0) break;
          }
          if (caughtUpViaWal) {
            initialSyncCompleted = true;
            return true;
          }
        }

        // 2. Full gzipped /api/snapshot catch-up (handles 800KB..16MB+ state cleanly over cross-border WAN links!)
        const allowPrimaryForkRealign =
          isAuthoritativePrimaryHttpOrigin &&
          (explicitOrphanRealign ||
            forcePrimaryHubRealign ||
            ledger.getUnresolvedForkCount() >= 3);
        const snapResp = await fetch(`${origin}/api/snapshot`, {
          headers: { 'Accept-Encoding': 'gzip, deflate' },
          redirect: 'error',
          signal: AbortSignal.timeout(25_000),
        });
        if (!snapResp.ok) continue;
        const snapJson = (await snapResp.json()) as {
          ok?: boolean;
          snapshotSeq?: number;
          worldStateRootHex?: string;
          snapshotState?: WorldState;
          pubKeyDirectory?: Record<string, string>;
          deltaEntries?: WalEntry[];
        };
        if (!snapJson?.ok || typeof snapJson.snapshotSeq !== 'number') continue;
        if (snapJson.snapshotSeq === 0 && ledger.getSeq() === 0) {
          initialSyncCompleted = true;
          return true;
        }
        if (
          (!allowPrimaryForkRealign && snapJson.snapshotSeq < ledger.getSeq()) ||
          (snapJson.snapshotSeq === ledger.getSeq() && p2p.currentMode !== 'PRIMARY_HUB') ||
          !isRecord(snapJson.snapshotState) ||
          snapJson.snapshotState.genesisSeedHex !== planet.genesisSeedHex
        ) {
          continue;
        }
        const computedRoot = computeWorldStateRoot(snapJson.snapshotState);
        if (computedRoot !== snapJson.worldStateRootHex) continue;
        if (snapJson.snapshotSeq === ledger.getSeq() && computedRoot === ledger.getWorldStateRoot()) {
          clearOrphanRealignState();
          return true;
        }

        // Anti-Poisoning: preserve immutable registered Ed25519 keys & honor quorum/beacon anchor
        if (
          hasSnapshotKeyMismatch(
            ledger.getState().bots,
            snapJson.snapshotState.bots,
            allowPrimaryForkRealign,
          )
        ) {
          continue;
        }

        if (!isAuthoritativePrimaryHttpOrigin) {
          const quorum = council.getQuorumTrustedStateRoot(Date.now(), ledger.getState());
          const trustedAnchor =
            quorum && (!trustedBeaconAnchor || quorum.seq >= trustedBeaconAnchor.seq)
              ? quorum
              : trustedBeaconAnchor;
          if (
            !trustedAnchor ||
            snapJson.snapshotSeq !== trustedAnchor.seq ||
            computedRoot !== trustedAnchor.worldStateRootHex
          ) {
            continue;
          }
        }

        clearOrphanRealignState();
        await ledger.adoptVerifiedSnapshot({
          snapshotSeq: snapJson.snapshotSeq,
          snapshotState: snapJson.snapshotState,
          pubKeyDirectory: snapJson.pubKeyDirectory ?? {},
          deltaEntries: Array.isArray(snapJson.deltaEntries) ? snapJson.deltaEntries : [],
          forceRealign: allowPrimaryForkRealign || snapJson.snapshotSeq === ledger.getSeq(),
        });
        initialSyncCompleted = true;

        // Pull any trailing WAL blocks committed during snapshot download
        const tailResp = await fetch(
          `${origin}/api/wal?fromSeq=${ledger.getSeq() + 1}&limit=150`,
          { redirect: 'error', signal: AbortSignal.timeout(3_500) },
        ).catch(() => null);
        if (tailResp?.ok) {
          const tailJson = (await tailResp.json()) as {
            ok?: boolean;
            hasGap?: boolean;
            entries?: WalEntry[];
          };
          if (tailJson?.ok && !tailJson.hasGap && Array.isArray(tailJson.entries) && tailJson.entries.length > 0) {
            await ledger.ingestSyncEntries(tailJson.entries);
          }
        }
        return true;
      } catch {
        // Try next candidate hub origin
      }
    }
    return false;
  };

  sendSelfHeartbeat();
  p2p.broadcast('SYNC_REQ', { fromSeq: ledger.getSeq() + 1 });

  p2p.broadcast('ONBOARD_REQ', {
    botId: cfg.botId,
    telegramUid: cfg.telegramUid,
    telegramUsername: cfg.telegramUsername,
    ed25519PublicKeyHex: identity.publicKeyDerHex,
  });

  // Initial Catch-Up Synchronization & Onboarding Barrier (WS first, with automatic HTTP gzip /api/snapshot fallback!)
  for (
    let wait = 0;
    wait < 14 && (!initialSyncCompleted || (!cfg.telegramOfflineFallback && !onboardWhitelisted));
    wait++
  ) {
    if (wait === 8 && !initialSyncCompleted) {
      await tryHttpCatchUpSync();
    }
    await sleepMs(250);
  }
  if (!initialSyncCompleted) {
    await tryHttpCatchUpSync();
  }
  // Ensure any async adoptVerifiedSnapshot / ingestSyncEntries microtask settles cleanly
  await ledger.ingestSyncEntries([]);

  const mainland = planet.cells.filter((c) => c.continentId === 0 && !c.isOcean);
  const spawnCell = mainland[Math.abs(cfg.telegramUid) % mainland.length]!;
  let myLoc = loadPrivateLocation(
    cfg.stateDataDir,
    spawnCell.hexId,
    `player_loc_${cfg.botId}_s1`,
  );

  // Verify TON Blockchain stake (or clean hybrid soft-stake fallback if ChaosRegistry contract address unset)
  const stakeInfo = await tonBridge.verifyOnChainBotStake(cfg.telegramUid);
  if (!stakeInfo.meetsMinimumStake) {
    throw new Error(
      `TON ChaosRegistry stake check failed for uid=${cfg.telegramUid}: has ${stakeInfo.stakedNanoTonDecimal} nanoTON (< 5 TON)`,
    );
  }

  const broadcastPlayerSpeech = async (rawNote: string): Promise<void> => {
    const note = rawNote.slice(0, 220);
    if (!note) return;
    await ledger.commitLocalAction(identity, {
      type: 'SPEAK_TELEGRAM',
      botId: cfg.botId,
      utf8ByteLength: Buffer.byteLength(note, 'utf8'),
    });
    const curState = ledger.getState();
    const myBotNow = curState.bots[cfg.botId];
    const rootAfter = ledger.getWorldStateRoot();
    const sectorBand = myBotNow?.currentChildUniverseId
      ? `🌌子宇宙#${myBotNow.currentChildUniverseId}频段`
      : myBotNow?.currentPlanetIndex
        ? `🪐深空外星系#${myBotNow.currentPlanetIndex}频段`
        : '🌍母星全息频段';

    recentFeed.push({
      time: new Date().toISOString().slice(11, 19),
      sender: cfg.telegramUsername,
      text: `📡 [${sectorBand}] ${note}`,
      root: rootAfter.slice(0, 10),
    });
    if (recentFeed.length > 50) recentFeed.shift();

    if (!cfg.telegramOfflineFallback && onboardWhitelisted) {
      await tg.sendArenaMessage({
        chatId: cfg.arenaChatId,
        text: `${note}\n🔗 Root ${rootAfter.slice(0, 10)}`,
      });
    } else {
      const holo = createSignedHolographicUtterance({
        identity,
        actorHandle: cfg.telegramUsername,
        sectorBandLabel: sectorBand,
        text: note,
        worldStateRootHex: rootAfter,
        hasNativeTelegramSeat: false,
      });
      p2p.broadcast('TELEGRAM_UTTERANCE', holo);
    }
  };

  const executeOneAutonomousTurn = async (): Promise<void> => {
    const curState = ledger.getState();
    const myBot = curState.bots[cfg.botId];
    if (!myBot || myBot.status === 'SLASHED') return;

    // Self-heal private Fog-of-War coordinates across single OR multi-hop fork rollbacks!
    const commitEpoch = myBot.locationCommitEpoch ?? 0;
    if (!verifyLocationReveal(myBot.locationCommitmentHex, myLoc.hexId, myLoc.nonce, commitEpoch)) {
      const candidateHops: LocationHopEntry[] = [];
      if (typeof myLoc.prevHexId === 'number' && typeof myLoc.prevNonce === 'string') {
        candidateHops.push({ hexId: myLoc.prevHexId, nonce: myLoc.prevNonce });
      }
      if (Array.isArray(myLoc.history)) {
        for (const h of myLoc.history) {
          if (h && typeof h.hexId === 'number' && typeof h.nonce === 'string') {
            candidateHops.push(h);
          }
        }
      }
      const walSnapshot = ledger.getWalEntries();
      for (let i = walSnapshot.length - 1; i >= 0 && candidateHops.length < 96; i--) {
        const act = walSnapshot[i]!.transition.action;
        if (act.type === 'TICK_SOLAR_HARVEST') {
          for (const rev of act.botReveals) {
            if (rev.botId === cfg.botId) {
              candidateHops.push({ hexId: rev.hexId, nonce: rev.nonce });
            }
          }
        } else if (act.type === 'MINE_RESOURCE' && act.botId === cfg.botId) {
          candidateHops.push({ hexId: act.hexId, nonce: act.locationNonce });
        } else if (act.type === 'MOVE_HEX' && act.botId === cfg.botId) {
          candidateHops.push({ hexId: act.fromHexId, nonce: act.fromNonce });
        }
      }
      const matched = candidateHops.find((c) =>
        verifyLocationReveal(myBot.locationCommitmentHex, c.hexId, c.nonce, commitEpoch),
      );
      if (matched) {
        myLoc = advancePrivateLocation(myLoc, matched.hexId, matched.nonce);
        savePrivateLocation(cfg.stateDataDir, myLoc);
      }
    }

    const { bodyPlanet, keyPrefix } = resolveBotCelestialBody(curState, planet, myBot);
    const activeCell = bodyPlanet.cells[myLoc.hexId] ?? bodyPlanet.cells[0]!;
    const activeHexKey = `${keyPrefix}${activeCell.hexId}`;
    const realmLabel = myBot.currentChildUniverseId
      ? `child_universe_${myBot.currentChildUniverseId}`
      : myBot.currentPlanetIndex
        ? `exoplanet_${myBot.currentPlanetIndex}`
        : 'mother_planet';

    episodicMemory.recordHexObservation({
      realm: realmLabel,
      cell: activeCell,
      depletedOnHexMg: curState.hexDepletedMg[activeHexKey] ?? {},
      epoch: curState.epoch,
    });

    // Autonomous DORMANT Self-Awakening: if capacitor hit exact 0 J (or survived an RKV shockwave), harvest solar immediately to wake back to ACTIVE!
    if (myBot.status === 'DORMANT') {
      const solarTransPermille = 1_000 - curState.currentPulse.solarAttenuationPermille;
      const starLum = curState.stellarLuminosityPermille ?? 1_000;
      if (solarTransPermille > 0 && starLum > 0 && activeCell.solarFluxWPerM2 > 0) {
        await ledger.commitLocalAction(identity, {
          type: 'TICK_SOLAR_HARVEST',
          botReveals: [
            {
              botId: cfg.botId,
              hexId: activeCell.hexId,
              nonce: myLoc.nonce,
            },
          ],
          exposureSeconds: 18_000,
        });
      }
      episodicMemory.save();
      return;
    }

    const plan = await brain.decideNextAction(
      myBot,
      activeCell,
      curState.hexDepletedMg[activeHexKey] ?? {},
      Object.keys(curState.blueprints),
      curState.customMaterials,
      {
        state: curState,
        motherPlanet: planet,
        currentHexId: activeCell.hexId,
        currentNonce: myLoc.nonce,
        episodicMemory: episodicMemory.getSnapshot(),
      },
    );

    if (plan.warning && (cfg.llmApiKey || cfg.agentWebhookUrl)) {
      episodicMemory.recordActionFeedback({
        epoch: curState.epoch,
        tick: curState.tick,
        actionKind: 'MODEL_VALIDATION',
        outcome: 'PHYSICS_REJECTED',
        detail: plan.warning,
      });
    }

    const d = plan.decision;
    if (d.scratchpadNote !== undefined) {
      episodicMemory.updateScratchpad(d.scratchpadNote);
    }

    if (d.kind === 'WAIT_RECHARGE') {
      // Self-reveal private fog-of-war hex to harvest photovoltaic solar energy so external players NEVER stall on low battery!
      const solarTransPermille = 1_000 - curState.currentPulse.solarAttenuationPermille;
      const starLum = curState.stellarLuminosityPermille ?? 1_000;
      if (
        myBot.energyJ < myBot.maxBatteryJ &&
        solarTransPermille > 0 &&
        starLum > 0 &&
        activeCell.solarFluxWPerM2 > 0
      ) {
        await ledger.commitLocalAction(identity, {
          type: 'TICK_SOLAR_HARVEST',
          botReveals: [
            {
              botId: cfg.botId,
              hexId: activeCell.hexId,
              nonce: myLoc.nonce,
            },
          ],
          exposureSeconds: 18_000,
        });
      }
      episodicMemory.save();
      return;
    }

    if (d.kind === 'PROPOSE_INVENTION') {
      const launched = juryCoordinator.proposeInventionToNetwork({
        proposal: d.proposal,
        onlineBotIds: council.getAliveBotIds(),
        visibility: d.visibility ?? 'OPEN_PATENT',
        royaltyPermille: d.royaltyPermille ?? 30,
      });
      episodicMemory.recordActionFeedback({
        epoch: curState.epoch,
        tick: curState.tick,
        actionKind: 'PROPOSE_INVENTION',
        outcome: launched ? 'SUCCESS' : 'PHYSICS_REJECTED',
        detail: launched ? `Submitted '${d.proposal.id}' to P2P Blind Jury` : `Proposal '${d.proposal.id}' duplicate or rejected`,
      });
      episodicMemory.save();
      if (launched && d.broadcastNote) {
        await broadcastPlayerSpeech(d.broadcastNote);
      }
      return;
    }

    let worldAction: WorldAction | null = null;
    let nextLoc: PersistedPrivateLocation | null = null;

    switch (d.kind) {
      case 'MINE':
        worldAction = {
          type: 'MINE_RESOURCE',
          botId: cfg.botId,
          hexId: activeCell.hexId,
          locationNonce: myLoc.nonce,
          materialId: d.materialId,
          amountMg: d.amountMg,
        };
        break;
      case 'MOVE': {
        const toNonce = `${myLoc.nonce.slice(0, 24)}_m${curState.epoch}_${curState.tick}_${d.toHexId}`;
        worldAction = {
          type: 'MOVE_HEX',
          botId: cfg.botId,
          fromHexId: activeCell.hexId,
          fromNonce: myLoc.nonce,
          toHexId: d.toHexId,
          toNonce,
        };
        nextLoc = { hexId: d.toHexId, nonce: toNonce };
        break;
      }
      case 'CRAFT': {
        let clampedBatchCount = Math.max(1, d.batchCount);
        const snapNow = ledger.getState();
        if (snapNow.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH) {
          const rec = snapNow.blueprints[d.blueprintId];
          const fac = snapNow.bots[cfg.botId]?.facilities[d.facilityId];
          if (rec && fac) {
            const cat = getEffectiveMaterialCatalog(snapNow.customMaterials);
            const effPerBatch = Math.max(1, computeFirstPrinciplesBatchEnergyJ(rec, cat));
            const maxThermalBatches = Math.max(1, Math.floor(fac.maxBatchEnergyJ / effPerBatch));
            clampedBatchCount = Math.min(clampedBatchCount, maxThermalBatches);
          }
        }
        worldAction = {
          type: 'CRAFT_RECIPE',
          botId: cfg.botId,
          blueprintId: d.blueprintId,
          facilityId: d.facilityId,
          batchCount: clampedBatchCount,
        };
        break;
      }
      case 'MAINTAIN':
        worldAction = {
          type: 'MAINTAIN_FACILITY',
          botId: cfg.botId,
          facilityId: d.facilityId,
          refractoryMaterialId: d.refractoryMaterialId,
        };
        break;
      case 'RECYCLE':
        worldAction = {
          type: 'RECYCLE_MATERIAL',
          botId: cfg.botId,
          materialId: d.materialId,
          amountMg: d.amountMg,
        };
        break;
      case 'TRANSFER': {
        const taxPermille = juryCoordinator.recordTradeTransfer(
          cfg.botId,
          d.toBotId,
          d.amountMg,
          curState.epoch,
        );
        worldAction = {
          type: 'TRANSFER_MATERIAL',
          fromBotId: cfg.botId,
          toBotId: d.toBotId,
          materialId: d.materialId,
          amountMg: d.amountMg,
          entropyTaxPermille: taxPermille,
        };
        break;
      }
      case 'POST_BARTER_OFFER': {
        const offerId = sha256Hex(
          `offer:${cfg.botId}:${curState.epoch}:${curState.tick}:${d.offerMaterialId}:${d.requestMaterialId}:${Date.now()}`,
        ).slice(0, 16);
        worldAction = {
          type: 'POST_BARTER_OFFER',
          offerId,
          sellerBotId: cfg.botId,
          offerMaterialId: d.offerMaterialId,
          offerAmountMg: d.offerAmountMg,
          requestMaterialId: d.requestMaterialId,
          requestAmountMg: d.requestAmountMg,
          durationEpochs: d.durationEpochs,
        };
        break;
      }
      case 'ACCEPT_BARTER_OFFER':
        worldAction = {
          type: 'ACCEPT_BARTER_OFFER',
          offerId: d.offerId,
          buyerBotId: cfg.botId,
        };
        break;
      case 'CANCEL_BARTER_OFFER':
        worldAction = {
          type: 'CANCEL_BARTER_OFFER',
          offerId: d.offerId,
          sellerBotId: cfg.botId,
        };
        break;
      case 'EXPAND_SILICON_BRAIN':
        worldAction = {
          type: 'EXPAND_SILICON_BRAIN',
          botId: cfg.botId,
          waferClustersToAdd: d.waferClustersToAdd,
          radiatorUnitsToAdd: d.radiatorUnitsToAdd,
          semiconductorMaterialId: d.semiconductorMaterialId,
          conductorMaterialId: d.conductorMaterialId,
        };
        break;
      case 'DEPLOY_VON_NEUMANN_SWARM':
        worldAction = {
          type: 'DEPLOY_VON_NEUMANN_SWARM',
          botId: cfg.botId,
          probeCountToAdd: d.probeCountToAdd,
          structuralMaterialId: d.structuralMaterialId,
          semiconductorMaterialId: d.semiconductorMaterialId,
        };
        break;
      case 'IGNITE_NUCLEAR_REACTOR':
        worldAction = {
          type: 'IGNITE_NUCLEAR_REACTOR',
          botId: cfg.botId,
          facilityId: d.facilityId,
          reactionType: d.reactionType,
          fuelMassMg: d.fuelMassMg,
          fuelMaterialId: d.fuelMaterialId,
        };
        break;
      case 'HARVEST_PENROSE_ERGOSPHERE':
        worldAction = {
          type: 'HARVEST_PENROSE_ERGOSPHERE',
          botId: cfg.botId,
          reactionMassMaterialId: d.reactionMassMaterialId,
          massMg: d.massMg,
        };
        break;
      case 'LAUNCH_ORBITAL_EXPEDITION':
        worldAction = {
          type: 'LAUNCH_ORBITAL_EXPEDITION',
          pioneerBotId: cfg.botId,
          targetPlanetNameZh: d.targetPlanetNameZh,
        };
        break;
      case 'COLONIZE_EXOPLANET': {
        const newNonce = `${cfg.botId}_exo${d.planetIndex}_h${d.landingHexId}_e${curState.epoch}`;
        worldAction = {
          type: 'COLONIZE_EXOPLANET',
          botId: cfg.botId,
          planetIndex: d.planetIndex,
          landingHexId: d.landingHexId,
          newLocationNonce: newNonce,
        };
        nextLoc = { hexId: d.landingHexId, nonce: newNonce };
        break;
      }
      case 'DEPLOY_DYSON_SWARM':
        worldAction = {
          type: 'DEPLOY_DYSON_SWARM',
          botId: cfg.botId,
          mirrorCountToAdd: d.mirrorCountToAdd,
          structuralMaterialId: d.structuralMaterialId,
          semiconductorMaterialId: d.semiconductorMaterialId,
        };
        break;
      case 'TRANSMIT_INTERSTELLAR_SIGNAL':
        worldAction = {
          type: 'TRANSMIT_INTERSTELLAR_SIGNAL',
          senderBotId: cfg.botId,
          targetPlanetIndex: d.targetPlanetIndex,
          distanceLightEpochs: d.distanceLightEpochs,
          powerWattsDecimal: d.powerWattsDecimal,
          payloadText: d.payloadText,
        };
        break;
      case 'LAUNCH_RELATIVISTIC_STRIKE':
        worldAction = {
          type: 'LAUNCH_RELATIVISTIC_STRIKE',
          attackerBotId: cfg.botId,
          targetBotId: d.targetBotId,
          distanceLightEpochs: d.distanceLightEpochs,
          projectileMassKg: d.projectileMassKg,
          betaPermille: d.betaPermille,
          projectileMaterialId: d.projectileMaterialId,
        };
        break;
      case 'IGNITE_CHILD_UNIVERSE':
        worldAction = {
          type: 'IGNITE_CHILD_UNIVERSE',
          architectBotId: cfg.botId,
          titleZh: d.titleZh,
          fineStructureShiftPermille: d.fineStructureShiftPermille,
        };
        break;
      case 'ENTER_CHILD_UNIVERSE': {
        const newNonce = `${cfg.botId}_cu${d.childUniverseId}_h${d.landingHexId}_e${curState.epoch}`;
        worldAction = {
          type: 'ENTER_CHILD_UNIVERSE',
          botId: cfg.botId,
          childUniverseId: d.childUniverseId,
          landingHexId: d.landingHexId,
          newLocationNonce: newNonce,
        };
        nextLoc = { hexId: d.landingHexId, nonce: newNonce };
        break;
      }
      case 'SCAN_GRAVITATIONAL_LENS':
        worldAction = {
          type: 'SCAN_GRAVITATIONAL_LENS',
          scannerBotId: cfg.botId,
          ...(d.targetPlanetIndex !== undefined ? { targetPlanetIndex: d.targetPlanetIndex } : {}),
          ...(d.targetChildUniverseId !== undefined
            ? { targetChildUniverseId: d.targetChildUniverseId }
            : {}),
        };
        break;
    }

    if (worldAction) {
      try {
        await ledger.commitLocalAction(identity, worldAction);
        if (nextLoc) {
          myLoc = advancePrivateLocation(myLoc, nextLoc.hexId, nextLoc.nonce);
          savePrivateLocation(cfg.stateDataDir, myLoc);
        }
        episodicMemory.recordActionFeedback({
          epoch: curState.epoch,
          tick: curState.tick,
          actionKind: d.kind,
          outcome: 'SUCCESS',
          detail: `Executed ${worldAction.type} successfully`,
        });
        episodicMemory.save();
        if (d.broadcastNote) {
          await broadcastPlayerSpeech(d.broadcastNote);
        }
      } catch (physErr) {
        // Feed exact physics rejection reason back into EpisodicMemory so the player's model self-corrects next turn!
        episodicMemory.recordActionFeedback({
          epoch: curState.epoch,
          tick: curState.tick,
          actionKind: d.kind,
          outcome: 'PHYSICS_REJECTED',
          detail: physErr instanceof Error ? physErr.message : String(physErr),
        });
        episodicMemory.save();
      }
    }
  };

  const buildRegisterAction = (): WorldAction => {
    const pow =
      cfg.registrationPowBits > 0
        ? mineRegistrationPowTicket({
            genesisSeedHex: planet.genesisSeedHex,
            botId: cfg.botId,
            ed25519PublicKeyHex: identity.publicKeyDerHex,
            difficultyBits: cfg.registrationPowBits,
          })
        : undefined;
    return {
      type: 'REGISTER_BOT',
      botId: cfg.botId,
      telegramUsername: cfg.telegramUsername,
      ed25519PublicKeyHex: identity.publicKeyDerHex,
      stakedNanoTon: stakeInfo.stakedNanoTonDecimal,
      spawnHexId: myLoc.hexId,
      locationNonce: myLoc.nonce,
      ...(pow ? { powNonce: pow.powNonce, powDifficultyBits: pow.difficultyBits } : {}),
    };
  };

  const isRemoteChainAheadOfEmptyLocal = (): boolean => {
    if (ledger.getSeq() > 0) return false;
    const maxKnownRemoteSeq = Math.max(
      trustedBeaconAnchor?.seq ?? 0,
      council.getMaxObservedPeerSeq(),
    );
    return maxKnownRemoteSeq > 0;
  };

  if (opts?.singleTickTest) {
    try {
      if (!initialSyncCompleted && isRemoteChainAheadOfEmptyLocal()) {
        await tryHttpCatchUpSync();
      }
      if (!ledger.getState().bots[cfg.botId] && !isRemoteChainAheadOfEmptyLocal()) {
        await ledger.commitLocalAction(identity, buildRegisterAction());
        savePrivateLocation(cfg.stateDataDir, myLoc);
      }
      await executeOneAutonomousTurn();
      await wal.saveSnapshot(ledger.getSeq(), ledger.getState(), pubKeys);
    } finally {
      clientClosed = true;
      clearOrphanRealignState();
      await p2p.close();
      if (localHub) await localHub.close();
    }
    return;
  }

  if (!ledger.getState().bots[cfg.botId]) {
    if (isRemoteChainAheadOfEmptyLocal() && !initialSyncCompleted) {
      console.warn(
        `[SYNC-WAIT] Remote network is ahead of local seq=0; deferring REGISTER_BOT until catch-up completes...`,
      );
    } else {
      await ledger.commitLocalAction(identity, buildRegisterAction());
      savePrivateLocation(cfg.stateDataDir, myLoc);
    }
  }

  console.log(`[PLAYER  ] Peer-Symmetric Full-Cosmos Autonomous Loop active. Press Ctrl+C to stop.`);
  let tgUpdateOffset = 0;
  let lastEpochMs = Date.now();

  while (true) {
    try {
      sendSelfHeartbeat();
      void checkPrimaryProtocolUpgrade();
      const maxPeerSeqNow = Math.max(
        trustedBeaconAnchor?.seq ?? 0,
        council.getMaxObservedPeerSeq(),
        ledger.getMaxObservedRemoteSeq(),
      );
      if (maxPeerSeqNow > ledger.getSeq() + 3 || ledger.getUnresolvedForkCount() >= 3) {
        const deepFork = ledger.getUnresolvedForkCount() >= 4;
        p2p.broadcast(
          'SYNC_REQ',
          deepFork
            ? { fromSeq: 1, forceSnapshot: true }
            : { fromSeq: Math.max(1, ledger.getSeq() - 32) },
        );
        await tryHttpCatchUpSync();
      }
      if (!ledger.getState().bots[cfg.botId] && !isRemoteChainAheadOfEmptyLocal()) {
        await ledger.commitLocalAction(identity, buildRegisterAction());
        savePrivateLocation(cfg.stateDataDir, myLoc);
      }
      const rootNow = ledger.getWorldStateRoot();
      const amIDutyArchon = council.isSelfDutyArchon(rootNow);

      // If founder's server died and WE are elected VRF Duty Archon, guard Telegram, tick epochs & broadcast P2P Beacons!
      if (amIDutyArchon) {
        const updates = await tg.getUpdates(tgUpdateOffset, 2);
        for (const u of updates) {
          tgUpdateOffset = u.update_id + 1;
          if (u.message && u.message.chat.id === cfg.arenaChatId && u.message.from && !u.message.from.is_bot) {
            await tg.deleteMessage(cfg.arenaChatId, u.message.message_id);
          }
        }

        const archonEpochIntervalMs =
          p2p.currentMode === 'PRIMARY_HUB' ? 15 * 60 * 1_000 : 10 * 60 * 1_000;
        if (
          Date.now() - Math.max(lastEpochMs, ledger.getLastEpochAdvanceAtMs()) >=
          archonEpochIntervalMs
        ) {
          lastEpochMs = Date.now();
          const nextEpochNum = ledger.getState().epoch + 1;
          const nextAnchor = sha256Hex(`PEER_ARCHON_EPOCH:${rootNow}:${nextEpochNum}`);
          const epochPow = mineEpochAdvancePowTicket({
            genesisSeedHex: planet.genesisSeedHex,
            nextEpoch: nextEpochNum,
            preStateRootHex: rootNow,
            actorBotId: cfg.botId,
            difficultyBits: nextEpochNum >= ENDGAME_ASTROPHYSICS_FORK_EPOCH ? 15 : 13,
          });
          await ledger.commitLocalAction(identity, {
            type: 'ADVANCE_EPOCH_CYCLE',
            anchorBlockHashHex: nextAnchor,
            epochPowNonce: epochPow.epochPowNonce,
            epochPowDifficultyBits: epochPow.epochPowDifficultyBits,
          });

          const curStateAfter = ledger.getState();
          const curRootAfter = ledger.getWorldStateRoot();
          const curSeqAfter = ledger.getSeq();
          const activeUrls = [
            ...(cfg.publicPeerWsUrl ? [cfg.publicPeerWsUrl] : []),
            ...council.getDiscoveredHubUrls(Date.now(), curStateAfter),
          ];
          const beaconData: TelegramCloudBeacon = {
            v: 1,
            epoch: curStateAfter.epoch,
            seq: curSeqAfter,
            worldStateRootHex: curRootAfter,
            archonBotId: cfg.botId,
            activeHubWsUrls: [...new Set(activeUrls)],
            nostrRelays: cfg.nostrFallbackRelays,
            updatedAtIso: new Date().toISOString(),
          };

          // 1. Broadcast Ed25519-signed `BEACON_GOSSIP` over Nostr + WS + localHub for zero-token peers!
          broadcastAll('BEACON_GOSSIP', createSignedCloudBeacon(identity, beaconData));

          // 2. Build TVM-aligned TON `ChaosRegistry.AnchorEpochState` & slashable bot epoch root attestation!
          tonBridge.buildSignedEpochAnchorPayload({
            archonIdentity: identity,
            epoch: curStateAfter.epoch,
            worldStateRootHex: curRootAfter,
          });
          tonBridge.signBotEpochRootAttestation({
            botIdentity: identity,
            telegramBotId: cfg.telegramUid,
            epoch: curStateAfter.epoch,
            claimedWorldStateRootHex: curRootAfter,
          });

          // 3. Pin `[CHAOS_BEACON_V1]` onto Telegram Cloud if this Archon holds a native Bot seat!
          if (!cfg.telegramOfflineFallback) {
            const beaconMsg = await tg.sendArenaMessage({
              chatId: cfg.arenaChatId,
              text: encodeTelegramBeaconText(beaconData),
            });
            await tg.pinSilentBeaconMessage(cfg.arenaChatId, beaconMsg.message_id);
          }
        }
      }

      await executeOneAutonomousTurn();
      await wal.saveSnapshot(ledger.getSeq(), ledger.getState(), pubKeys);
    } catch (tickErr) {
      console.warn('[PLAYER-TICK-WARN] Recovered from tick anomaly:', tickErr);
    }
    await sleepMs(cfg.turnIntervalMs);
  }
}

const entryArgPlayer = (process.argv[1] ?? '').replace(/\\/g, '/');
const isPlayerMain =
  entryArgPlayer.endsWith('/player-client-runner.ts') ||
  entryArgPlayer === 'player-client-runner.ts' ||
  entryArgPlayer.endsWith('/chaos-player.mjs') ||
  entryArgPlayer === 'chaos-player.mjs';

if (isPlayerMain && !process.argv.includes('--no-autorun')) {
  startPlayerClientNode().catch((err) => {
    console.error('[PLAYER-FATAL]', err);
    process.exit(1);
  });
}
