import { canonicalJson, sha256Hex } from '../../chaos-core/src/index.ts';
import { createSignedNostrNip01Event, verifySignedNostrNip01Event } from './nostr-schnorr.ts';
import type { SignedNostrNip01Event } from './nostr-schnorr.ts';
import { BoundedDeduplicator, isRecord, safeJsonParse } from './resilience.ts';
import { validateGossipEnvelope } from './tcp-p2p-mesh.ts';
import type { P2pGossipEnvelope, P2pTopic } from './tcp-p2p-mesh.ts';

export type TransportMode = 'PRIMARY_HUB' | 'NOSTR_FAILOVER' | 'OFFLINE_BUFFER';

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

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || h === 'localhost' || h === '0.0.0.0' || h === '::1' || h === '::') return true;
  if (h.startsWith('127.') || h.startsWith('10.') || h.startsWith('192.168.') || h.startsWith('169.254.')) {
    return true;
  }
  if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80:')) {
    return true;
  }
  const m172 = /^172\.(\d+)\./.exec(h);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

/**
 * Dual-Channel Self-Healing P2P Client:
 * 1. Connects preferentially to the primary Windows Server WebSocket Hub (`ws://45.128.12.3:8080/p2p`).
 * 2. If the Windows Server stops running or times out (> 3s), seamlessly activates
 *    `NOSTR_FAILOVER` across public decentralized Nostr WebSocket relays (`NIP-01` EVENT/REQ framing)
 *    so online player AI Bots NEVER stop running!
 * 3. Probes the primary Windows Server in the background with exponential backoff + full jitter;
 *    upon server recovery, reconnects and triggers `onPrimaryReconnected` for automatic WAL Catch-Up Sync!
 */
export class FailoverP2pClient {
  readonly botId: string;
  private primaryWsUrl: string;
  private readonly candidateHubUrls: string[] = [];
  private candidateIdx = 0;
  private readonly nostrRelays: string[];
  private readonly failoverThresholdMs: number;
  private readonly reconnectBaseMs: number;
  private readonly reconnectMaxMs: number;
  private readonly dualMesh: boolean;
  private readonly selfPublicWsUrl: string;

  private mode: TransportMode = 'OFFLINE_BUFFER';
  private stopped = false;
  private primaryWs: WebSocket | null = null;
  private readonly peerMeshSockets = new Map<string, WebSocket>();
  private readonly nostrSockets = new Map<string, WebSocket>();
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private failoverTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly seenEnvelopes = new BoundedDeduplicator(10_000);
  private readonly offlineOutbox: P2pGossipEnvelope[] = [];
  private readonly handlers: Array<(env: P2pGossipEnvelope) => void> = [];
  private readonly reconnectHooks: Array<() => void> = [];

  constructor(opts: FailoverClientOptions) {
    this.botId = opts.botId;
    this.primaryWsUrl = opts.primaryWsUrl;
    if (opts.primaryWsUrl) {
      this.candidateHubUrls.push(opts.primaryWsUrl);
    }
    this.nostrRelays = [...opts.nostrRelays];
    this.failoverThresholdMs = opts.failoverThresholdMs ?? 3_000;
    this.reconnectBaseMs = opts.reconnectBaseMs ?? 1_500;
    this.reconnectMaxMs = opts.reconnectMaxMs ?? 30_000;
    this.dualMesh = opts.dualMesh ?? false;
    this.selfPublicWsUrl = (opts.selfPublicWsUrl ?? '').trim();
  }

  private isSafeDiscoveredHubUrl(rawUrl: string): boolean {
    const u = rawUrl.trim();
    if (!u.startsWith('ws://') && !u.startsWith('wss://')) return false;
    if (this.selfPublicWsUrl && u === this.selfPublicWsUrl) return false;
    if (this.primaryWsUrl && u === this.primaryWsUrl) return false;
    try {
      const parsed = new URL(u);
      let primaryIsPrivate = false;
      if (this.primaryWsUrl) {
        try {
          primaryIsPrivate = isPrivateOrLoopbackHost(new URL(this.primaryWsUrl).hostname);
        } catch {
          primaryIsPrivate = false;
        }
      }
      // Block SSRF against localhost / LAN addresses whenever primary hub is a public internet endpoint!
      if (!primaryIsPrivate && isPrivateOrLoopbackHost(parsed.hostname)) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Registers newly discovered peer WS hubs & Nostr relays from Telegram Cloud Beacon or Peer Heartbeats!
   */
  addDiscoveredEndpoints(hubWsUrls: string[], extraNostrRelays: string[] = []): void {
    for (const raw of hubWsUrls) {
      const u = raw.trim();
      if (this.isSafeDiscoveredHubUrl(u) && !this.candidateHubUrls.includes(u)) {
        this.candidateHubUrls.push(u);
        if (this.dualMesh && !this.stopped && u !== this.primaryWsUrl) {
          this.connectSecondaryPeerHub(u);
        }
      }
    }
    for (const r of extraNostrRelays) {
      if ((r.startsWith('ws://') || r.startsWith('wss://')) && !this.nostrRelays.includes(r)) {
        this.nostrRelays.push(r);
      }
    }
    if (this.dualMesh && !this.stopped) {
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

  onEnvelope(handler: (env: P2pGossipEnvelope) => void): void {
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
        if (peerUrl !== this.primaryWsUrl) {
          this.connectSecondaryPeerHub(peerUrl);
        }
      }
    }
    await this.tryConnectPrimary();
  }

  private connectSecondaryPeerHub(url: string): void {
    if (this.stopped || this.peerMeshSockets.has(url) || this.peerMeshSockets.size >= 4) return;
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
        if (this.stopped) {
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
        this.handleRawEnvelopeJson(text);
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

    return new Promise<boolean>((resolve) => {
      let settled = false;
      let ws: WebSocket;
      try {
        ws = new WebSocket(this.primaryWsUrl);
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
        this.handleRawEnvelopeJson(text);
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
          // Wait up to failoverThresholdMs before engaging Nostr failover, while starting primary reconnect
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
    // Rotate across discovered surviving community player WS hubs if founder's server died!
    if (this.candidateHubUrls.length > 1) {
      this.candidateIdx = (this.candidateIdx + 1) % this.candidateHubUrls.length;
      this.primaryWsUrl = this.candidateHubUrls[this.candidateIdx]!;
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
      if (this.nostrSockets.has(url)) continue;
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
          if (this.stopped || (this.primaryWs && !this.dualMesh)) {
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
          // Subscribe to CHAOS Arena live decentralized channel via NIP-01 REQ (live `since` filter blocks stale fork-ghost replays!)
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
          // Supports both NIP-01 `["EVENT", subId, { content }]` relays AND pure WS mock relays!
          const maxNostrBytes =
            text.length > 262_144 && text.slice(0, 640).includes('SYNC_RES')
              ? 16 * 1024 * 1024
              : 262_144;
          const parsed = safeJsonParse(text, maxNostrBytes);
          if (!parsed.ok) return;

          if (Array.isArray(parsed.value) && parsed.value[0] === 'EVENT' && isRecord(parsed.value[2])) {
            const evObj = parsed.value[2];
            // Verify outer BIP-340 Schnorr signature whenever NIP-01 cryptographic headers are present!
            if (
              typeof evObj['id'] === 'string' &&
              typeof evObj['pubkey'] === 'string' &&
              typeof evObj['sig'] === 'string' &&
              evObj['sig'].length === 128
            ) {
              if (!verifySignedNostrNip01Event(evObj as unknown as SignedNostrNip01Event)) {
                return;
              }
            }
            const content = evObj['content'];
            if (typeof content === 'string') {
              this.handleRawEnvelopeJson(content);
            }
          } else {
            this.handleRawEnvelopeJson(text);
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

  private handleRawEnvelopeJson(rawText: string): void {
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
        h(env);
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
        seedMaterial: `nostr_transport_${this.botId}`,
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
