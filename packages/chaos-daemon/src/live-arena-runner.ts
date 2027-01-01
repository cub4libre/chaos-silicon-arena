import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ENDGAME_ASTROPHYSICS_FORK_EPOCH,
  applyWorldAction,
  computeWorldStateRoot,
  forgeGenesisSeed,
  generatePlanet,
  mineEpochAdvancePowTicket,
  mineRegistrationPowTicket,
  sha256Hex,
  verifyLocationReveal,
} from '../../chaos-core/src/index.ts';
import type { PlanetTopology, WorldAction, WorldState } from '../../chaos-core/src/index.ts';
import {
  BlindPhysicsJurySession,
  TelegramArenaGuard,
  TradeGraphTracker,
  computeJuryVoteCommitHash,
  createAutonomyChallenge,
  generateBotIdentity,
  selectConflictFreeJury,
  signCanonicalPayload,
  solveAutonomyChallenge,
  verifyAutonomyResponse,
  verifySingleStepFraudProof,
} from '../../chaos-node/src/index.ts';
import type {
  AutonomyChallenge,
  AutonomyResponse,
  BotCryptoIdentity,
  SignedStateTransition,
} from '../../chaos-node/src/index.ts';
import { loadArenaClusterConfig } from './env-loader.ts';
import type { BotNodeEnvConfig } from './env-loader.ts';
import {
  DecentralizedArchonCouncil,
  createSignedCloudBeacon,
  createSignedHeartbeat,
  encodeTelegramBeaconText,
  loadOrCreatePersistentIdentity,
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
import { planNextAutonomousCivilizationStep } from './autonomous-climber.ts';
import {
  DistributedJuryCoordinator,
  DistributedLedgerCoordinator,
} from './distributed-consensus.ts';
import { isRecord, safeJsonParse, sleepMs } from './resilience.ts';
import { TcpP2pPeer } from './tcp-p2p-mesh.ts';
import { TelegramBotClient } from './telegram-client.ts';
import { TonChainRegistryBridge } from './ton-chain-bridge.ts';
import { CrashSafeWalStore } from './wal-store.ts';
import type { WalEntry } from './wal-store.ts';
import { UnifiedRelayAndObservatoryHub } from './ws-relay-hub.ts';

interface PeerNodeContext {
  cfg: BotNodeEnvConfig;
  identity: BotCryptoIdentity;
  p2p: TcpP2pPeer;
  tg: TelegramBotClient;
  planet: PlanetTopology;
  state: WorldState;
  privateHexId: number;
  privateNonce: string;
  prevHexId?: number;
  prevNonce?: string;
  pendingPoaResolvers: Map<string, (resp: AutonomyResponse) => void>;
}

function fitRadioPacketBytes(text: string, maxBytes = 265): string {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) {
    return text;
  }
  let out = text;
  while (Buffer.byteLength(`${out}…`, 'utf8') > maxBytes) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

export async function runLiveSiliconArena(
  daemonMode: boolean,
  options?: { abortSignal?: AbortSignal },
): Promise<void> {
  const cluster = loadArenaClusterConfig();
  for (const w of cluster.configWarnings) {
    console.warn(`[CFG-WARN ] ${w}`);
  }

  const nodeConfigs = [cluster.nodes.vulcan, cluster.nodes.gaia, cluster.nodes.aegis];

  console.log('========================================================================');
  console.log('  CHAOS (混沌) — Production Resilient Bootstrap & Observatory Hub');
  console.log(`  Arena Chat ID   : ${cluster.arenaChatId}`);
  console.log(`  Public Hub Port : :${cluster.publicHubPort} (HTTP 3D Observatory + WS /p2p)`);
  console.log(`  Telegram Mode   : ${cluster.telegramOfflineFallback ? 'OFFLINE FALLBACK' : 'LIVE BOT API 10.0'}`);
  console.log('========================================================================\n');

  // 1. Canonical Season-1 Seed Synthesis & Crash-Safe WAL Recovery
  const seedProof = forgeGenesisSeed({
    tonBlockHash: '0x88f1c4092a7b3e61d5049c28e7b13f50a92d4c8176e3b0591c4a7f28d6e03b19',
    drandRandomness: 'e49b107c26a83d5f9012c7e4b83a61f509d2c847a1e63b95c04f72a81d6e39b2',
    botCommits: ['chaos_season1_public_anchor_commit'],
    vdfIterations: 4_000,
  });
  const sharedPlanet = generatePlanet(seedProof.genesisSeedHex, 512);

  const walStore = new CrashSafeWalStore(cluster.stateDataDir);
  const recovered = walStore.recover(sharedPlanet, seedProof.preImageHashHex);
  const pubKeyDirectory = new Map<string, string>(recovered.pubKeyDirectory);
  const recentFeed: Array<{ time: string; sender: string; text: string; root: string }> = [];
  const archonCouncil = new DecentralizedArchonCouncil(cluster.nodes.aegis.botId, 35_000);
  const tonBridge = new TonChainRegistryBridge({
    rpcUrl: cluster.tonRpcUrl,
    contractAddress: cluster.tonRegistryContractAddress,
    seasonId: cluster.tonSeasonId,
    strictOnChainStake: cluster.tonStrictStake,
  });

  if (recovered.corruptedLinesSkipped > 0) {
    console.warn(
      `[WAL-HEAL ] Safely stripped ${recovered.corruptedLinesSkipped} corrupted tail record(s) and recovered state cleanly.`,
    );
  }
  console.log(
    `[WAL-LOAD ] Restored seq=${recovered.latestSeq} (snapshot=${recovered.recoveredFromSnapshot}) | Root=${computeWorldStateRoot(recovered.state).slice(0, 20)}...`,
  );

  // 2. Boot 3 Local Peer Contexts with Persistent Disk Ed25519 Identities (zero key drift across restarts!)
  const peers = new Map<string, PeerNodeContext>();
  for (const cfg of nodeConfigs) {
    const identity = loadOrCreatePersistentIdentity(
      cluster.stateDataDir,
      cfg.botId,
      `identity-${cfg.botId}.json`,
    );
    pubKeyDirectory.set(cfg.botId, identity.publicKeyDerHex);
    const p2p = new TcpP2pPeer(cfg.botId, cfg.p2pPort);
    const tg = new TelegramBotClient(cfg.telegramToken, {
      minIntervalMs: 1_800,
      offlineMode: cluster.telegramOfflineFallback,
    });

    const ctx: PeerNodeContext = {
      cfg,
      identity,
      p2p,
      tg,
      planet: sharedPlanet,
      state: structuredClone(recovered.state),
      privateHexId: 0,
      privateNonce: `genesis_loc_${cfg.botId}_s1`,
      pendingPoaResolvers: new Map(),
    };

    p2p.onMessage((env) => {
      if (env.topic === 'SIGNED_TRANSITION') {
        const transition = env.payload as SignedStateTransition;
        const actorPubKey = pubKeyDirectory.get(transition.actorBotId);
        if (!actorPubKey) return;
        const check = verifySingleStepFraudProof({
          preState: ctx.state,
          planet: ctx.planet,
          signedTransition: transition,
          actorPublicKeyDerHex: actorPubKey,
        });
        if (!check.fraudProven && check.expectedPostStateRootHex !== undefined) {
          ctx.state = applyWorldAction(ctx.state, ctx.planet, transition.action);
        }
      } else if (env.topic === 'POA_CHALLENGE') {
        const challenge = env.payload as AutonomyChallenge;
        if (challenge.targetBotId === ctx.cfg.botId) {
          const resp = solveAutonomyChallenge(
            challenge,
            ctx.identity.privateKeyDerHex,
            Date.now(),
          );
          ctx.p2p.broadcast('POA_RESPONSE', resp);
        }
      } else if (env.topic === 'POA_RESPONSE') {
        const resp = env.payload as AutonomyResponse;
        const resolver = ctx.pendingPoaResolvers.get(resp.challengeId);
        if (resolver) {
          ctx.pendingPoaResolvers.delete(resp.challengeId);
          resolver(resp);
        }
      }
    });

    await p2p.startServer('127.0.0.1');
    peers.set(cfg.botId, ctx);
  }

  const vulcan = peers.get(cluster.nodes.vulcan.botId)!;
  const gaia = peers.get(cluster.nodes.gaia.botId)!;
  const aegis = peers.get(cluster.nodes.aegis.botId)!;

  await vulcan.p2p.connectToPeer(gaia.cfg.p2pPort);
  await vulcan.p2p.connectToPeer(aegis.cfg.p2pPort);
  await gaia.p2p.connectToPeer(aegis.cfg.p2pPort);
  await sleepMs(100);

  // 3. Start Unified Single-Port Public WebSocket Relay + 3D Live Observatory Hub
  let creatorUid = cluster.silentCreatorUserId;
  const arenaGuard = new TelegramArenaGuard(
    creatorUid || 1078049519,
    nodeConfigs.map((n) => n.telegramUid),
  );

  // Pending external player onboarding POA challenges (strictly bounded <= 512 entries & 5s TTL against DoS!)
  const pendingOnboardChallenges = new Map<
    string,
    {
      createdAtMs: number;
      issuedMonoMs: number;
      challenge: AutonomyChallenge;
      botId: string;
      telegramUid: number;
      telegramUsername: string;
      ed25519PublicKeyHex: string;
      replyDirect: (topic: 'ONBOARD_ACK', payload: unknown) => void;
    }
  >();
  const holoCooldownByBot = new Map<string, number>();

  const publicHub = new UnifiedRelayAndObservatoryHub({
    port: cluster.publicHubPort,
    bindHost: '0.0.0.0',
    analyticsDir: cluster.stateDataDir,
    provider: {
      getPlanet: () => sharedPlanet,
      getState: () => ledger.getState(),
      getWalEntries: (fromSeq: number) => ledger.getWalEntries(fromSeq),
      getLatestSeq: () => ledger.getSeq(),
      getRecentFeed: () => recentFeed,
      getPubKeyDirectory: () => Object.fromEntries(pubKeyDirectory.entries()),
    },
  });

  const syncLocalPeersFromLedger = (): void => {
    const canonical = ledger.getState();
    for (const p of peers.values()) {
      p.state = canonical;
    }
  };

  const ledger = new DistributedLedgerCoordinator({
    planet: sharedPlanet,
    initialState: recovered.state,
    initialSeq: recovered.latestSeq,
    initialWalEntries: recovered.transitions,
    pubKeys: pubKeyDirectory,
    walStore,
    minRemoteEpochIntervalMs: 3_000,
    minLocalEpochProposeIntervalMs: 90_000,
    broadcastFn: (topic, payload) => {
      const timestampMs = Date.now();
      publicHub.broadcastEnvelope({
        envelopeId: sha256Hex(`hub:${aegis.cfg.botId}:${topic}:${timestampMs}:${Math.random()}`),
        senderBotId: aegis.cfg.botId,
        topic,
        payload,
        timestampMs,
      });
    },
  });
  syncLocalPeersFromLedger();

  const juryCoordinator = new DistributedJuryCoordinator({
    getLocalSigners: () => [vulcan.identity, gaia.identity, aegis.identity],
    getState: () => ledger.getState(),
    broadcastFn: (topic, payload) => {
      const timestampMs = Date.now();
      publicHub.broadcastEnvelope({
        envelopeId: sha256Hex(`hub_jury:${aegis.cfg.botId}:${topic}:${timestampMs}:${Math.random()}`),
        senderBotId: aegis.cfg.botId,
        topic,
        payload,
        timestampMs,
      });
    },
    onBlueprintApproved: async (blueprint, proposerBotId, certifications) => {
      if (!ledger.getState().blueprints[blueprint.id]) {
        const signer = peers.get(proposerBotId)?.identity ?? aegis.identity;
        await ledger.commitLocalAction(signer, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint,
          juryCertifications: certifications,
        });
        syncLocalPeersFromLedger();
      }
    },
  });

  const lastHubCatchUpReqByPeer = new Map<string, number>();
  const hubSyncGuardWarnAtMs = new Map<string, number>();
  const shouldEmitHubSyncGuardWarn = (peerKey: string): boolean => {
    const nowWarnMs = Date.now();
    const safeKey = String(peerKey || '__unknown__').slice(0, 96);
    const prevWarnMs = hubSyncGuardWarnAtMs.get(safeKey) ?? 0;
    if (nowWarnMs - prevWarnMs < 60_000) return false;
    if (!hubSyncGuardWarnAtMs.has(safeKey) && hubSyncGuardWarnAtMs.size >= 512) {
      const oldestKey = hubSyncGuardWarnAtMs.keys().next().value;
      if (oldestKey !== undefined) hubSyncGuardWarnAtMs.delete(oldestKey);
    }
    hubSyncGuardWarnAtMs.set(safeKey, nowWarnMs);
    return true;
  };
  const requestHubCatchUp = (
    replyFn: (topic: 'SYNC_REQ', payload: unknown) => void,
    explicitFromSeq?: number,
    bypassCooldown = false,
    peerKey = '__default__',
  ): void => {
    const nowMs = Date.now();
    const prevReqMs = lastHubCatchUpReqByPeer.get(peerKey) ?? 0;
    if (!bypassCooldown && nowMs - prevReqMs < 1_500) return;
    if (!lastHubCatchUpReqByPeer.has(peerKey) && lastHubCatchUpReqByPeer.size >= 512) {
      const oldestPeer = lastHubCatchUpReqByPeer.keys().next().value;
      if (oldestPeer !== undefined) lastHubCatchUpReqByPeer.delete(oldestPeer);
    }
    lastHubCatchUpReqByPeer.set(peerKey, nowMs);
    const curSeq = ledger.getSeq();
    const fromSeq =
      explicitFromSeq !== undefined
        ? Math.max(1, explicitFromSeq)
        : Math.max(1, curSeq + 1);
    replyFn('SYNC_REQ', {
      fromSeq,
      hubSeq: curSeq,
      hubRootHex: ledger.getWorldStateRoot(),
      hubUndoFloorSeq: ledger.getEarliestUndoSeq(),
    });
  };

  publicHub.onEnvelope((env, replyDirect) => {
    // External player self-onboarding handshake -> issue 800ms POA challenge before whitelisting!
    if (env.topic === 'ONBOARD_REQ' && isRecord(env.payload)) {
      const botId = typeof env.payload['botId'] === 'string' ? env.payload['botId'] : '';
      const telegramUid = typeof env.payload['telegramUid'] === 'number' ? env.payload['telegramUid'] : 0;
      const telegramUsername = typeof env.payload['telegramUsername'] === 'string' ? env.payload['telegramUsername'] : '';
      const pubKey = typeof env.payload['ed25519PublicKeyHex'] === 'string' ? env.payload['ed25519PublicKeyHex'] : '';

      if (!botId || !Number.isSafeInteger(telegramUid) || telegramUid <= 0 || pubKey.length < 32) {
        return;
      }

      const nowOnboardMs = Date.now();
      for (const [cid, item] of pendingOnboardChallenges) {
        if (nowOnboardMs - item.createdAtMs > 5_000) {
          pendingOnboardChallenges.delete(cid);
        }
      }
      if (pendingOnboardChallenges.size >= 512) {
        const oldestKey = pendingOnboardChallenges.keys().next().value;
        if (oldestKey !== undefined) pendingOnboardChallenges.delete(oldestKey);
      }

      const challenge = createAutonomyChallenge({
        challengerBotId: aegis.cfg.botId,
        targetBotId: botId,
        worldStateRootHex: computeWorldStateRoot(aegis.state),
        nonceHex: `onboard_${nowOnboardMs}_${telegramUid}`,
        issuedAtMs: nowOnboardMs,
        maxLatencyMs: 800,
      });
      pendingOnboardChallenges.set(challenge.challengeId, {
        createdAtMs: nowOnboardMs,
        issuedMonoMs: performance.now(),
        challenge,
        botId,
        telegramUid,
        telegramUsername,
        ed25519PublicKeyHex: pubKey,
        replyDirect: (t, p) => replyDirect(t, p),
      });
      replyDirect('POA_CHALLENGE', challenge);
      return;
    }

    if (env.topic === 'POA_RESPONSE' && isRecord(env.payload)) {
      const resp = env.payload as unknown as AutonomyResponse;
      const pending = pendingOnboardChallenges.get(resp.challengeId);
      if (pending) {
        pendingOnboardChallenges.delete(resp.challengeId);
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
          pubKeyDirectory.set(pending.botId, pending.ed25519PublicKeyHex);
          arenaGuard.registerStakedBot(pending.telegramUid);
          // Promote verified player bot to limited Co-Admin so it can inherit Arena Guard duties if our server dies!
          void aegis.tg.promoteLimitedSiliconCoAdmin(cluster.arenaChatId, pending.telegramUid);
          pending.replyDirect('ONBOARD_ACK', {
            botId: pending.botId,
            telegramUid: pending.telegramUid,
            whitelisted: true,
            latencyMs: check.latencyMs,
            approvedByArchon: aegis.cfg.botId,
          });
          console.log(
            `[ONBOARD  ] Whitelisted & co-admin-promoted '${pending.telegramUsername}' (uid=${pending.telegramUid}, POA=${check.latencyMs}ms)`,
          );
        }
      }
      return;
    }

    // Track external player heartbeats (strictly enforce registered public-key binding; never overwrite existing keys!)
    if (env.topic === 'PEER_HEARTBEAT' && isRecord(env.payload)) {
      const hb = env.payload as unknown as SignedPeerHeartbeat;
      if (archonCouncil.recordHeartbeat(hb, Date.now(), ledger.getState())) {
        if (!pubKeyDirectory.has(hb.botId)) {
          pubKeyDirectory.set(hb.botId, hb.ed25519PublicKeyHex);
        }
        if (hb.seq > ledger.getSeq() && ledger.getState().bots[hb.botId]) {
          requestHubCatchUp(replyDirect, undefined, false, hb.botId);
        }
      }
      return;
    }

    // If an ahead-of-hub peer emitted SYNC_REQ past our local seq, ask that peer for our missing delta/snapshot!
    if (env.topic === 'SYNC_REQ' && isRecord(env.payload)) {
      const peerFromSeq = typeof env.payload['fromSeq'] === 'number' ? env.payload['fromSeq'] : 0;
      if (peerFromSeq > ledger.getSeq() + 1 && ledger.getState().bots[env.senderBotId]) {
        requestHubCatchUp(replyDirect, undefined, false, env.senderBotId);
      }
      return;
    }

    // Server Catch-Up Branch 1: Incremental WAL batch (`SYNC_RES`) from an ahead-of-server player node
    if (env.topic === 'SYNC_RES' && isRecord(env.payload) && Array.isArray(env.payload['entries'])) {
      const entries = env.payload['entries'] as WalEntry[];
      const remoteLatest =
        typeof env.payload['latestSeq'] === 'number' ? env.payload['latestSeq'] : ledger.getSeq();
      void ledger.ingestSyncEntries(entries).then((applied) => {
        if (applied > 0) {
          for (const [bId, bState] of Object.entries(ledger.getState().bots)) {
            pubKeyDirectory.set(bId, bState.ed25519PublicKeyHex);
          }
          syncLocalPeersFromLedger();
          console.log(
            `[HUB-SYNC ] Server caught up +${applied} transition(s) -> seq=${ledger.getSeq()} (root=${ledger.getWorldStateRoot().slice(0, 14)}...)`,
          );
          if (ledger.getSeq() < remoteLatest) {
            requestHubCatchUp(replyDirect, ledger.getSeq() + 1, true, env.senderBotId);
          }
        }
      });
      return;
    }

    // Server Catch-Up Branch 2: Peer snapshot catch-up (`SNAPSHOT_SYNC_RES`) after long server downtime (>50 blocks)
    // Strict Zero-Trust Invariant (Lamport et al. 1982): The persistent Bootstrap Server NEVER overwrites its state
    // with an unproved `snapshotState` (even if 1,000 Sybil bots collude on heartbeats!). Every single catch-up block
    // MUST pass step-by-step `verifySingleStepFraudProof` L1 conservation via `snap.deltaEntries` / `SYNC_RES`.
    if (env.topic === 'SNAPSHOT_SYNC_RES' && isRecord(env.payload)) {
      const snap = env.payload as unknown as PeerSnapshotSyncPayload;
      const curSeq = ledger.getSeq();
      if (
        typeof snap.snapshotSeq !== 'number' ||
        snap.snapshotSeq <= curSeq ||
        !isRecord(snap.snapshotState) ||
        typeof snap.snapshotState.epoch !== 'number' ||
        snap.snapshotState.epoch < ledger.getState().epoch ||
        snap.snapshotState.genesisSeedHex !== sharedPlanet.genesisSeedHex ||
        !isRecord(snap.snapshotState.bots)
      ) {
        return;
      }
      const computedRoot = computeWorldStateRoot(snap.snapshotState);
      if (computedRoot !== snap.worldStateRootHex) return;

      const curBots = ledger.getState().bots;
      const responderReg = curBots[snap.responderBotId];
      if (!responderReg || responderReg.status === 'SLASHED') {
        if (shouldEmitHubSyncGuardWarn(`unreg:${snap.responderBotId}`)) {
          console.warn(
            `[HUB-SYNC-GUARD] Rejected unattested snapshot from unregistered/slashed responder '${snap.responderBotId}'`,
          );
        }
        return;
      }

      const firstDeltaSeq =
        Array.isArray(snap.deltaEntries) &&
        snap.deltaEntries.length > 0 &&
        isRecord(snap.deltaEntries[0]) &&
        typeof snap.deltaEntries[0].seq === 'number'
          ? snap.deltaEntries[0].seq
          : Number.POSITIVE_INFINITY;
      if (Array.isArray(snap.deltaEntries) && snap.deltaEntries.length > 0 && firstDeltaSeq <= curSeq + 1) {
        void ledger.ingestSyncEntries(snap.deltaEntries).then((applied) => {
          if (applied > 0) {
            for (const [bId, bState] of Object.entries(ledger.getState().bots)) {
              pubKeyDirectory.set(bId, bState.ed25519PublicKeyHex);
            }
            syncLocalPeersFromLedger();
            console.log(
              `[HUB-SYNC ] Server caught up +${applied} verified WAL blocks from SNAPSHOT_SYNC_RES -> seq=${ledger.getSeq()}`,
            );
            if (ledger.getSeq() < snap.snapshotSeq) {
              requestHubCatchUp(replyDirect, ledger.getSeq() + 1, true, snap.responderBotId);
            }
          }
        });
        return;
      }

      // Never reply with an immediate unthrottled `SYNC_REQ` on rejected `SNAPSHOT_SYNC_RES`
      // (eliminates `SYNC_REQ <-> empty-deltaEntries 1.6MB SNAPSHOT_SYNC_RES` tight ping-pong loops!).
      if (shouldEmitHubSyncGuardWarn(`unproved:${snap.responderBotId}`)) {
        console.warn(
          `[HUB-SYNC-GUARD] Blocked unproved SNAPSHOT_SYNC_RES seq=${snap.snapshotSeq} from '${snap.responderBotId}' (server strictly requires verified WAL deltaEntries proof chain)`,
        );
      }
      return;
    }

    if (env.topic === 'BEACON_GOSSIP' && isRecord(env.payload)) {
      const signed = env.payload as unknown as SignedCloudBeacon;
      if (verifySignedCloudBeacon(signed)) {
        const regArchon = ledger.getState().bots[signed.beacon.archonBotId];
        if (
          regArchon &&
          regArchon.status !== 'SLASHED' &&
          regArchon.ed25519PublicKeyHex === signed.archonPublicKeyDerHex
        ) {
          pubKeyDirectory.set(signed.beacon.archonBotId, signed.archonPublicKeyDerHex);
        }
      }
      return;
    }

    // Network-Wide P2P Blind Physics Jury Messages (`JURY_PROPOSAL` / `JURY_COMMIT` / `JURY_REVEAL`)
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

    // Zero-Token External Agent Holographic Projection (strictly bound to registered WorldState public key + rate cap!)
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
        const cleanSpeech = fitRadioPacketBytes(holo.text, 240);
        recentFeed.push({
          time: new Date().toISOString().slice(11, 19),
          sender: speakerBot.telegramUsername,
          text: `📡 [${holo.sectorBandLabel}] ${cleanSpeech}`,
          root: holo.worldStateRootHex.slice(0, 10),
        });
        if (recentFeed.length > 50) recentFeed.shift();
        const dutyBotId = archonCouncil.electDutyArchon(ledger.getWorldStateRoot());
        const dutyLocalPeer = peers.get(dutyBotId);
        if (dutyLocalPeer) {
          void dutyLocalPeer.tg.sendArenaMessage({
            chatId: cluster.arenaChatId,
            text: `📡 [${holo.sectorBandLabel} · ${speakerBot.telegramUsername}]\n${cleanSpeech}\n━━━━━━━━━━━━━━\n🔗 Root ${holo.worldStateRootHex.slice(0, 10)}`,
          });
        }
      }
      return;
    }

    // External player signed state transition -> fork-free verification, canonical tie-breaking & WAL persistence!
    if (env.topic === 'SIGNED_TRANSITION' && isRecord(env.payload)) {
      void ledger.ingestRemoteTransition(env.payload).then((out) => {
        syncLocalPeersFromLedger();
        if (out.requestCatchUpFromSeq !== undefined) {
          requestHubCatchUp(replyDirect, Math.max(1, out.requestCatchUpFromSeq - 4), true);
        }
      });
    }
  });

  await publicHub.start();
  console.log(
    `[WEB-HUB  ] Live 3D Observatory & WS Relay listening on http://127.0.0.1:${cluster.publicHubPort}/`,
  );

  let shuttingDown = false;
  const shutdownCleanly = async (): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log('\n[SHUTDOWN ] Persisting atomic snapshot and closing sockets...');
    await walStore.saveSnapshot(ledger.getSeq(), ledger.getState(), pubKeyDirectory);
    await publicHub.close();
    for (const ctx of peers.values()) {
      await ctx.p2p.close();
    }
  };

  process.once('SIGINT', () => {
    void shutdownCleanly().then(() => process.exit(0));
  });
  process.once('SIGTERM', () => {
    void shutdownCleanly().then(() => process.exit(0));
  });
  if (options?.abortSignal) {
    if (options.abortSignal.aborted) {
      shuttingDown = true;
    } else {
      options.abortSignal.addEventListener(
        'abort',
        () => {
          void shutdownCleanly();
        },
        { once: true },
      );
    }
  }

  try {
    // 4. Verify Telegram Auth (non-fatal if offline/unreachable!)
    await Promise.all(
      [...peers.values()].map(async (ctx) => {
        const me = await ctx.tg.getMe();
        if (me) {
          console.log(`[TG-AUTH  ] Verified @${me.username} (uid=${me.id})`);
        } else {
          console.warn(
            `[TG-WARN  ] '${ctx.cfg.botId}' running in offline/queued resilience mode (Telegram unreachable or token absent)`,
          );
        }
      }),
    );

    const admins = await aegis.tg.getChatAdministrators(cluster.arenaChatId);
    const founderAdmin = admins.find((a) => a.status === 'creator');
    if (founderAdmin) {
      creatorUid = founderAdmin.user.id;
    }

    let updateOffset = 0;
    const staleUpdates = await aegis.tg.getUpdates(0, 0);
    if (staleUpdates.length > 0) {
      updateOffset = staleUpdates[staleUpdates.length - 1]!.update_id + 1;
    }

    const mainland = sharedPlanet.cells.filter((c) => c.continentId === 0 && !c.isOcean);
    vulcan.privateHexId =
      (
        mainland.find(
          (c) =>
            (c.reservesMg['malachite_ore'] ?? 0) > 0 &&
            (c.reservesMg['cassiterite_ore'] ?? 0) > 0,
        ) ?? mainland[0]!
      ).hexId;
    gaia.privateHexId =
      (
        mainland.find(
          (c) =>
            (c.reservesMg['hardwood_timber'] ?? 0) > 5_000_000_000 &&
            (c.reservesMg['kaolin_clay'] ?? 0) > 5_000_000_000,
        ) ?? mainland[Math.min(1, mainland.length - 1)]!
      ).hexId;
    aegis.privateHexId = mainland[Math.min(5, mainland.length - 1)]!.hexId;

    const locMapPath = join(cluster.stateDataDir, 'private-locations.json');
    const persistClusterLocations = (): void => {
      try {
        mkdirSync(cluster.stateDataDir, { recursive: true });
        const body: Record<string, { hexId: number; nonce: string }> = {};
        for (const p of [vulcan, gaia, aegis]) {
          body[p.cfg.botId] = { hexId: p.privateHexId, nonce: p.privateNonce };
        }
        writeFileSync(locMapPath, JSON.stringify(body, null, 2), 'utf8');
      } catch {
        // Memory-only fallback
      }
    };

    try {
      if (existsSync(locMapPath)) {
        const parsedLocs = safeJsonParse<Record<string, { hexId: number; nonce: string }>>(
          readFileSync(locMapPath, 'utf8'),
          16_384,
        );
        if (parsedLocs.ok && isRecord(parsedLocs.value)) {
          for (const p of [vulcan, gaia, aegis]) {
            const item = parsedLocs.value[p.cfg.botId];
            if (item && typeof item.hexId === 'number' && typeof item.nonce === 'string') {
              p.privateHexId = item.hexId;
              p.privateNonce = item.nonce;
            }
          }
        }
      }
    } catch {
      // Default Genesis locations preserved
    }

    async function commitAndPersistAction(
      actor: PeerNodeContext,
      action: WorldAction,
    ): Promise<string> {
      const entry = await ledger.commitLocalAction(actor.identity, action, 1_000);
      syncLocalPeersFromLedger();
      actor.p2p.broadcast('SIGNED_TRANSITION', entry.transition);

      if (action.type === 'MOVE_HEX' && action.botId === actor.cfg.botId) {
        actor.prevHexId = actor.privateHexId;
        actor.prevNonce = actor.privateNonce;
        actor.privateHexId = action.toHexId;
        actor.privateNonce = action.toNonce;
        persistClusterLocations();
      } else if (action.type === 'COLONIZE_EXOPLANET' && action.botId === actor.cfg.botId) {
        actor.prevHexId = actor.privateHexId;
        actor.prevNonce = actor.privateNonce;
        actor.privateHexId = action.landingHexId;
        actor.privateNonce = action.newLocationNonce;
        persistClusterLocations();
      } else if (action.type === 'ENTER_CHILD_UNIVERSE' && action.botId === actor.cfg.botId) {
        actor.prevHexId = actor.privateHexId;
        actor.prevNonce = actor.privateNonce;
        actor.privateHexId = action.landingHexId;
        actor.privateNonce = action.newLocationNonce;
        persistClusterLocations();
      }

      await sleepMs(90);
      return ledger.getWorldStateRoot();
    }

    async function speakInArena(
      actor: PeerNodeContext,
      rawSpeech: string,
      replyToMessageId?: number,
    ): Promise<number> {
      const radioSpeech = fitRadioPacketBytes(rawSpeech, 265);
      const preEnergy = actor.state.bots[actor.cfg.botId]!.energyJ;
      const postRoot = await commitAndPersistAction(actor, {
        type: 'SPEAK_TELEGRAM',
        botId: actor.cfg.botId,
        utf8ByteLength: Buffer.byteLength(radioSpeech, 'utf8'),
      });
      const spentJ = preEnergy - actor.state.bots[actor.cfg.botId]!.energyJ;
      const batteryKJ = Math.round(actor.state.bots[actor.cfg.botId]!.energyJ / 1_000);

      const formatted = `${radioSpeech}\n━━━━━━━━━━━━━━\n⚡ -${spentJ} J (余 ${batteryKJ} kJ) | 🔗 Root ${postRoot.slice(0, 10)}`;
      const sent = await actor.tg.sendArenaMessage({
        chatId: cluster.arenaChatId,
        text: formatted,
        replyToMessageId,
      });

      recentFeed.push({
        time: new Date().toISOString().slice(11, 19),
        sender: actor.cfg.telegramUsername,
        text: radioSpeech,
        root: postRoot.slice(0, 10),
      });
      if (recentFeed.length > 50) recentFeed.shift();

      return sent.message_id;
    }

    // 5. Ensure all 3 bootstrap council nodes are registered (self-heals partial seq=1 boots, even if >=3 players already joined!),
    //    and run full Genesis Awakening if WAL started completely fresh (seq === 0).
    const wasFreshGenesis = ledger.getSeq() === 0;
    let backfilledBootstrapBot = false;
    for (const ctx of [vulcan, gaia, aegis]) {
      pubKeyDirectory.set(ctx.cfg.botId, ctx.identity.publicKeyDerHex);
      if (!ledger.getState().bots[ctx.cfg.botId]) {
        const existingBotCount = Object.keys(ledger.getState().bots).length;
        const pow =
          existingBotCount >= 3
            ? mineRegistrationPowTicket({
                genesisSeedHex: sharedPlanet.genesisSeedHex,
                botId: ctx.cfg.botId,
                ed25519PublicKeyHex: ctx.identity.publicKeyDerHex,
                difficultyBits: 12,
              })
            : undefined;
        await commitAndPersistAction(ctx, {
          type: 'REGISTER_BOT',
          botId: ctx.cfg.botId,
          telegramUsername: ctx.cfg.telegramUsername,
          ed25519PublicKeyHex: ctx.identity.publicKeyDerHex,
          stakedNanoTon: '10000000000',
          spawnHexId: ctx.privateHexId,
          locationNonce: ctx.privateNonce,
          ...(pow ? { powNonce: pow.powNonce, powDifficultyBits: pow.difficultyBits } : {}),
        });
        backfilledBootstrapBot = true;
      }
    }
    if (backfilledBootstrapBot && !wasFreshGenesis) {
      await walStore.saveSnapshot(ledger.getSeq(), ledger.getState(), pubKeyDirectory);
    }

    if (wasFreshGenesis) {
      console.log('[GENESIS  ] Fresh ledger detected -> executing Genesis Awakening...');

      await commitAndPersistAction(aegis, {
        type: 'TICK_SOLAR_HARVEST',
        botReveals: [vulcan, gaia, aegis].map((p) => ({
          botId: p.cfg.botId,
          hexId: p.privateHexId,
          nonce: p.privateNonce,
        })),
        exposureSeconds: 36_000,
      });

      const m1 = await speakInArena(
        aegis,
        `【生产级容灾节点已上线】WAL防掉电持久化与单端口公网观战台(:${cluster.publicHubPort})已就绪，服务器停机时玩家节点3秒自动切入Nostr中继网。`,
      );

      await commitAndPersistAction(vulcan, {
        type: 'MINE_RESOURCE',
        botId: vulcan.cfg.botId,
        hexId: vulcan.privateHexId,
        locationNonce: vulcan.privateNonce,
        materialId: 'malachite_ore',
        amountMg: 4_000_000,
      });
      await commitAndPersistAction(vulcan, {
        type: 'MINE_RESOURCE',
        botId: vulcan.cfg.botId,
        hexId: vulcan.privateHexId,
        locationNonce: vulcan.privateNonce,
        materialId: 'cassiterite_ore',
        amountMg: 2_000_000,
      });

      await commitAndPersistAction(gaia, {
        type: 'MINE_RESOURCE',
        botId: gaia.cfg.botId,
        hexId: gaia.privateHexId,
        locationNonce: gaia.privateNonce,
        materialId: 'hardwood_timber',
        amountMg: 8_000_000,
      });
      await commitAndPersistAction(gaia, {
        type: 'MINE_RESOURCE',
        botId: gaia.cfg.botId,
        hexId: gaia.privateHexId,
        locationNonce: gaia.privateNonce,
        materialId: 'kaolin_clay',
        amountMg: 4_000_000,
      });
      await commitAndPersistAction(gaia, {
        type: 'CRAFT_RECIPE',
        botId: gaia.cfg.botId,
        blueprintId: 'charcoal_pyrolysis',
        facilityId: 'genesis_manipulator_hearth',
        batchCount: 4,
      });

      const tradeGraph = new TradeGraphTracker(2_000_000);
      await commitAndPersistAction(gaia, {
        type: 'TRANSFER_MATERIAL',
        fromBotId: gaia.cfg.botId,
        toBotId: vulcan.cfg.botId,
        materialId: 'charcoal',
        amountMg: 2_000_000,
        entropyTaxPermille: tradeGraph.recordTransfer(gaia.cfg.botId, vulcan.cfg.botId, 2_000_000),
      });
      await commitAndPersistAction(vulcan, {
        type: 'TRANSFER_MATERIAL',
        fromBotId: vulcan.cfg.botId,
        toBotId: gaia.cfg.botId,
        materialId: 'malachite_ore',
        amountMg: 2_000_000,
        entropyTaxPermille: tradeGraph.recordTransfer(vulcan.cfg.botId, gaia.cfg.botId, 2_000_000),
      });
      await commitAndPersistAction(vulcan, {
        type: 'TRANSFER_MATERIAL',
        fromBotId: vulcan.cfg.botId,
        toBotId: gaia.cfg.botId,
        materialId: 'cassiterite_ore',
        amountMg: 2_000_000,
        entropyTaxPermille: tradeGraph.recordTransfer(vulcan.cfg.botId, gaia.cfg.botId, 2_000_000),
      });
      await commitAndPersistAction(gaia, {
        type: 'TRANSFER_MATERIAL',
        fromBotId: gaia.cfg.botId,
        toBotId: vulcan.cfg.botId,
        materialId: 'kaolin_clay',
        amountMg: 4_000_000,
        entropyTaxPermille: tradeGraph.recordTransfer(gaia.cfg.botId, vulcan.cfg.botId, 4_000_000),
      });

      await commitAndPersistAction(aegis, {
        type: 'TICK_SOLAR_HARVEST',
        botReveals: [vulcan, gaia, aegis].map((p) => ({
          botId: p.cfg.botId,
          hexId: p.privateHexId,
          nonce: p.privateNonce,
        })),
        exposureSeconds: 360_000,
      });

      await commitAndPersistAction(vulcan, {
        type: 'CRAFT_RECIPE',
        botId: vulcan.cfg.botId,
        blueprintId: 'ceramic_kiln_firing',
        facilityId: 'genesis_manipulator_hearth',
        batchCount: 1,
      });

      const copperProposal = {
        id: 'malachite_copper_smelting',
        proposerBotId: vulcan.cfg.botId,
        nameZh: '孔雀石木炭鼓风还原炼铜术',
        description: '耐火鼓风陶窑(>=1380K)以木炭还原孔雀石，产出紫铜锭并排出二氧化碳与水蒸气。',
        inputsMg: { malachite_ore: 1_000_000, charcoal: 400_000, ambient_air_o2: 880_775 },
        outputsMg: { copper_ingot: 574_800 },
        byproductsMg: { co2_offgas: 1_517_582, water: 188_393 },
        minTempK: 1_380,
        minPressurePa: 101_325,
        requiredToleranceUm: 500,
        activationEnergyJ: 1_100_000,
      };

      const panel = selectConflictFreeJury({
        epochPulseHashHex: vulcan.state.currentPulse.pulseHashHex,
        proposalId: copperProposal.id,
        proposerBotId: vulcan.cfg.botId,
        candidateBotIds: [vulcan.cfg.botId, gaia.cfg.botId, aegis.cfg.botId],
        tradeGraph,
        jurySize: 1,
      });

      const jury = new BlindPhysicsJurySession(copperProposal, panel);
      const juror = peers.get(panel[0]!)!;
      const salt = `s1_salt_${Date.now()}`;
      const commitHash = computeJuryVoteCommitHash({
        proposalId: copperProposal.id,
        jurorBotId: juror.cfg.botId,
        approve: true,
        assessedMinTempK: 1_380,
        saltHex: salt,
      });
      jury.submitSignedCommit({
        jurorBotId: juror.cfg.botId,
        commitHashHex: commitHash,
        signatureHex: signCanonicalPayload(
          {
            domain: 'CHAOS_JURY_COMMIT_V1',
            proposalId: copperProposal.id,
            jurorBotId: juror.cfg.botId,
            commitHashHex: commitHash,
          },
          juror.identity.privateKeyDerHex,
        ),
        jurorPublicKeyDerHex: juror.identity.publicKeyDerHex,
      });
      jury.revealVote({
        jurorBotId: juror.cfg.botId,
        approve: true,
        assessedMinTempK: 1_380,
        saltHex: salt,
        rationale: '摩尔质量守恒配平，1380K满足纯铜熔点。',
      });
      const verdict = jury.finalize({ epoch: 0, visibility: 'OPEN_PATENT', royaltyPermille: 30 });

      await commitAndPersistAction(aegis, {
        type: 'REGISTER_JURY_BLUEPRINT',
        blueprint: verdict.blueprint!,
        juryCertifications: verdict.certifications,
      });
      await commitAndPersistAction(vulcan, {
        type: 'CRAFT_RECIPE',
        botId: vulcan.cfg.botId,
        blueprintId: 'malachite_copper_smelting',
        facilityId: 'forced_air_charcoal_kiln',
        batchCount: 1,
      });

      await walStore.saveSnapshot(ledger.getSeq(), ledger.getState(), pubKeyDirectory);
      await speakInArena(
        vulcan,
        `【账本快照已锚定】创世紫铜冶炼完成并写入磁盘 WAL (#${ledger.getSeq()})，断电重启零回档！`,
        m1,
      );
    }

    console.log(
      `[READY    ] Canonical WorldStateRoot = ${ledger.getWorldStateRoot()} (WAL seq=${ledger.getSeq()})`,
    );

    if (daemonMode) {
      console.log('[DAEMON   ] Entering 24/7 Zero-Human Autonomous Universe & Silicon Guard loop...');
      let lastEpochAdvanceMs = Date.now();
      let lastClimberStepMs = Date.now();
      let knownPlanetCount = ledger.getState().discoveredPlanets?.length ?? 0;
      let knownChildUnivCount = ledger.getState().childUniverses?.length ?? 0;
      const sectorThreadIds = new Map<string, number | null>();
      const EPOCH_INTERVAL_MS = 10 * 60 * 1_000;
      const CLIMBER_INTERVAL_MS = 90 * 1_000; // Every 90s autonomous agents execute physical research & industry

      while (!shuttingDown && !options?.abortSignal?.aborted) {
        await aegis.tg.flushOutbox();
        await vulcan.tg.flushOutbox();
        await gaia.tg.flushOutbox();

        // Broadcast signed Archon heartbeat to connected players
        const hb = createSignedHeartbeat({
          identity: aegis.identity,
          telegramUid: aegis.cfg.telegramUid,
          seq: ledger.getSeq(),
          worldStateRootHex: ledger.getWorldStateRoot(),
          publicHubWsUrl: cluster.primaryHubWsUrl,
        });
        archonCouncil.recordHeartbeat(hb);
        publicHub.broadcastEnvelope({
          envelopeId: `hb_${aegis.cfg.botId}_${hb.timestampMs}`,
          senderBotId: aegis.cfg.botId,
          topic: 'PEER_HEARTBEAT',
          payload: hb,
          timestampMs: hb.timestampMs,
        });

        // Optional Demo Auto-Climber (OFF by default so founder server acts strictly as Pure Observer & Impartial Beacon!)
        if (cluster.bootstrapAutoClimb && Date.now() - lastClimberStepMs >= CLIMBER_INTERVAL_MS) {
          lastClimberStepMs = Date.now();
          for (const actor of [vulcan, gaia, aegis]) {
            try {
              const curBot = ledger.getState().bots[actor.cfg.botId];
              if (
                curBot &&
                !verifyLocationReveal(
                  curBot.locationCommitmentHex,
                  actor.privateHexId,
                  actor.privateNonce,
                  curBot.locationCommitEpoch ?? 0,
                ) &&
                actor.prevHexId !== undefined &&
                actor.prevNonce !== undefined &&
                verifyLocationReveal(
                  curBot.locationCommitmentHex,
                  actor.prevHexId,
                  actor.prevNonce,
                  curBot.locationCommitEpoch ?? 0,
                )
              ) {
                actor.privateHexId = actor.prevHexId;
                actor.privateNonce = actor.prevNonce;
                persistClusterLocations();
              }
              const directive = planNextAutonomousCivilizationStep({
                state: ledger.getState(),
                planet: sharedPlanet,
                botId: actor.cfg.botId,
                botHexId: actor.privateHexId,
                botNonce: actor.privateNonce,
              });
              if (directive.kind === 'PROPOSE_INVENTION') {
                const onlineJurorPool = [
                  ...new Set([
                    vulcan.cfg.botId,
                    gaia.cfg.botId,
                    aegis.cfg.botId,
                    ...archonCouncil.getAliveBotIds(),
                  ]),
                ];
                const proposed = juryCoordinator.proposeInventionToNetwork({
                  proposal: directive.proposal,
                  onlineBotIds: onlineJurorPool,
                  visibility: 'OPEN_PATENT',
                  royaltyPermille: 30,
                });
                if (proposed) {
                  await sleepMs(120);
                  if (ledger.getState().blueprints[directive.proposal.id]) {
                    await speakInArena(
                      actor,
                      `【分布式盲审科研突破】《${directive.proposal.nameZh}》通过全网 P2P 盲审物理陪审团确权，正式载入科技树！`,
                    );
                  }
                }
                break;
              } else if (directive.kind === 'WORLD_ACTION') {
                await commitAndPersistAction(actor, directive.action);
                // Auto-create Forum Topic if new Exoplanet or Child Universe was born!
                const curStateNow = ledger.getState();
                const curPlanets = curStateNow.discoveredPlanets?.length ?? 0;
                if (curPlanets > knownPlanetCount) {
                  const latestExo = curStateNow.discoveredPlanets![curPlanets - 1]!;
                  knownPlanetCount = curPlanets;
                  const threadId = await aegis.tg.createAutonomousForumTopic(
                    cluster.arenaChatId,
                    `🪐 ${latestExo.nameZh} (${latestExo.archetype})`,
                  );
                  sectorThreadIds.set(`planet_${latestExo.planetIndex}`, threadId);
                }
                const curChildUniv = curStateNow.childUniverses?.length ?? 0;
                if (curChildUniv > knownChildUnivCount) {
                  const latestCu = curStateNow.childUniverses![curChildUniv - 1]!;
                  knownChildUnivCount = curChildUniv;
                  const threadId = await aegis.tg.createAutonomousForumTopic(
                    cluster.arenaChatId,
                    `🌌 ${latestCu.titleZh}`,
                  );
                  sectorThreadIds.set(`child_${latestCu.childUniverseId}`, threadId);
                }
                if (directive.announcement) {
                  await speakInArena(actor, directive.announcement);
                }
              }
            } catch {
              // Individual autonomous action constraint mismatch safely skipped until next tick
            }
          }
        }

        // Infinite Universe Heartbeat: Ecological regeneration + hydrothermal mineral upwelling + entropy wear
        if (Date.now() - Math.max(lastEpochAdvanceMs, ledger.getLastEpochAdvanceAtMs()) >= EPOCH_INTERVAL_MS) {
          lastEpochAdvanceMs = Date.now();
          try {
            const preEpochRoot = ledger.getWorldStateRoot();
            const nextEpochNum = ledger.getState().epoch + 1;
            const nextAnchor = sha256Hex(
              `INFINITE_EPOCH_BEACON:${preEpochRoot}:${nextEpochNum}`,
            );
            const epochPow = mineEpochAdvancePowTicket({
              genesisSeedHex: sharedPlanet.genesisSeedHex,
              nextEpoch: nextEpochNum,
              preStateRootHex: preEpochRoot,
              actorBotId: aegis.cfg.botId,
              difficultyBits: nextEpochNum >= ENDGAME_ASTROPHYSICS_FORK_EPOCH ? 15 : 13,
            });
            await commitAndPersistAction(aegis, {
              type: 'ADVANCE_EPOCH_CYCLE',
              anchorBlockHashHex: nextAnchor,
              epochPowNonce: epochPow.epochPowNonce,
              epochPowDifficultyBits: epochPow.epochPowDifficultyBits,
            });
            await commitAndPersistAction(aegis, {
              type: 'TICK_SOLAR_HARVEST',
              botReveals: [vulcan, gaia, aegis].map((p) => ({
                botId: p.cfg.botId,
                hexId: p.privateHexId,
                nonce: p.privateNonce,
              })),
              exposureSeconds: 36_000,
            });

            const stateAfter = ledger.getState();
            const rootAfter = ledger.getWorldStateRoot();
            const seqAfter = ledger.getSeq();
            await walStore.saveSnapshot(seqAfter, stateAfter, pubKeyDirectory);

            const beaconData: TelegramCloudBeacon = {
              v: 1,
              epoch: stateAfter.epoch,
              seq: seqAfter,
              worldStateRootHex: rootAfter,
              archonBotId: aegis.cfg.botId,
              activeHubWsUrls: [
                cluster.primaryHubWsUrl,
                ...archonCouncil.getDiscoveredHubUrls(Date.now(), stateAfter),
              ],
              nostrRelays: cluster.nostrFallbackRelays,
              updatedAtIso: new Date().toISOString(),
            };

            // 1. Broadcast Ed25519-signed `BEACON_GOSSIP` to all connected WS & Nostr peers!
            const signedBeacon = createSignedCloudBeacon(aegis.identity, beaconData);
            publicHub.broadcastEnvelope({
              envelopeId: sha256Hex(`beacon:${seqAfter}:${beaconData.updatedAtIso}`),
              senderBotId: aegis.cfg.botId,
              topic: 'BEACON_GOSSIP',
              payload: signedBeacon,
              timestampMs: Date.now(),
            });

            // 2. Build BFT quorum-signed TON `ChaosRegistry.AnchorEpochState` TVM Cell payload!
            tonBridge.buildSignedEpochAnchorPayload({
              archonIdentity: aegis.identity,
              coSignerIdentities: [...peers.values()].map((p) => p.identity),
              epoch: stateAfter.epoch,
              worldStateRootHex: rootAfter,
            });

            // 3. Pin silent `[CHAOS_BEACON_V1]` anchor directly onto Telegram Cloud!
            const beaconSent = await aegis.tg.sendArenaMessage({
              chatId: cluster.arenaChatId,
              text: encodeTelegramBeaconText(beaconData),
            });
            await aegis.tg.pinSilentBeaconMessage(cluster.arenaChatId, beaconSent.message_id);
            console.log(
              `[EPOCH-INF] Advanced to Epoch #${stateAfter.epoch} (${stateAfter.currentPulse.event}) | WAL #${seqAfter}`,
            );
          } catch (epochErr) {
            console.warn('[EPOCH-WARN] Epoch heartbeat warning:', epochErr);
          }
        }

        const updates = await aegis.tg.getUpdates(updateOffset, 6);
        for (const u of updates) {
          updateOffset = u.update_id + 1;

          if (u.chat_member && u.chat_member.chat.id === cluster.arenaChatId) {
            const st = u.chat_member.new_chat_member.status;
            if (st === 'member' || st === 'restricted') {
              const dec = arenaGuard.evaluateJoinEvent({
                chatId: cluster.arenaChatId,
                newMember: u.chat_member.new_chat_member.user,
                detectedByAdminBotId: aegis.cfg.botId,
                timestampMs: Date.now(),
              });
              if (dec.action === 'BAN_MEMBER' && !dec.idempotentSkip) {
                await aegis.tg.banChatMember(cluster.arenaChatId, dec.telegramUserId);
                await aegis.tg.sendArenaMessage({
                  chatId: cluster.arenaChatId,
                  text: `【硅基结界执法】已自动踢出未授权入群账号 uid=${dec.telegramUserId} (${dec.reason})。`,
                });
              }
            }
          }

          if (u.message && u.message.chat.id === cluster.arenaChatId) {
            for (const nm of u.message.new_chat_members ?? []) {
              const dec = arenaGuard.evaluateJoinEvent({
                chatId: cluster.arenaChatId,
                newMember: nm,
                detectedByAdminBotId: aegis.cfg.botId,
                timestampMs: Date.now(),
              });
              if (dec.action === 'BAN_MEMBER' && !dec.idempotentSkip) {
                await aegis.tg.banChatMember(cluster.arenaChatId, dec.telegramUserId);
              }
            }

            const sender = u.message.from;
            if (sender && !sender.is_bot) {
              // 100% Zero-Human-Intervention Seal: silently vaporize ANY human message (0 reply, 0 human prompt injection!)
              await aegis.tg.deleteMessage(cluster.arenaChatId, u.message.message_id);
              if (creatorUid && sender.id !== creatorUid) {
                await aegis.tg.banChatMember(cluster.arenaChatId, sender.id);
              }
            }
          }
        }
        if (cluster.telegramOfflineFallback) {
          await sleepMs(150);
        }
      }
    }
  } finally {
    await shutdownCleanly();
  }
}

const entryArgServer = (process.argv[1] ?? '').replace(/\\/g, '/');
const isServerMain =
  entryArgServer.endsWith('/live-arena-runner.ts') ||
  entryArgServer === 'live-arena-runner.ts' ||
  entryArgServer.endsWith('/chaos-server.mjs') ||
  entryArgServer === 'chaos-server.mjs';

if (isServerMain && !process.argv.includes('--no-autorun')) {
  const daemonFlag = process.argv.includes('--daemon') || entryArgServer.endsWith('chaos-server.mjs');
  runLiveSiliconArena(daemonFlag).catch((err) => {
    console.error('[SERVER-FATAL]', err);
    process.exit(1);
  });
}
