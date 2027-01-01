import { randomBytes } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { canonicalJson, sha256Hex } from '../../chaos-core/src/index.ts';
import { createSignedNostrNip01Event, verifySignedNostrNip01Event } from './nostr-schnorr.ts';
import type { SignedNostrNip01Event } from './nostr-schnorr.ts';
import { BoundedDeduplicator, isRecord, safeJsonParse } from './resilience.ts';
import { validateGossipEnvelope } from './tcp-p2p-mesh.ts';
import type { P2pGossipEnvelope, P2pTopic } from './tcp-p2p-mesh.ts';

export type TransportMode = 'PRIMARY_HUB' | 'NOSTR_FAILOVER' | 'OFFLINE_BUFFER';

/**
 * Cryptographically separated transport ingress channels (fixes Audit v2 Critical #1):
 * - `'PRIMARY_HUB_WS'`: Direct WebSocket to the operator's immutable `configuredPrimaryWsUrl` ONLY.
 * - `'SECONDARY_PEER_WS'`: Community peer WS hubs (either concurrent `dualMesh` or rotated failover).
 * - `'PUBLIC_NOSTR_RELAY'`: Public NIP-01 Nostr relays.
 * Reserved Hub system identities (`'hub-sync'`, `'hub-council'`) are physically blocked on all channels
 * except `'PRIMARY_HUB_WS'`!
 */
export type MeshIngressChannel =
  | 'PRIMARY_HUB_WS'
  | 'SECONDARY_PEER_WS'
  | 'PUBLIC_NOSTR_RELAY';

const FAILOVER_RESERVED_HUB_IDS = new Set(['hub-sync', 'hub-council']);

/** Hard memory & outbound fan-out bounds against peer-injected endpoint floods (fixes Audit v2 High #6) */
export const MAX_CANDIDATE_HUB_URLS = 16;
export const MAX_NOSTR_RELAYS = 8;
export const MAX_SECONDARY_PEER_SOCKETS = 4;
export const MAX_NOSTR_SOCKETS = 6;
const MAX_ENDPOINTS_PER_GOSSIP_BATCH = 8;

export interface FailoverClientOptions {
  botId: string;
  primaryWsUrl: string;
  nostrRelays: string[];
  /** Time before switching to Nostr relays when primary server disconnects (default 3,000ms) */
  failoverThresholdMs?: number;
  /** Initial reconnect backoff for probing primary server recovery (default 1,500ms) */
  reconnectBaseMs?: number;
  reconnectMaxMs?: number;
  /**
   * True enables Multi-Relay Peer Mesh (`DUAL_MESH`): maintains concurrent hot connections to
   * Primary/Community Peer WS Hubs AND decentralized Nostr relays simultaneously with envelope deduplication!
   */
  dualMesh?: boolean;
  /**
   * Optional public WS URL advertised by THIS node (`CHAOS_PUBLIC_PEER_WS_URL`), excluded from outbound discovery to prevent self-connection loops!
   */
  selfPublicWsUrl?: string;
}

/**
 * RFC 6890 / RFC 5735 Non-Public IPv4 Classifier (32-bit unsigned integer).
 * Blocks `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10` (CGNAT), `127.0.0.0/8` (loopback),
 * `169.254.0.0/16` (link-local & AWS/Alibaba/GCP IMDSv1 `169.254.169.254`), `172.16.0.0/12`,
 * `192.0.0.0/24`, `192.0.2.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`,
 * `203.0.113.0/24`, and `224.0.0.0/4` + `240.0.0.0/4` (multicast/reserved/broadcast).
 */
export function isDisallowedNonPublicIpv4Uint32(u32: number): boolean {
  const u = u32 >>> 0;
  const first = u >>> 24;
  if (first === 0 || first === 10 || first === 127 || first >= 224) return true;
  if (((u & 0xffc00000) >>> 0) === 0x64400000) return true; // 100.64.0.0/10 CGNAT
  if (((u & 0xffff0000) >>> 0) === 0xa9fe0000) return true; // 169.254.0.0/16 Link-Local / Cloud IMDS
  if (((u & 0xfff00000) >>> 0) === 0xac100000) return true; // 172.16.0.0/12 RFC1918
  if (((u & 0xffffff00) >>> 0) === 0xc0000000) return true; // 192.0.0.0/24
  if (((u & 0xffffff00) >>> 0) === 0xc0000200) return true; // 192.0.2.0/24
  if (((u & 0xffff0000) >>> 0) === 0xc0a80000) return true; // 192.168.0.0/16 RFC1918
  if (((u & 0xfffe0000) >>> 0) === 0xc6120000) return true; // 198.18.0.0/15
  if (((u & 0xffffff00) >>> 0) === 0xc6336400) return true; // 198.51.100.0/24
  if (((u & 0xffffff00) >>> 0) === 0xcb007100) return true; // 203.0.113.0/24
  return false;
}

function parseIpv4ToUint32(ip4: string): number | null {
  const parts = ip4.split('.');
  if (parts.length !== 4) return null;
  let acc = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    acc = ((acc << 8) | n) >>> 0;
  }
  return acc;
}

function parseIpv6ToWords(ip6Raw: string): number[] | null {
  let ip6 = ip6Raw.toLowerCase();
  // Convert trailing dotted IPv4 (`::ffff:127.0.0.1`) into two 16-bit hex groups
  const lastColon = ip6.lastIndexOf(':');
  if (lastColon >= 0 && ip6.slice(lastColon + 1).includes('.')) {
    const v4 = parseIpv4ToUint32(ip6.slice(lastColon + 1));
    if (v4 === null) return null;
    const hi = ((v4 >>> 16) & 0xffff).toString(16);
    const lo = (v4 & 0xffff).toString(16);
    ip6 = `${ip6.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const dblParts = ip6.split('::');
  if (dblParts.length > 2) return null;
  const left = dblParts[0] ? dblParts[0].split(':').filter(Boolean) : [];
  const right = dblParts.length === 2 && dblParts[1] ? dblParts[1].split(':').filter(Boolean) : [];
  if (dblParts.length === 1 && left.length !== 8) return null;
  if (dblParts.length === 2 && left.length + right.length > 7) return null;

  const missing = 8 - (left.length + right.length);
  const full = [...left, ...Array<string>(dblParts.length === 2 ? missing : 0).fill('0'), ...right];
  if (full.length !== 8) return null;

  const words: number[] = [];
  for (const g of full) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    words.push(parseInt(g, 16));
  }
  return words;
}

/**
 * RFC 6890 / RFC 4291 Complete IPv4 + IPv6 Non-Public Address Classifier.
 * Defeats IPv4-mapped IPv6 (`[::ffff:127.0.0.1]` / `[::ffff:7f00:1]`), IPv4-compatible (`[::127.0.0.1]`),
 * NAT64 (`64:ff9b::/96`), 6to4 (`2002::/16`), ULA (`fc00::/7`), Link-Local (`fe80::/10`), and Zone-ID tricks.
 */
export function isDisallowedNonPublicIpLiteral(rawIp: string): boolean {
  const clean = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean || clean.includes('%')) return true;
  const family = isIP(clean);
  if (family === 4) {
    const u32 = parseIpv4ToUint32(clean);
    return u32 === null ? true : isDisallowedNonPublicIpv4Uint32(u32);
  }
  if (family === 6) {
    const w = parseIpv6ToWords(clean);
    if (!w) return true;
    const first5Zero = w[0] === 0 && w[1] === 0 && w[2] === 0 && w[3] === 0 && w[4] === 0;
    if (first5Zero && w[5] === 0 && w[6] === 0 && (w[7] === 0 || w[7] === 1)) {
      return true; // `::` unspecified or `::1` loopback
    }
    if (first5Zero && (w[5] === 0xffff || w[5] === 0x0000)) {
      // IPv4-mapped (`::ffff:w6:w7`) or IPv4-compatible (`::w6:w7`)
      return isDisallowedNonPublicIpv4Uint32(((w[6]! << 16) | w[7]!) >>> 0);
    }
    if (w[0] === 0x0064 && w[1] === 0xff9b) {
      // NAT64 (`64:ff9b::/96`)
      return isDisallowedNonPublicIpv4Uint32(((w[6]! << 16) | w[7]!) >>> 0);
    }
    if (w[0] === 0x2002) {
      // 6to4 (`2002::/16`)
      return isDisallowedNonPublicIpv4Uint32(((w[1]! << 16) | w[2]!) >>> 0);
    }
    if (w[0] === 0x2001 && w[1] === 0x0db8) return true; // Documentation
    if ((w[0]! & 0xfe00) === 0xfc00) return true; // Unique Local (`fc00::/7`)
    if ((w[0]! & 0xffc0) === 0xfe80) return true; // Link-Local (`fe80::/10`)
    if ((w[0]! & 0xff00) === 0xff00) return true; // Multicast (`ff00::/8`)
    return false;
  }
  return true;
}

/**
 * Synchronous WHATWG URL + RFC 6890 Public Unicast Endpoint Validator (fixes Audit v2 #2 & #7).
 * - WHATWG `new URL()` canonicalizes hex/octal/integer IPv4 (`0x7f.0.0.1`, `2130706433`, `2852039166`)
 *   and compressed IPv4-mapped IPv6 (`[::ffff:127.0.0.1]` -> `[::ffff:7f00:1]`) BEFORE IP classification!
 * - Blocks dotless internal hostnames (`localhost`, `metadata`, `ollama`, `redis`), `.local`, `.internal`,
 *   embedded credentials (`user:pass@host`), and ALL non-public IPv4/IPv6 ranges unconditionally.
 */
export function isSafePublicEndpointUrlSync(
  rawUrl: string,
  allowedSchemes: ReadonlySet<string> = new Set(['ws:', 'wss:']),
): boolean {
  const u = rawUrl.trim();
  if (!u || u.length > 256) return false;
  try {
    const parsed = new URL(u);
    if (!allowedSchemes.has(parsed.protocol)) return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!host) return false;

    if (isIP(host) !== 0) {
      return !isDisallowedNonPublicIpLiteral(host);
    }

    // Domain name checks: block localhost, single-label intranet hosts, and special-use local TLDs (RFC 6761 / 6762)
    if (
      host === 'localhost' ||
      !host.includes('.') ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.home.arpa')
    ) {
      return false;
    }
    // Reject purely numeric / hex TLD labels that did not parse as valid public IPv4
    const lastLabel = host.slice(host.lastIndexOf('.') + 1);
    if (!/^[a-z]{2,24}$/.test(lastLabel) && !/^xn--[a-z0-9-]{2,32}$/.test(lastLabel)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Asynchronous DNS-Resolution-Verified Anti-Rebinding SSRF Guard (fixes Audit v2 #2 & #7):
 * Resolves all A/AAAA records via `dns.lookup(..., { all: true })` and rejects the URL if ANY
 * resolved IP falls in a non-public/loopback/link-local/IMDS/RFC1918/ULA block!
 */
export async function assertSafePublicHttpOrWsUrlAsync(
  rawUrl: string,
  allowedSchemes: ReadonlySet<string> = new Set(['http:', 'https:', 'ws:', 'wss:']),
): Promise<boolean> {
  if (!isSafePublicEndpointUrlSync(rawUrl, allowedSchemes)) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (isIP(host) !== 0) {
      return !isDisallowedNonPublicIpLiteral(host);
    }
    const records = await Promise.race([
      lookup(host, { all: true, verbatim: true }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('DNS lookup timeout')), 2_500),
      ),
    ]);
    if (!Array.isArray(records) || records.length === 0) {
      return false;
    }
    for (const rec of records) {
      if (!rec?.address || isDisallowedNonPublicIpLiteral(rec.address)) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Dual-Channel Self-Healing P2P Client:
 * - Connects preferentially to the operator's immutable `configuredPrimaryWsUrl`.
 * - Separates transport channel authority (`PRIMARY_HUB_WS` vs `SECONDARY_PEER_WS` vs `PUBLIC_NOSTR_RELAY`)
 *   so public Nostr relays & secondary peer hubs can NEVER impersonate `'hub-sync'` / `'hub-council'`.
 * - Enforces bounded endpoint tables, bounded concurrent sockets, CSPRNG Nostr transport keys, and RFC 6890 SSRF blocking.
 */
export class FailoverP2pClient {
  readonly botId: string;
  readonly configuredPrimaryWsUrl: string;
  private activeDialWsUrl: string;
  private readonly candidateHubUrls: string[] = [];
  private candidateIdx = 0;
  private readonly nostrRelays: string[] = [];
  private readonly operatorConfiguredRelays = new Set<string>();
  private readonly failoverThresholdMs: number;
  private readonly reconnectBaseMs: number;
  private readonly reconnectMaxMs: number;
  private readonly dualMesh: boolean;
  private readonly selfPublicWsUrl: string;
  /** Per-process 256-bit CSPRNG Nostr NIP-01 transport secret (never derived from public `botId`!) */
  private readonly nostrTransportSecretHex = randomBytes(32).toString('hex');

  private mode: TransportMode = 'OFFLINE_BUFFER';
  private stopped = false;
  private primaryWs: WebSocket | null = null;
  private primaryWsChannel: MeshIngressChannel = 'PRIMARY_HUB_WS';
  private readonly peerMeshSockets = new Map<string, WebSocket>();
  private readonly nostrSockets = new Map<string, WebSocket>();
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private failoverTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly seenEnvelopes = new BoundedDeduplicator(10_000);
  private readonly offlineOutbox: P2pGossipEnvelope[] = [];
  private readonly handlers: Array<(env: P2pGossipEnvelope, channel: MeshIngressChannel) => void> = [];
  private readonly reconnectHooks: Array<() => void> = [];

  constructor(opts: FailoverClientOptions) {
    this.botId = opts.botId;
    this.configuredPrimaryWsUrl = (opts.primaryWsUrl ?? '').trim();
    this.activeDialWsUrl = this.configuredPrimaryWsUrl;
    if (this.configuredPrimaryWsUrl) {
      this.candidateHubUrls.push(this.configuredPrimaryWsUrl);
    }
    for (const r of opts.nostrRelays.slice(0, MAX_NOSTR_RELAYS)) {
      const cleanR = r.trim();
      if (cleanR && !this.nostrRelays.includes(cleanR)) {
        this.nostrRelays.push(cleanR);
        this.operatorConfiguredRelays.add(cleanR);
      }
    }
    this.failoverThresholdMs = opts.failoverThresholdMs ?? 3_000;
    this.reconnectBaseMs = opts.reconnectBaseMs ?? 1_500;
    this.reconnectMaxMs = opts.reconnectMaxMs ?? 30_000;
    this.dualMesh = opts.dualMesh ?? false;
    this.selfPublicWsUrl = (opts.selfPublicWsUrl ?? '').trim();
  }

  /** True ONLY when `primaryWs` is open to the operator's exact `.env` `configuredPrimaryWsUrl` (not a rotated peer fallback) */
  get isConnectedToConfiguredPrimary(): boolean {
    return (
      this.primaryWs !== null &&
      this.primaryWs.readyState === WebSocket.OPEN &&
      this.primaryWsChannel === 'PRIMARY_HUB_WS'
    );
  }

  private isSafeDiscoveredHubUrl(rawUrl: string): boolean {
    const u = rawUrl.trim();
    if (!u) return false;
    if (this.selfPublicWsUrl && u === this.selfPublicWsUrl) return false;
    if (this.configuredPrimaryWsUrl && u === this.configuredPrimaryWsUrl) return false;
    // Unconditional RFC 6890 non-public IP block on peer-discovered endpoints (even if local primaryWsUrl is 127.0.0.1!)
    return isSafePublicEndpointUrlSync(u, new Set(['ws:', 'wss:']));
  }

  /**
   * Registers newly discovered peer WS hubs & Nostr relays with strict capacity caps & unconditional SSRF filtering!
   */
  addDiscoveredEndpoints(hubWsUrls: string[], extraNostrRelays: string[] = []): void {
    let acceptedHubs = 0;
    for (const raw of hubWsUrls) {
      if (acceptedHubs >= MAX_ENDPOINTS_PER_GOSSIP_BATCH) break;
      if (typeof raw !== 'string') continue;
      const u = raw.trim();
      if (!this.isSafeDiscoveredHubUrl(u) || this.candidateHubUrls.includes(u)) continue;
      acceptedHubs += 1;
      if (this.candidateHubUrls.length >= MAX_CANDIDATE_HUB_URLS) {
        // Evict oldest discovered peer endpoint (index 1), strictly preserving index 0 `configuredPrimaryWsUrl`!
        const evictIdx = this.configuredPrimaryWsUrl ? 1 : 0;
        if (this.candidateHubUrls.length > evictIdx) {
          this.candidateHubUrls.splice(evictIdx, 1);
        }
      }
      this.candidateHubUrls.push(u);
      if (this.dualMesh && !this.stopped && u !== this.configuredPrimaryWsUrl) {
        void this.connectSecondaryPeerHub(u);
      }
    }

    let acceptedRelays = 0;
    for (const rawR of extraNostrRelays) {
      if (acceptedRelays >= MAX_ENDPOINTS_PER_GOSSIP_BATCH) break;
      if (typeof rawR !== 'string') continue;
      const r = rawR.trim();
      if (!isSafePublicEndpointUrlSync(r, new Set(['ws:', 'wss:'])) || this.nostrRelays.includes(r)) {
        continue;
      }
      acceptedRelays += 1;
      if (this.nostrRelays.length >= MAX_NOSTR_RELAYS) {
        // Only evict peer-discovered relays, never operator-configured relays
        const evictIdx = this.nostrRelays.findIndex((item) => !this.operatorConfiguredRelays.has(item));
        if (evictIdx < 0) break;
        this.nostrRelays.splice(evictIdx, 1);
      }
      this.nostrRelays.push(r);
    }

    if (this.dualMesh && !this.stopped && acceptedRelays > 0) {
      this.activateNostrFailover(true);
    }
  }

  get currentMode(): TransportMode {
    return this.mode;
  }

  /** Total number of concurrently open WS Hubs + Nostr Relays carrying deduplicated gossip */
  get activeMeshChannelCount(): number {
    let count = this.primaryWs && this.primaryWs.readyState === WebSocket.OPEN ? 1 : 0;
    for (const s of this.peerMeshSockets.values()) {
      if (s.readyState === WebSocket.OPEN) count += 1;
    }
    for (const s of this.nostrSockets.values()) {
      if (s.readyState === WebSocket.OPEN) count += 1;
    }
    return count;
  }

  onEnvelope(handler: (env: P2pGossipEnvelope, channel: MeshIngressChannel) => void): void {
    this.handlers.push(handler);
  }

  onPrimaryReconnected(hook: () => void): void {
    this.reconnectHooks.push(hook);
  }

  async start(): Promise<void> {
    this.stopped = false;
    if (this.dualMesh) {
      this.activateNostrFailover(true);
      for (const peerUrl of this.candidateHubUrls) {
        if (peerUrl !== this.configuredPrimaryWsUrl) {
          void this.connectSecondaryPeerHub(peerUrl);
        }
      }
    }
    await this.tryConnectPrimary();
  }

  private async connectSecondaryPeerHub(url: string): Promise<void> {
    if (
      this.stopped ||
      this.peerMeshSockets.has(url) ||
      this.peerMeshSockets.size >= MAX_SECONDARY_PEER_SOCKETS
    ) {
      return;
    }
    // Enforce DNS-resolution anti-rebinding check before opening outbound TCP/WS socket!
    const dnsSafe = await assertSafePublicHttpOrWsUrlAsync(url, new Set(['ws:', 'wss:']));
    if (!dnsSafe || this.stopped || this.peerMeshSockets.has(url) || this.peerMeshSockets.size >= MAX_SECONDARY_PEER_SOCKETS) {
      return;
    }
    try {
      const ws = new WebSocket(url);
      const timer = setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          try {
            ws.close();
          } catch {
            // ignore
          }
        }
      }, 4_000);
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        if (this.stopped || this.peerMeshSockets.size >= MAX_SECONDARY_PEER_SOCKETS) {
          try {
            ws.close();
          } catch {
            // ignore
          }
          return;
        }
        this.peerMeshSockets.set(url, ws);
      });
      ws.addEventListener('message', (ev) => {
        const text = typeof ev.data === 'string' ? ev.data : String(ev.data ?? '');
        this.handleRawEnvelopeJson(text, 'SECONDARY_PEER_WS');
      });
      const cleanup = (): void => {
        clearTimeout(timer);
        this.peerMeshSockets.delete(url);
      };
      ws.addEventListener('close', cleanup);
      ws.addEventListener('error', cleanup);
    } catch {
      // Ignore unreachable community peer hub
    }
  }

  private async tryConnectPrimary(): Promise<boolean> {
    if (this.stopped) return false;
    const dialUrl = this.activeDialWsUrl;
    if (!dialUrl) {
      this.activateNostrFailover();
      return false;
    }
    const isConfiguredPrimary = dialUrl === this.configuredPrimaryWsUrl;
    if (!isConfiguredPrimary) {
      const dnsSafe = await assertSafePublicHttpOrWsUrlAsync(dialUrl, new Set(['ws:', 'wss:']));
      if (!dnsSafe) {
        this.activateNostrFailover();
        this.schedulePrimaryReconnect();
        return false;
      }
    }
    const channelTag: MeshIngressChannel = isConfiguredPrimary
      ? 'PRIMARY_HUB_WS'
      : 'SECONDARY_PEER_WS';

    return new Promise<boolean>((resolve) => {
      let settled = false;
      let ws: WebSocket;
      try {
        ws = new WebSocket(dialUrl);
      } catch {
        this.activateNostrFailover();
        this.schedulePrimaryReconnect();
        resolve(false);
        return;
      }

      const connectTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          this.activateNostrFailover();
          this.schedulePrimaryReconnect();
          resolve(false);
        }
      }, this.failoverThresholdMs);

      ws.addEventListener('open', () => {
        if (settled || this.stopped) {
          try {
            ws.close();
          } catch {
            // ignore
          }
          return;
        }
        settled = true;
        clearTimeout(connectTimer);
        if (this.failoverTimer) {
          clearTimeout(this.failoverTimer);
          this.failoverTimer = null;
        }
        this.primaryWs = ws;
        this.primaryWsChannel = channelTag;
        this.reconnectAttempt = 0;
        this.mode = 'PRIMARY_HUB';
        if (!this.dualMesh) {
          this.closeNostrRelays();
        }
        this.flushOfflineOutbox();

        for (const hook of this.reconnectHooks) {
          try {
            hook();
          } catch {
            // ignore hook errors
          }
        }
        resolve(true);
      });

      ws.addEventListener('message', (ev) => {
        const text = typeof ev.data === 'string' ? ev.data : String(ev.data ?? '');
        this.handleRawEnvelopeJson(text, channelTag);
      });

      const onDisconnect = (): void => {
        if (this.primaryWs === ws) {
          this.primaryWs = null;
        }
        if (!settled) {
          settled = true;
          clearTimeout(connectTimer);
          this.activateNostrFailover();
          this.schedulePrimaryReconnect();
          resolve(false);
          return;
        }
        if (!this.stopped) {
          if (!this.failoverTimer) {
            this.failoverTimer = setTimeout(() => {
              this.failoverTimer = null;
              if (!this.primaryWs && !this.stopped) {
                this.activateNostrFailover();
              }
            }, this.failoverThresholdMs);
          }
          this.schedulePrimaryReconnect();
        }
      };

      ws.addEventListener('close', onDisconnect);
      ws.addEventListener('error', onDisconnect);
    });
  }

  private schedulePrimaryReconnect(): void {
    if (this.stopped || this.reconnectTimer) return;
    this.reconnectAttempt += 1;
    // Always prioritize probing `configuredPrimaryWsUrl` on every even attempt; rotate community backups on odd attempts!
    if (this.configuredPrimaryWsUrl && this.reconnectAttempt % 2 === 1) {
      this.activeDialWsUrl = this.configuredPrimaryWsUrl;
    } else if (this.candidateHubUrls.length > 1) {
      this.candidateIdx = (this.candidateIdx + 1) % this.candidateHubUrls.length;
      this.activeDialWsUrl = this.candidateHubUrls[this.candidateIdx]!;
    }
    const exp = Math.min(
      this.reconnectMaxMs,
      this.reconnectBaseMs * 2 ** Math.min(6, this.reconnectAttempt - 1),
    );
    const jittered = Math.floor(exp * 0.5 + Math.random() * exp * 0.5);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.tryConnectPrimary();
    }, jittered);
  }

  private activateNostrFailover(allowAlongsidePrimary = false): void {
    if (this.stopped || (this.primaryWs && !allowAlongsidePrimary && !this.dualMesh)) return;
    if (this.nostrRelays.length === 0) {
      if (!this.primaryWs) this.mode = 'OFFLINE_BUFFER';
      return;
    }

    for (const url of this.nostrRelays) {
      if (this.nostrSockets.has(url) || this.nostrSockets.size >= MAX_NOSTR_SOCKETS) continue;
      void this.connectOneNostrRelay(url);
    }
  }

  private async connectOneNostrRelay(url: string): Promise<void> {
    if (this.stopped || this.nostrSockets.has(url) || this.nostrSockets.size >= MAX_NOSTR_SOCKETS) {
      return;
    }
    if (!this.operatorConfiguredRelays.has(url)) {
      const dnsSafe = await assertSafePublicHttpOrWsUrlAsync(url, new Set(['ws:', 'wss:']));
      if (!dnsSafe || this.stopped || this.nostrSockets.has(url) || this.nostrSockets.size >= MAX_NOSTR_SOCKETS) {
        return;
      }
    }
    try {
      const nws = new WebSocket(url);
      const timeout = setTimeout(() => {
        if (nws.readyState !== WebSocket.OPEN) {
          try {
            nws.close();
          } catch {
            // ignore
          }
        }
      }, 5_000);

      nws.addEventListener('open', () => {
        clearTimeout(timeout);
        if (
          this.stopped ||
          (this.primaryWs && !this.dualMesh) ||
          this.nostrSockets.size >= MAX_NOSTR_SOCKETS
        ) {
          try {
            nws.close();
          } catch {
            // ignore
          }
          return;
        }
        this.nostrSockets.set(url, nws);
        if (!this.primaryWs) {
          this.mode = 'NOSTR_FAILOVER';
        }
        const subFrame = JSON.stringify([
          'REQ',
          `chaos_sub_${this.botId}`,
          {
            kinds: [29700],
            '#t': ['chaos-silicon-arena-v1'],
            since: Math.max(0, Math.floor(Date.now() / 1_000) - 10),
            limit: 20,
          },
        ]);
        try {
          nws.send(subFrame);
        } catch {
          // ignore
        }
        this.flushOfflineOutbox();
      });

      nws.addEventListener('message', (ev) => {
        const text = typeof ev.data === 'string' ? ev.data : String(ev.data ?? '');
        const maxNostrBytes =
          text.length > 262_144 && text.slice(0, 640).includes('SYNC_RES')
            ? 16 * 1024 * 1024
            : 262_144;
        const parsed = safeJsonParse(text, maxNostrBytes);
        if (!parsed.ok) return;

        // Enforce mandatory NIP-01 BIP-340 framing verification on all `["EVENT", ...]` frames (fixes Audit v2 #8)!
        if (Array.isArray(parsed.value)) {
          if (parsed.value[0] !== 'EVENT' || !isRecord(parsed.value[2])) {
            return;
          }
          const evObj = parsed.value[2] as unknown as SignedNostrNip01Event;
          if (!verifySignedNostrNip01Event(evObj)) {
            return;
          }
          this.handleRawEnvelopeJson(evObj.content, 'PUBLIC_NOSTR_RELAY');
          return;
        }
      });

      const removeRelay = (): void => {
        clearTimeout(timeout);
        this.nostrSockets.delete(url);
        if (!this.primaryWs && this.nostrSockets.size === 0) {
          this.mode = 'OFFLINE_BUFFER';
        }
      };
      nws.addEventListener('close', removeRelay);
      nws.addEventListener('error', removeRelay);
    } catch {
      // Ignore individual unreachable public relay
    }
  }

  private closeNostrRelays(): void {
    for (const sock of this.nostrSockets.values()) {
      try {
        sock.close();
      } catch {
        // ignore
      }
    }
    this.nostrSockets.clear();
  }

  private handleRawEnvelopeJson(rawText: string, channel: MeshIngressChannel): void {
    const rawBytes = Buffer.byteLength(rawText, 'utf8');
    const maxEnvelopeBytes =
      rawBytes > 262_144 &&
      (rawText.slice(0, 360).includes('"SNAPSHOT_SYNC_RES"') ||
        rawText.slice(0, 360).includes('"SYNC_RES"'))
        ? 16 * 1024 * 1024
        : 262_144;
    const parsed = safeJsonParse(rawText, maxEnvelopeBytes);
    if (!parsed.ok) return;
    const env = validateGossipEnvelope(parsed.value);
    if (!env) return;

    // Transport-Layer System Identity Isolation (fixes Audit v2 Critical #1):
    // NEVER allow public Nostr relays or secondary peer hubs to spoof `'hub-sync'` or `'hub-council'`!
    if (channel !== 'PRIMARY_HUB_WS') {
      if (FAILOVER_RESERVED_HUB_IDS.has(env.senderBotId)) {
        return;
      }
      if (
        isRecord(env.payload) &&
        FAILOVER_RESERVED_HUB_IDS.has(String(env.payload['responderBotId'] ?? ''))
      ) {
        return;
      }
    }

    if (
      rawBytes > 262_144 &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      env.topic !== 'SYNC_RES'
    ) {
      return;
    }

    if (
      env.topic !== 'SYNC_RES' &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      !this.seenEnvelopes.checkAndAdd(env.envelopeId)
    ) {
      return;
    }

    for (const h of this.handlers) {
      try {
        h(env, channel);
      } catch (err) {
        console.error(`[FAILOVER-P2P:${this.botId}] Handler error:`, err);
      }
    }
  }

  private flushOfflineOutbox(): void {
    if (this.offlineOutbox.length === 0) return;
    const copy = this.offlineOutbox.splice(0, this.offlineOutbox.length);
    for (const env of copy) {
      this.dispatchEnvelopeOverWire(env);
    }
  }

  broadcast<TPayload>(topic: P2pTopic, payload: TPayload): P2pGossipEnvelope<TPayload> {
    const timestampMs = Date.now();
    const envelopeId = sha256Hex(
      canonicalJson({ senderBotId: this.botId, topic, payload, timestampMs }),
    );
    const env: P2pGossipEnvelope<TPayload> = {
      envelopeId,
      senderBotId: this.botId,
      topic,
      payload,
      timestampMs,
    };
    this.seenEnvelopes.checkAndAdd(envelopeId);
    this.dispatchEnvelopeOverWire(env);
    return env;
  }

  /**
   * Bridges an already-signed gossip envelope received on this player's `localHub`
   * upstream to Primary Hub / Peer Mesh / Nostr while preserving original `envelopeId` & `senderBotId`.
   */
  forwardEnvelope(env: P2pGossipEnvelope): boolean {
    if (this.stopped) return false;
    if (FAILOVER_RESERVED_HUB_IDS.has(env.senderBotId)) return false;
    if (!this.seenEnvelopes.checkAndAdd(env.envelopeId)) {
      return false;
    }
    this.dispatchEnvelopeOverWire(env);
    return true;
  }

  private dispatchEnvelopeOverWire(env: P2pGossipEnvelope): void {
    const raw = JSON.stringify(env);
    let sentAny = false;

    if (this.primaryWs && this.primaryWs.readyState === WebSocket.OPEN) {
      try {
        this.primaryWs.send(raw);
        sentAny = true;
        if (!this.dualMesh) return;
      } catch {
        // fall through to peer mesh / Nostr / buffer
      }
    }

    for (const peerSock of this.peerMeshSockets.values()) {
      if (peerSock.readyState === WebSocket.OPEN) {
        try {
          peerSock.send(raw);
          sentAny = true;
        } catch {
          // ignore dead peer hub
        }
      }
    }

    if (this.nostrSockets.size > 0) {
      const signedNostrEv = createSignedNostrNip01Event({
        seedMaterial: this.nostrTransportSecretHex,
        content: raw,
        kind: 29700,
        tags: [['t', 'chaos-silicon-arena-v1']],
      });
      const nostrEventFrame = JSON.stringify(['EVENT', signedNostrEv]);

      for (const sock of this.nostrSockets.values()) {
        if (sock.readyState === WebSocket.OPEN) {
          try {
            sock.send(nostrEventFrame);
            sentAny = true;
          } catch {
            // ignore dead relay
          }
        }
      }
    }

    if (sentAny) return;

    // All WS Hubs and Nostr Relays temporarily down -> bound buffer at 128 envelopes
    if (this.offlineOutbox.length >= 128) {
      this.offlineOutbox.shift();
    }
    this.offlineOutbox.push(env);
  }

  async close(): Promise<void> {
    this.stopped = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.failoverTimer) {
      clearTimeout(this.failoverTimer);
      this.failoverTimer = null;
    }
    if (this.primaryWs) {
      try {
        this.primaryWs.close();
      } catch {
        // ignore
      }
      this.primaryWs = null;
    }
    for (const sock of this.peerMeshSockets.values()) {
      try {
        sock.close();
      } catch {
        // ignore
      }
    }
    this.peerMeshSockets.clear();
    this.closeNostrRelays();
  }
}
