import { createConnection, createServer } from 'node:net';
import type { Server, Socket } from 'node:net';
import { canonicalJson, sha256Hex } from '../../chaos-core/src/index.ts';
import { BoundedDeduplicator, isRecord, safeJsonParse } from './resilience.ts';

export const ALLOWED_P2P_TOPICS = [
  'HELLO_COMMIT',
  'SIGNED_TRANSITION',
  'TELEGRAM_UTTERANCE',
  'POA_CHALLENGE',
  'POA_RESPONSE',
  'JURY_PROPOSAL',
  'JURY_COMMIT',
  'JURY_REVEAL',
  'SYNC_REQ',
  'SYNC_RES',
  'SNAPSHOT_SYNC_RES',
  'PEER_HEARTBEAT',
  'BEACON_GOSSIP',
  'ONBOARD_REQ',
  'ONBOARD_ACK',
] as const;

export type P2pTopic = (typeof ALLOWED_P2P_TOPICS)[number];

const TOPIC_SET = new Set<string>(ALLOWED_P2P_TOPICS);

export interface P2pGossipEnvelope<TPayload = unknown> {
  envelopeId: string;
  senderBotId: string;
  topic: P2pTopic;
  payload: TPayload;
  timestampMs: number;
}

/** Maximum tolerated envelope wall-clock skew (±10 minutes) to block ancient replay injection */
export const MAX_GOSSIP_CLOCK_SKEW_MS = 10 * 60_000;

export function validateGossipEnvelope(
  rawObj: unknown,
  nowMs: number = Date.now(),
): P2pGossipEnvelope | null {
  if (!isRecord(rawObj)) return null;
  if (
    typeof rawObj['envelopeId'] !== 'string' ||
    rawObj['envelopeId'].length < 8 ||
    rawObj['envelopeId'].length > 128 ||
    typeof rawObj['senderBotId'] !== 'string' ||
    rawObj['senderBotId'].length === 0 ||
    rawObj['senderBotId'].length > 64 ||
    typeof rawObj['topic'] !== 'string' ||
    !TOPIC_SET.has(rawObj['topic']) ||
    typeof rawObj['timestampMs'] !== 'number' ||
    !Number.isFinite(rawObj['timestampMs']) ||
    Math.abs(nowMs - rawObj['timestampMs']) > MAX_GOSSIP_CLOCK_SKEW_MS
  ) {
    return null;
  }
  return {
    envelopeId: rawObj['envelopeId'],
    senderBotId: rawObj['senderBotId'],
    topic: rawObj['topic'] as P2pTopic,
    payload: rawObj['payload'],
    timestampMs: rawObj['timestampMs'],
  };
}

type MessageHandler = (envelope: P2pGossipEnvelope) => void | Promise<void>;

const MAX_GOSSIP_BUFFER_BYTES = 262_144; // 256 KB cap for normal gossip messages
const MAX_SYNC_BUFFER_BYTES = 16 * 1024 * 1024; // 16 MB cap for SNAPSHOT_SYNC_RES / SYNC_RES

/**
 * Production-Hardened Serverless TCP Peer-to-Peer Gossip Node:
 * - Bounded 10,000-entry deduplicator (zero memory leak over multi-week uptime)
 * - 256 KB max buffer cap (immediately drops oversized/malicious peer streams)
 * - Connection timeout guard & strict runtime envelope schema validation
 */
export class TcpP2pPeer {
  readonly botId: string;
  readonly listenPort: number;
  private server: Server | null = null;
  private readonly sockets = new Set<Socket>();
  private readonly seenEnvelopes = new BoundedDeduplicator(10_000);
  private readonly handlers: MessageHandler[] = [];

  constructor(botId: string, listenPort: number) {
    this.botId = botId;
    this.listenPort = listenPort;
  }

  onMessage(handler: MessageHandler): void {
    this.handlers.push(handler);
  }

  async startServer(bindHost = '127.0.0.1'): Promise<void> {
    if (this.server) return;
    await new Promise<void>((resolve, reject) => {
      const srv = createServer((socket) => {
        this.attachSocket(socket);
      });
      srv.once('error', reject);
      srv.listen(this.listenPort, bindHost, () => {
        srv.removeListener('error', reject);
        this.server = srv;
        resolve();
      });
    });
  }

  async connectToPeer(port: number, host = '127.0.0.1', timeoutMs = 4_000): Promise<boolean> {
    if (port === this.listenPort && (host === '127.0.0.1' || host === 'localhost')) {
      return false;
    }
    return new Promise<boolean>((resolve) => {
      let settled = false;
      const sock = createConnection({ port, host });

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          sock.destroy();
          resolve(false);
        }
      }, timeoutMs);

      sock.once('connect', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.attachSocket(sock);
          resolve(true);
        }
      });

      sock.once('error', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          sock.destroy();
          resolve(false);
        }
      });
    });
  }

  private attachSocket(socket: Socket): void {
    socket.setEncoding('utf8');
    socket.setKeepAlive(true, 15_000);
    this.sockets.add(socket);

    let buffer = '';
    socket.on('data', (chunk: string) => {
      buffer += chunk;
      const bufBytes = Buffer.byteLength(buffer, 'utf8');
      const allowedBuf =
        bufBytes > MAX_GOSSIP_BUFFER_BYTES &&
        (buffer.slice(0, 360).includes('"SNAPSHOT_SYNC_RES"') ||
          buffer.slice(0, 360).includes('"SYNC_RES"'))
          ? MAX_SYNC_BUFFER_BYTES
          : MAX_GOSSIP_BUFFER_BYTES;
      if (bufBytes > allowedBuf) {
        // Malicious unbounded stream without valid sync topic -> drop socket immediately to protect RAM
        buffer = '';
        socket.destroy();
        this.sockets.delete(socket);
        return;
      }

      let nlIdx = buffer.indexOf('\n');
      while (nlIdx !== -1) {
        const line = buffer.slice(0, nlIdx).trim();
        buffer = buffer.slice(nlIdx + 1);
        if (line.length > 0) {
          this.handleIncomingLine(line);
        }
        nlIdx = buffer.indexOf('\n');
      }
    });

    const cleanup = (): void => {
      this.sockets.delete(socket);
    };
    socket.on('close', cleanup);
    socket.on('error', cleanup);
  }

  private handleIncomingLine(line: string): void {
    const lineBytes = Buffer.byteLength(line, 'utf8');
    const maxLineBytes =
      lineBytes > MAX_GOSSIP_BUFFER_BYTES &&
      (line.slice(0, 360).includes('"SNAPSHOT_SYNC_RES"') ||
        line.slice(0, 360).includes('"SYNC_RES"'))
        ? MAX_SYNC_BUFFER_BYTES
        : MAX_GOSSIP_BUFFER_BYTES;
    const parsed = safeJsonParse(line, maxLineBytes);
    if (!parsed.ok) return;

    const env = validateGossipEnvelope(parsed.value);
    if (!env) return;
    if (
      lineBytes > MAX_GOSSIP_BUFFER_BYTES &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      env.topic !== 'SYNC_RES'
    ) {
      return;
    }

    if (!this.seenEnvelopes.checkAndAdd(env.envelopeId)) {
      return;
    }

    this.writeRawLine(line);

    for (const h of this.handlers) {
      void Promise.resolve(h(env)).catch((err) => {
        console.error(`[P2P:${this.botId}] Handler error:`, err);
      });
    }
  }

  broadcast<TPayload>(
    topic: P2pTopic,
    payload: TPayload,
  ): P2pGossipEnvelope<TPayload> {
    const timestampMs = Date.now();
    const envelopeId = sha256Hex(
      canonicalJson({
        senderBotId: this.botId,
        topic,
        payload,
        timestampMs,
      }),
    );
    const envelope: P2pGossipEnvelope<TPayload> = {
      envelopeId,
      senderBotId: this.botId,
      topic,
      payload,
      timestampMs,
    };
    this.seenEnvelopes.checkAndAdd(envelopeId);
    this.writeRawLine(JSON.stringify(envelope));
    return envelope;
  }

  private writeRawLine(serialized: string): void {
    const frame = `${serialized}\n`;
    for (const sock of this.sockets) {
      if (!sock.destroyed && sock.writable) {
        try {
          sock.write(frame);
        } catch {
          sock.destroy();
        }
      }
    }
  }

  async close(): Promise<void> {
    for (const sock of this.sockets) {
      sock.destroy();
    }
    this.sockets.clear();
    if (this.server) {
      const srv = this.server;
      this.server = null;
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  }
}
