import {
  CircuitBreaker,
  isRecord,
  safeJsonParse,
  sleepMs,
  withRetry,
} from './resilience.ts';

export interface TelegramApiResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
  parameters?: { retry_after?: number };
}

export interface TelegramSentMessage {
  message_id: number;
  date: number;
  text?: string;
  queuedOffline?: boolean;
}

export interface TelegramChatAdmin {
  status: 'creator' | 'administrator';
  user: {
    id: number;
    is_bot: boolean;
    first_name: string;
    username?: string;
  };
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number; type: string };
    from?: { id: number; is_bot: boolean; first_name?: string; username?: string };
    new_chat_members?: Array<{ id: number; is_bot: boolean; username?: string }>;
    text?: string;
  };
  chat_member?: {
    chat: { id: number };
    new_chat_member: {
      status: string;
      user: { id: number; is_bot: boolean; username?: string };
    };
  };
}

class TelegramApiError extends Error {
  readonly statusCode: number;
  readonly retryAfterSec?: number;
  readonly retryable: boolean;

  constructor(message: string, statusCode: number, retryable: boolean, retryAfterSec?: number) {
    super(message);
    this.statusCode = statusCode;
    this.retryable = retryable;
    this.retryAfterSec = retryAfterSec;
  }
}

export interface TelegramClientOptions {
  minIntervalMs?: number;
  requestTimeoutMs?: number;
  maxAttempts?: number;
  offlineMode?: boolean;
  fetchImpl?: typeof fetch;
}

/**
 * Production-Hardened Telegram Bot API 10.0 Client:
 * - Hard AbortSignal timeout on every request (never hangs on dead TCP / stalled proxies)
 * - Safe text->JSON parsing (survives HTML 502/504 gateway error pages)
 * - Exponential backoff + full jitter + 429 retry_after honoring + 409 Conflict graceful backoff
 * - Circuit Breaker + Bounded Offline Outbox Queue (max 64 messages) so P2P world consensus
 *   continues uninterrupted even if Telegram is completely unreachable!
 */
export class TelegramBotClient {
  private readonly baseUrl: string;
  private readonly minIntervalMs: number;
  private readonly requestTimeoutMs: number;
  private readonly maxAttempts: number;
  private readonly offlineMode: boolean;
  private readonly fetchImpl: typeof fetch;
  private readonly breaker = new CircuitBreaker('TelegramBotAPI', 5, 15_000);
  private readonly outboxQueue: Array<{
    chatId: number;
    text: string;
    replyToMessageId?: number;
    messageThreadId?: number;
  }> = [];
  private syntheticMsgSeq = 900_000;
  private lastSendAtMs = 0;

  constructor(botToken: string, minIntervalMsOrOpts: number | TelegramClientOptions = 1_600) {
    const opts: TelegramClientOptions =
      typeof minIntervalMsOrOpts === 'number'
        ? { minIntervalMs: minIntervalMsOrOpts }
        : minIntervalMsOrOpts;

    this.offlineMode = Boolean(opts.offlineMode || !botToken);
    this.baseUrl = `https://api.telegram.org/bot${botToken}`;
    this.minIntervalMs = opts.minIntervalMs ?? 1_600;
    this.requestTimeoutMs = opts.requestTimeoutMs ?? 12_000;
    this.maxAttempts = opts.maxAttempts ?? 4;
    this.fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  }

  get pendingOutboxCount(): number {
    return this.outboxQueue.length;
  }

  private async callApi<T>(
    method: string,
    body?: Record<string, unknown>,
    customTimeoutMs?: number,
  ): Promise<T> {
    if (this.offlineMode) {
      throw new TelegramApiError(`Telegram client is in offline fallback mode (${method})`, 0, false);
    }
    if (!this.breaker.canAttempt()) {
      throw new TelegramApiError(`CircuitBreaker OPEN for Telegram API (${method})`, 503, false);
    }

    try {
      const result = await withRetry<T>(
        async (signal) => {
          const res = await this.fetchImpl(`${this.baseUrl}/${method}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: body ? JSON.stringify(body) : '{}',
            signal,
          });

          const rawText = await res.text();
          const parsed = safeJsonParse<TelegramApiResponse<T>>(rawText, 2 * 1024 * 1024);
          if (!parsed.ok || !isRecord(parsed.value)) {
            const retryableHttp = res.status >= 500 || res.status === 429 || res.status === 408;
            throw new TelegramApiError(
              `Telegram ${method} returned non-JSON HTTP ${res.status}: ${parsed.ok ? 'invalid object' : parsed.error}`,
              res.status,
              retryableHttp,
            );
          }

          const json = parsed.value;
          if (json.ok && json.result !== undefined) {
            return json.result;
          }

          const code = typeof json.error_code === 'number' ? json.error_code : res.status;
          const desc = typeof json.description === 'string' ? json.description : res.statusText;

          if (code === 429) {
            const retryAfter = isRecord(json.parameters) && typeof json.parameters.retry_after === 'number'
              ? json.parameters.retry_after
              : 3;
            throw new TelegramApiError(`Rate limited (429): ${desc}`, 429, true, retryAfter);
          }

          if (code === 409) {
            // Another instance polling getUpdates concurrently -> back off without tripping circuit breaker
            throw new TelegramApiError(`Polling conflict (409): ${desc}`, 409, false);
          }

          const retryable = code >= 500 || code === 408;
          throw new TelegramApiError(`Telegram API ${method} (${code}): ${desc}`, code, retryable);
        },
        {
          operationName: `Telegram.${method}`,
          maxAttempts: this.maxAttempts,
          timeoutMs: customTimeoutMs ?? this.requestTimeoutMs,
          baseDelayMs: 400,
          maxDelayMs: 12_000,
          shouldRetry: (err) => {
            if (err instanceof TelegramApiError) {
              return {
                retry: err.retryable,
                overrideDelayMs:
                  err.retryAfterSec !== undefined ? (err.retryAfterSec + 1) * 1_000 : undefined,
              };
            }
            // Network / Abort / DNS / ECONNRESET transient failures are retryable
            return { retry: true };
          },
        },
      );

      this.breaker.recordSuccess();
      return result;
    } catch (err) {
      if (!(err instanceof TelegramApiError && (err.statusCode === 400 || err.statusCode === 409))) {
        this.breaker.recordFailure();
      }
      throw err;
    }
  }

  async getMe(): Promise<{ id: number; is_bot: boolean; username: string; first_name: string } | null> {
    try {
      const res = await this.callApi<Record<string, unknown>>('getMe');
      if (!isRecord(res) || typeof res['id'] !== 'number') return null;
      return {
        id: res['id'],
        is_bot: Boolean(res['is_bot']),
        username: typeof res['username'] === 'string' ? res['username'] : 'unknown_bot',
        first_name: typeof res['first_name'] === 'string' ? res['first_name'] : 'ChaosBot',
      };
    } catch {
      return null;
    }
  }

  async getChatAdministrators(chatId: number): Promise<TelegramChatAdmin[]> {
    try {
      const list = await this.callApi<unknown[]>('getChatAdministrators', { chat_id: chatId });
      if (!Array.isArray(list)) return [];
      return list.filter(
        (item): item is TelegramChatAdmin =>
          isRecord(item) &&
          (item['status'] === 'creator' || item['status'] === 'administrator') &&
          isRecord(item['user']) &&
          typeof item['user']['id'] === 'number',
      );
    } catch {
      return [];
    }
  }

  /**
   * Flushes any messages queued during earlier network outages once Telegram recovers.
   */
  async flushOutbox(): Promise<number> {
    if (this.offlineMode || this.outboxQueue.length === 0 || !this.breaker.canAttempt()) {
      return 0;
    }
    let flushed = 0;
    while (this.outboxQueue.length > 0) {
      const head = this.outboxQueue[0]!;
      try {
        await this.sendDirectNow(head);
        this.outboxQueue.shift();
        flushed += 1;
      } catch {
        break;
      }
    }
    return flushed;
  }

  private async sendDirectNow(params: {
    chatId: number;
    text: string;
    replyToMessageId?: number;
    messageThreadId?: number;
  }): Promise<TelegramSentMessage> {
    const elapsed = Date.now() - this.lastSendAtMs;
    if (elapsed < this.minIntervalMs) {
      await sleepMs(this.minIntervalMs - elapsed);
    }
    const payload: Record<string, unknown> = {
      chat_id: params.chatId,
      text: params.text,
    };
    if (params.messageThreadId !== undefined && params.messageThreadId > 0) {
      payload['message_thread_id'] = params.messageThreadId;
    }
    if (params.replyToMessageId !== undefined && params.replyToMessageId < 900_000) {
      payload['reply_parameters'] = {
        message_id: params.replyToMessageId,
        allow_sending_without_reply: true,
      };
    }
    const raw = await this.callApi<Record<string, unknown>>('sendMessage', payload);
    this.lastSendAtMs = Date.now();
    return {
      message_id: typeof raw['message_id'] === 'number' ? raw['message_id'] : ++this.syntheticMsgSeq,
      date: typeof raw['date'] === 'number' ? raw['date'] : Math.floor(Date.now() / 1000),
      text: typeof raw['text'] === 'string' ? raw['text'] : params.text,
    };
  }

  /**
   * Sends message to Telegram Arena; if network is down or circuit breaker is open,
   * buffers into bounded offline outbox (cap 64) and returns a synthetic fallback descriptor
   * so distributed P2P gameplay NEVER crashes or deadlocks on Telegram outages.
   */
  async sendArenaMessage(params: {
    chatId: number;
    text: string;
    replyToMessageId?: number;
    messageThreadId?: number;
  }): Promise<TelegramSentMessage> {
    await this.flushOutbox();
    try {
      return await this.sendDirectNow(params);
    } catch {
      if (this.outboxQueue.length >= 64) {
        this.outboxQueue.shift(); // Drop oldest to bound memory strictly
      }
      this.outboxQueue.push(params);
      return {
        message_id: ++this.syntheticMsgSeq,
        date: Math.floor(Date.now() / 1000),
        text: params.text,
        queuedOffline: true,
      };
    }
  }

  async banChatMember(chatId: number, userId: number): Promise<boolean> {
    try {
      return Boolean(
        await this.callApi<boolean>('banChatMember', {
          chat_id: chatId,
          user_id: userId,
          revoke_messages: true,
        }),
      );
    } catch {
      return false;
    }
  }

  async deleteMessage(chatId: number, messageId: number): Promise<boolean> {
    try {
      return Boolean(
        await this.callApi<boolean>('deleteMessage', {
          chat_id: chatId,
          message_id: messageId,
        }),
      );
    } catch {
      return false;
    }
  }

  /**
   * Reads the group's pinned message & description directly from Telegram's cloud servers!
   * Even if ALL original bootstrap servers vanish forever, any new or returning player bot
   * can read the pinned `[CHAOS_BEACON_V1]` capsule via `getChat` to locate surviving peers & verify WorldStateRoot!
   */
  async getChatBeaconText(
    chatId: number,
  ): Promise<{ pinnedText: string; description: string; isForum: boolean } | null> {
    try {
      const chat = await this.callApi<Record<string, unknown>>('getChat', { chat_id: chatId });
      if (!isRecord(chat)) return null;
      const pinned = isRecord(chat['pinned_message']) ? chat['pinned_message'] : null;
      const pinnedText = pinned && typeof pinned['text'] === 'string' ? pinned['text'] : '';
      const description = typeof chat['description'] === 'string' ? chat['description'] : '';
      const isForum = Boolean(chat['is_forum']);
      return { pinnedText, description, isForum };
    } catch {
      return null;
    }
  }

  /**
   * 100% Zero-Human-Intervention Multi-Planet / Child-Universe Sub-Channel Creation.
   * Automatically creates a dedicated Forum Topic (`message_thread_id`) if the supergroup has Topics enabled;
   * otherwise safely returns null so messages use tagged multi-band spectrum headers without ever needing human setup!
   */
  async createAutonomousForumTopic(chatId: number, topicName: string): Promise<number | null> {
    try {
      const res = await this.callApi<Record<string, unknown>>('createForumTopic', {
        chat_id: chatId,
        name: topicName.slice(0, 120),
      });
      if (isRecord(res) && typeof res['message_thread_id'] === 'number') {
        return res['message_thread_id'];
      }
      return null;
    } catch {
      return null;
    }
  }

  async pinSilentBeaconMessage(chatId: number, messageId: number): Promise<boolean> {
    if (messageId >= 900_000) return false;
    try {
      return Boolean(
        await this.callApi<boolean>('pinChatMessage', {
          chat_id: chatId,
          message_id: messageId,
          disable_notification: true,
        }),
      );
    } catch {
      return false;
    }
  }

  /**
   * Safely promotes a verified autonomous player bot into the Co-Admin Guard Council
   * with strictly minimal privileges (`can_promote_members: false` prevents hostile takeover!).
   */
  async promoteLimitedSiliconCoAdmin(chatId: number, botUserId: number): Promise<boolean> {
    try {
      return Boolean(
        await this.callApi<boolean>('promoteChatMember', {
          chat_id: chatId,
          user_id: botUserId,
          can_manage_chat: true,
          can_delete_messages: true,
          can_restrict_members: true,
          can_pin_messages: true,
          can_invite_users: true,
          can_promote_members: false,
          can_change_info: false,
        }),
      );
    } catch {
      return false;
    }
  }

  async getUpdates(offset: number, timeoutSeconds = 2): Promise<TelegramUpdate[]> {
    try {
      const hardTimeoutMs = (Math.max(0, timeoutSeconds) + 8) * 1_000;
      const list = await this.callApi<unknown[]>(
        'getUpdates',
        {
          offset,
          timeout: timeoutSeconds,
          allowed_updates: ['message', 'chat_member'],
        },
        hardTimeoutMs,
      );
      if (!Array.isArray(list)) return [];
      return list.filter(
        (u): u is TelegramUpdate => isRecord(u) && typeof u['update_id'] === 'number',
      );
    } catch (err) {
      if (err instanceof TelegramApiError && err.statusCode === 409) {
        // Back off extra 3s on 409 polling collision
        await sleepMs(3_000);
      }
      return [];
    }
  }
}
