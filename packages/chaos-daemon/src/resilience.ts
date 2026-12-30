/**
 * Production-Grade Defensive Programming Primitives:
 * - Timeout-guarded async execution
 * - Exponential backoff with full jitter
 * - Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN)
 * - Bounded FIFO Ring Deduplicator (OOM-proof on 8GB RAM servers)
 * - Size-capped, schema-safe JSON parser
 */

export function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

export type SafeParseResult<T = unknown> =
  | { ok: true; value: T }
  | { ok: false; error: string };

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

export function safeJsonParse<T = unknown>(
  raw: string,
  maxBytes = 262_144,
): SafeParseResult<T> {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Input is not a string' };
  }
  const byteLen = Buffer.byteLength(raw, 'utf8');
  if (byteLen > maxBytes) {
    return {
      ok: false,
      error: `Payload size ${byteLen} bytes exceeds defensive limit ${maxBytes} bytes`,
    };
  }
  try {
    const parsed = JSON.parse(raw, (key, value) => {
      if (FORBIDDEN_JSON_KEYS.has(key)) {
        return undefined;
      }
      return value as unknown;
    }) as T;
    return { ok: true, value: parsed };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Malformed JSON',
    };
  }
}

export function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export interface RetryOptions {
  operationName: string;
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  timeoutMs?: number;
  /**Deterministic jitter override for unit tests; defaults to Math.random() */
  randomFn?: () => number;
  shouldRetry?: (err: unknown, attempt: number) => { retry: boolean; overrideDelayMs?: number };
  onRetry?: (info: { operationName: string; attempt: number; delayMs: number; reason: string }) => void;
}

export async function withTimeout<T>(
  promiseFactory: (signal: AbortSignal) => Promise<T>,
  timeoutMs: number,
  operationName: string,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort(new Error(`${operationName} timed out after ${timeoutMs}ms`));
      reject(new Error(`${operationName} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promiseFactory(controller.signal), timeoutPromise]);
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

/**
 * Executes an external I/O operation with hard per-attempt timeout and Exponential Backoff + Full Jitter.
 */
export async function withRetry<T>(
  fn: (signal: AbortSignal, attempt: number) => Promise<T>,
  opts: RetryOptions,
): Promise<T> {
  const maxAttempts = Math.max(1, opts.maxAttempts ?? 4);
  const baseDelayMs = Math.max(50, opts.baseDelayMs ?? 400);
  const maxDelayMs = Math.max(baseDelayMs, opts.maxDelayMs ?? 15_000);
  const timeoutMs = Math.max(100, opts.timeoutMs ?? 10_000);
  const rand = opts.randomFn ?? Math.random;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await withTimeout((signal) => fn(signal, attempt), timeoutMs, opts.operationName);
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts) {
        break;
      }

      const decision = opts.shouldRetry
        ? opts.shouldRetry(err, attempt)
        : { retry: true };
      if (!decision.retry) {
        break;
      }

      const expCap = Math.min(maxDelayMs, baseDelayMs * 2 ** (attempt - 1));
      // Equal jitter (50% guaranteed backoff + 50% randomized spread to prevent thundering herd)
      const jitteredDelay =
        decision.overrideDelayMs !== undefined
          ? Math.min(maxDelayMs, Math.max(50, decision.overrideDelayMs))
          : Math.floor(expCap * 0.5 + rand() * expCap * 0.5);

      if (opts.onRetry) {
        opts.onRetry({
          operationName: opts.operationName,
          attempt,
          delayMs: jitteredDelay,
          reason: err instanceof Error ? err.message : String(err),
        });
      }

      await sleepMs(jitteredDelay);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`${opts.operationName} failed after ${maxAttempts} attempts`);
}

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

/**
 * Prevents cascading stalls when an external provider (Telegram / LLM / Relay) goes completely down.
 */
export class CircuitBreaker {
  readonly name: string;
  private readonly failureThreshold: number;
  private readonly resetCooldownMs: number;
  private consecutiveFailures = 0;
  private openedAtMs = 0;
  private state: CircuitState = 'CLOSED';

  constructor(name: string, failureThreshold = 5, resetCooldownMs = 20_000) {
    this.name = name;
    this.failureThreshold = Math.max(1, failureThreshold);
    this.resetCooldownMs = Math.max(500, resetCooldownMs);
  }

  getState(nowMs = Date.now()): CircuitState {
    if (this.state === 'OPEN' && nowMs - this.openedAtMs >= this.resetCooldownMs) {
      this.state = 'HALF_OPEN';
    }
    return this.state;
  }

  canAttempt(nowMs = Date.now()): boolean {
    return this.getState(nowMs) !== 'OPEN';
  }

  recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.state = 'CLOSED';
  }

  recordFailure(nowMs = Date.now()): void {
    this.consecutiveFailures += 1;
    if (this.state === 'HALF_OPEN' || this.consecutiveFailures >= this.failureThreshold) {
      this.state = 'OPEN';
      this.openedAtMs = nowMs;
    }
  }
}

/**
 * OOM-Proof Bounded Deduplicator.
 * Caps memory footprint strictly at `maxEntries` (default 10,000 IDs ~ <1.2 MB RAM).
 */
export class BoundedDeduplicator {
  private readonly maxEntries: number;
  private readonly set = new Set<string>();

  constructor(maxEntries = 10_000) {
    this.maxEntries = Math.max(64, maxEntries);
  }

  get size(): number {
    return this.set.size;
  }

  has(id: string): boolean {
    return this.set.has(id);
  }

  /** Returns true if `id` is newly inserted; false if already seen. */
  checkAndAdd(id: string): boolean {
    if (this.set.has(id)) {
      return false;
    }
    if (this.set.size >= this.maxEntries) {
      const oldest = this.set.values().next().value;
      if (oldest !== undefined) {
        this.set.delete(oldest);
      }
    }
    this.set.add(id);
    return true;
  }
}
