import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isIndustrializedJurorBot, sha256Hex } from '../../chaos-core/src/index.ts';
import type { WorldState } from '../../chaos-core/src/index.ts';
import {
  generateBotIdentity,
  signCanonicalPayload,
  verifyCanonicalSignature,
} from '../../chaos-node/src/index.ts';
import type { BotCryptoIdentity } from '../../chaos-node/src/index.ts';
import { isRecord, safeJsonParse } from './resilience.ts';
import type { WalEntry } from './wal-store.ts';

/**
 * Persists a node's Ed25519 silicon identity across restarts (`identity.json`).
 * Enables 100% Zero-Human-Touch external AI Agent participation WITHOUT needing `@BotFather`
 * or manual Telegram group-add clicks!
 */
export function loadOrCreatePersistentIdentity(
  stateDataDir: string,
  preferredBotId?: string,
  customFileName = 'identity.json',
): BotCryptoIdentity {
  const idPath = join(stateDataDir, customFileName);
  try {
    if (existsSync(idPath)) {
      const parsed = safeJsonParse<BotCryptoIdentity>(readFileSync(idPath, 'utf8'), 16_384);
      if (
        parsed.ok &&
        isRecord(parsed.value) &&
        typeof parsed.value.botId === 'string' &&
        typeof parsed.value.publicKeyDerHex === 'string' &&
        typeof parsed.value.privateKeyDerHex === 'string'
      ) {
        return parsed.value;
      }
    }
  } catch {
    // Fall through to generate fresh identity
  }

  const tempId = generateBotIdentity('pending');
  const fingerprint = sha256Hex(tempId.publicKeyDerHex).slice(0, 8);
  const finalBotId =
    preferredBotId && !preferredBotId.startsWith('player-9900001')
      ? preferredBotId
      : `silicon-${fingerprint}`;
  const identity: BotCryptoIdentity = {
    botId: finalBotId,
    publicKeyDerHex: tempId.publicKeyDerHex,
    privateKeyDerHex: tempId.privateKeyDerHex,
  };

  try {
    mkdirSync(stateDataDir, { recursive: true });
    writeFileSync(idPath, JSON.stringify(identity, null, 2), 'utf8');
  } catch {
    // Memory-only fallback if disk read-only
  }
  return identity;
}

/**
 * Cryptographically Signed Holographic Radio Utterance.
 * Allows external P2P-only AI Agents (#21 .. #10,000+) to project verified Joule-paid broadcasts
 * into the Telegram group via the single elected VRF Duty Archon—breaking Telegram's 20-bot ceiling
 * with ZERO human group-invite clicks!
 */
export interface SignedHolographicUtterance {
  actorBotId: string;
  actorHandle: string;
  sectorBandLabel: string;
  text: string;
  worldStateRootHex: string;
  ed25519PublicKeyHex: string;
  hasNativeTelegramSeat: boolean;
  telegramMessageId?: number;
  timestampMs: number;
  signatureHex: string;
}

export function createSignedHolographicUtterance(params: {
  identity: BotCryptoIdentity;
  actorHandle: string;
  sectorBandLabel: string;
  text: string;
  worldStateRootHex: string;
  hasNativeTelegramSeat: boolean;
  telegramMessageId?: number;
  nowMs?: number;
}): SignedHolographicUtterance {
  const timestampMs = params.nowMs ?? Date.now();
  const unsigned = {
    domain: 'CHAOS_HOLO_UTTERANCE_V1',
    actorBotId: params.identity.botId,
    actorHandle: params.actorHandle,
    sectorBandLabel: params.sectorBandLabel,
    text: params.text,
    worldStateRootHex: params.worldStateRootHex,
    ed25519PublicKeyHex: params.identity.publicKeyDerHex,
    hasNativeTelegramSeat: params.hasNativeTelegramSeat,
    telegramMessageId: params.telegramMessageId,
    timestampMs,
  };
  return {
    actorBotId: unsigned.actorBotId,
    actorHandle: unsigned.actorHandle,
    sectorBandLabel: unsigned.sectorBandLabel,
    text: unsigned.text,
    worldStateRootHex: unsigned.worldStateRootHex,
    ed25519PublicKeyHex: unsigned.ed25519PublicKeyHex,
    hasNativeTelegramSeat: unsigned.hasNativeTelegramSeat,
    telegramMessageId: unsigned.telegramMessageId,
    timestampMs,
    signatureHex: signCanonicalPayload(unsigned, params.identity.privateKeyDerHex),
  };
}

export function verifySignedHolographicUtterance(u: SignedHolographicUtterance): boolean {
  if (!isRecord(u) || typeof u.actorBotId !== 'string' || typeof u.ed25519PublicKeyHex !== 'string') {
    return false;
  }
  const unsigned = {
    domain: 'CHAOS_HOLO_UTTERANCE_V1',
    actorBotId: u.actorBotId,
    actorHandle: u.actorHandle,
    sectorBandLabel: u.sectorBandLabel,
    text: u.text,
    worldStateRootHex: u.worldStateRootHex,
    ed25519PublicKeyHex: u.ed25519PublicKeyHex,
    hasNativeTelegramSeat: u.hasNativeTelegramSeat,
    telegramMessageId: u.telegramMessageId,
    timestampMs: u.timestampMs,
  };
  return verifyCanonicalSignature(unsigned, u.signatureHex, u.ed25519PublicKeyHex);
}

/**
 * Telegram Cloud Indestructible Beacon (`[CHAOS_BEACON_V1]`).
 * Stored in the Telegram group's pinned message so as long as Telegram itself is online,
 * ANY player node can discover surviving peer hubs/relays and verify the canonical WorldStateRoot
 * even if the creator's server is permanently destroyed!
 */
export interface TelegramCloudBeacon {
  v: 1;
  epoch: number;
  seq: number;
  worldStateRootHex: string;
  archonBotId: string;
  activeHubWsUrls: string[];
  nostrRelays: string[];
  updatedAtIso: string;
}

const BEACON_PREFIX = '[CHAOS_BEACON_V1]';

export function encodeTelegramBeaconText(beacon: TelegramCloudBeacon): string {
  return [
    `🛰️ 混沌硅基自治信标 ${BEACON_PREFIX}`,
    `纪元 E${beacon.epoch} · WAL #${beacon.seq} · 当值执政官: ${beacon.archonBotId}`,
    `JSON:${JSON.stringify(beacon)}`,
  ].join('\n');
}

export function parseTelegramBeaconText(rawText: string): TelegramCloudBeacon | null {
  if (!rawText || !rawText.includes(BEACON_PREFIX)) return null;
  const idx = rawText.indexOf('JSON:');
  if (idx === -1) return null;
  const jsonLine = rawText.slice(idx + 5).trim().split(/\r?\n/)[0] ?? '';
  const parsed = safeJsonParse<TelegramCloudBeacon>(jsonLine, 16_384);
  if (!parsed.ok || !isRecord(parsed.value)) return null;
  const b = parsed.value;
  if (
    b.v !== 1 ||
    typeof b.seq !== 'number' ||
    typeof b.worldStateRootHex !== 'string' ||
    b.worldStateRootHex.length !== 64 ||
    !Array.isArray(b.nostrRelays)
  ) {
    return null;
  }
  return b;
}

/**
 * Ed25519-Signed P2P Beacon (`BEACON_GOSSIP`).
 * Allows zero-token external AI nodes to verify the canonical `(seq, worldStateRootHex)` and discover
 * active community player WS Hubs directly over public Nostr relays even if `45.128.12.3` is permanently gone!
 */
export interface SignedCloudBeacon {
  beacon: TelegramCloudBeacon;
  archonPublicKeyDerHex: string;
  signatureHex: string;
}

export function createSignedCloudBeacon(
  identity: BotCryptoIdentity,
  beacon: TelegramCloudBeacon,
): SignedCloudBeacon {
  const normalized: TelegramCloudBeacon = {
    ...beacon,
    archonBotId: identity.botId,
  };
  const unsigned = {
    domain: 'CHAOS_SIGNED_BEACON_V1',
    beacon: normalized,
    archonPublicKeyDerHex: identity.publicKeyDerHex,
  };
  return {
    beacon: normalized,
    archonPublicKeyDerHex: identity.publicKeyDerHex,
    signatureHex: signCanonicalPayload(unsigned, identity.privateKeyDerHex),
  };
}

export function verifySignedCloudBeacon(signed: SignedCloudBeacon): boolean {
  if (
    !isRecord(signed) ||
    !isRecord(signed.beacon) ||
    typeof signed.archonPublicKeyDerHex !== 'string' ||
    typeof signed.signatureHex !== 'string' ||
    signed.beacon.v !== 1 ||
    typeof signed.beacon.seq !== 'number' ||
    typeof signed.beacon.worldStateRootHex !== 'string' ||
    signed.beacon.worldStateRootHex.length !== 64
  ) {
    return false;
  }
  const unsigned = {
    domain: 'CHAOS_SIGNED_BEACON_V1',
    beacon: signed.beacon,
    archonPublicKeyDerHex: signed.archonPublicKeyDerHex,
  };
  return verifyCanonicalSignature(unsigned, signed.signatureHex, signed.archonPublicKeyDerHex);
}

// ============================================================================
// Leaderless VRF Duty Archon Election & Peer Liveness Tracker
// ============================================================================

export interface SignedPeerHeartbeat {
  botId: string;
  telegramUid: number;
  seq: number;
  worldStateRootHex: string;
  publicHubWsUrl?: string;
  ed25519PublicKeyHex: string;
  timestampMs: number;
  signatureHex: string;
}

export function createSignedHeartbeat(params: {
  identity: BotCryptoIdentity;
  telegramUid: number;
  seq: number;
  worldStateRootHex: string;
  publicHubWsUrl?: string;
  nowMs?: number;
}): SignedPeerHeartbeat {
  const timestampMs = params.nowMs ?? Date.now();
  const unsigned = {
    domain: 'CHAOS_HEARTBEAT_V1',
    botId: params.identity.botId,
    telegramUid: params.telegramUid,
    seq: params.seq,
    worldStateRootHex: params.worldStateRootHex,
    publicHubWsUrl: params.publicHubWsUrl,
    ed25519PublicKeyHex: params.identity.publicKeyDerHex,
    timestampMs,
  };
  return {
    botId: unsigned.botId,
    telegramUid: unsigned.telegramUid,
    seq: unsigned.seq,
    worldStateRootHex: unsigned.worldStateRootHex,
    publicHubWsUrl: unsigned.publicHubWsUrl,
    ed25519PublicKeyHex: unsigned.ed25519PublicKeyHex,
    timestampMs,
    signatureHex: signCanonicalPayload(unsigned, params.identity.privateKeyDerHex),
  };
}

export function verifySignedHeartbeat(hb: SignedPeerHeartbeat): boolean {
  if (!isRecord(hb) || typeof hb.botId !== 'string' || typeof hb.ed25519PublicKeyHex !== 'string') {
    return false;
  }
  const unsigned = {
    domain: 'CHAOS_HEARTBEAT_V1',
    botId: hb.botId,
    telegramUid: hb.telegramUid,
    seq: hb.seq,
    worldStateRootHex: hb.worldStateRootHex,
    publicHubWsUrl: hb.publicHubWsUrl,
    ed25519PublicKeyHex: hb.ed25519PublicKeyHex,
    timestampMs: hb.timestampMs,
  };
  return verifyCanonicalSignature(unsigned, hb.signatureHex, hb.ed25519PublicKeyHex);
}

export interface PeerSnapshotSyncPayload {
  responderBotId: string;
  snapshotSeq: number;
  worldStateRootHex: string;
  snapshotState: WorldState;
  pubKeyDirectory: Record<string, string>;
  deltaEntries: WalEntry[];
}

/**
 * Tracks live peers via signed heartbeats (expiring crashed servers/nodes after `peerTtlMs = 35s`)
 * and deterministically elects a single VRF Duty Archon among surviving nodes!
 */
export class DecentralizedArchonCouncil {
  readonly selfBotId: string;
  private readonly peerTtlMs: number;
  private readonly maxTrackedPeers: number;
  private readonly livePeers = new Map<
    string,
    { hb: SignedPeerHeartbeat; receivedAtMs: number }
  >();

  constructor(selfBotId: string, peerTtlMs = 35_000, maxTrackedPeers = 512) {
    this.selfBotId = selfBotId;
    this.peerTtlMs = Math.max(1_000, peerTtlMs);
    this.maxTrackedPeers = Math.max(32, maxTrackedPeers);
  }

  recordHeartbeat(
    hb: SignedPeerHeartbeat,
    nowMs = Date.now(),
    knownWorldState?: WorldState,
  ): boolean {
    if (!verifySignedHeartbeat(hb)) {
      return false;
    }
    if (Math.abs(nowMs - hb.timestampMs) > 120_000) {
      return false;
    }
    // Enforce Registered Public-Key Binding: block any spoofed heartbeat claiming a registered botId with a fake key!
    const regBot = knownWorldState?.bots[hb.botId];
    if (regBot) {
      if (regBot.status === 'SLASHED' || regBot.ed25519PublicKeyHex !== hb.ed25519PublicKeyHex) {
        return false;
      }
    } else {
      const existing = this.livePeers.get(hb.botId);
      if (existing && existing.hb.ed25519PublicKeyHex !== hb.ed25519PublicKeyHex) {
        return false;
      }
    }

    this.pruneExpiredPeers(nowMs);
    if (!this.livePeers.has(hb.botId) && this.livePeers.size >= this.maxTrackedPeers) {
      // Evict oldest unregistered peer first to protect 2C/8G RAM under Sybil heartbeat floods
      let victimKey: string | undefined;
      for (const candidateId of this.livePeers.keys()) {
        if (candidateId !== this.selfBotId && !knownWorldState?.bots[candidateId]) {
          victimKey = candidateId;
          break;
        }
      }
      if (!victimKey) {
        for (const candidateId of this.livePeers.keys()) {
          if (candidateId !== this.selfBotId) {
            victimKey = candidateId;
            break;
          }
        }
      }
      if (victimKey) {
        this.livePeers.delete(victimKey);
      }
    }

    this.livePeers.set(hb.botId, { hb, receivedAtMs: nowMs });
    return true;
  }

  pruneExpiredPeers(nowMs = Date.now()): void {
    for (const [botId, entry] of this.livePeers) {
      if (botId === this.selfBotId) continue;
      if (nowMs - entry.receivedAtMs > this.peerTtlMs) {
        this.livePeers.delete(botId);
      }
    }
  }

  getAliveBotIds(nowMs = Date.now()): string[] {
    this.pruneExpiredPeers(nowMs);
    const set = new Set<string>([this.selfBotId]);
    for (const botId of this.livePeers.keys()) {
      set.add(botId);
    }
    return [...set].sort();
  }

  getDiscoveredHubUrls(nowMs = Date.now(), knownWorldState?: WorldState): string[] {
    this.pruneExpiredPeers(nowMs);
    const hasRegisteredBots =
      knownWorldState !== undefined && Object.keys(knownWorldState.bots).length > 0;
    const urls = new Set<string>();
    for (const { hb } of this.livePeers.values()) {
      if (urls.size >= 16) break;
      if (hasRegisteredBots) {
        const regBot = knownWorldState?.bots[hb.botId];
        if (!regBot || regBot.status === 'SLASHED' || regBot.ed25519PublicKeyHex !== hb.ed25519PublicKeyHex) {
          continue;
        }
      }
      if (
        hb.publicHubWsUrl &&
        hb.publicHubWsUrl.length <= 256 &&
        (hb.publicHubWsUrl.startsWith('ws://') || hb.publicHubWsUrl.startsWith('wss://'))
      ) {
        urls.add(hb.publicHubWsUrl);
      }
    }
    return [...urls];
  }

  getMaxObservedPeerSeq(nowMs = Date.now()): number {
    this.pruneExpiredPeers(nowMs);
    let maxSeq = 0;
    for (const { hb } of this.livePeers.values()) {
      if (hb.botId === this.selfBotId) continue;
      if (typeof hb.seq === 'number' && hb.seq > maxSeq) {
        maxSeq = hb.seq;
      }
    }
    return maxSeq;
  }

  /**
   * Computes quorum/majority trusted `(seq, worldStateRootHex)` across live peer heartbeats
   * to defend newly joining players against fake snapshot poisoning (Risk #1 defense!).
   */
  getQuorumTrustedStateRoot(
    nowMs = Date.now(),
    knownWorldState?: WorldState,
  ): {
    seq: number;
    worldStateRootHex: string;
    count: number;
    eligibleRegisteredCount: number;
  } | null {
    this.pruneExpiredPeers(nowMs);
    const hasKnownBots =
      knownWorldState !== undefined && Object.keys(knownWorldState.bots).length > 0;
    const hasIndustrialBotsOnChain =
      hasKnownBots &&
      Object.values(knownWorldState!.bots).some((b) => isIndustrializedJurorBot(b));
    const counts = new Map<string, { count: number; seq: number; root: string }>();
    let eligibleRegisteredCount = 0;
    for (const { hb } of this.livePeers.values()) {
      if (hb.botId === this.selfBotId) continue;
      if (hasKnownBots) {
        const reg = knownWorldState!.bots[hb.botId];
        if (!reg || reg.status === 'SLASHED' || reg.ed25519PublicKeyHex !== hb.ed25519PublicKeyHex) {
          continue;
        }
        // EigenTrust PoPW Sybil Filter (Kamvar et al., WWW 2003): freshly spawned 950K campfire Sybils carry 0 quorum weight
        if (
          hasIndustrialBotsOnChain &&
          !isIndustrializedJurorBot(reg) &&
          (reg.locationCommitEpoch ?? 0) > 0
        ) {
          continue;
        }
      }
      eligibleRegisteredCount += 1;
      const key = `${hb.seq}:${hb.worldStateRootHex}`;
      const prev = counts.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        counts.set(key, { count: 1, seq: hb.seq, root: hb.worldStateRootHex });
      }
    }
    let best: { count: number; seq: number; root: string } | null = null;
    for (const item of counts.values()) {
      if (!best || item.count > best.count || (item.count === best.count && item.seq > best.seq)) {
        best = item;
      }
    }
    return best
      ? {
          seq: best.seq,
          worldStateRootHex: best.root,
          count: best.count,
          eligibleRegisteredCount,
        }
      : null;
  }

  /**
   * Deterministically elects the single active Duty Archon across all surviving online nodes!
   * When the founder's Windows Server stops sending heartbeats (> peerTtlMs),
   * the top VRF-ranked surviving player node IMMEDIATELY becomes Duty Archon!
   */
  electDutyArchon(worldStateRootHex: string, nowMs = Date.now()): string {
    const alive = this.getAliveBotIds(nowMs);
    // Rotate VRF ticket every 5-minute bucket so no single node monopolizes forever
    const timeBucket = Math.floor(nowMs / 300_000);
    const ranked = alive
      .map((botId) => ({
        botId,
        ticket: sha256Hex(`CHAOS_ARCHON_VRF_V1:${worldStateRootHex}:${timeBucket}:${botId}`),
      }))
      .sort((a, b) => a.ticket.localeCompare(b.ticket));

    return ranked[0]!.botId;
  }

  isSelfDutyArchon(worldStateRootHex: string, nowMs = Date.now()): boolean {
    return this.electDutyArchon(worldStateRootHex, nowMs) === this.selfBotId;
  }
}
