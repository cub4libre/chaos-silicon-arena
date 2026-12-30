import { canonicalJson, sha256Hex } from '../../chaos-core/src/index.ts';
import { signCanonicalPayload } from '../../chaos-node/src/index.ts';
import type { BotCryptoIdentity } from '../../chaos-node/src/index.ts';
import { CircuitBreaker, isRecord, safeJsonParse, withRetry } from './resilience.ts';

/** Minimum required on-chain stake matching `ChaosRegistry.MinBotStake = ton("5")` (5 * 10^9 nanoTON) */
export const MIN_ONCHAIN_STAKE_NANOTON = 5_000_000_000n;

export interface TonBridgeOptions {
  /** TON Center JSON-RPC endpoint (Mainnet or Testnet) */
  rpcUrl: string;
  /** Deployed `ChaosRegistry` Tact contract address (`EQ...` / `UQ...` / `0:...`). Empty => soft-stake hybrid mode */
  contractAddress: string;
  apiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface OnChainStakeCheckResult {
  verifiedOnChain: boolean;
  usedHybridFallback: boolean;
  stakedNanoTonDecimal: string;
  meetsMinimumStake: boolean;
  reason?: string;
}

export interface SignedEpochAnchorEnvelope {
  contractAddress: string;
  opName: 'AnchorEpochState';
  epoch: number;
  worldStateRootUint256Hex: string;
  quorumSignatureCount: number;
  archonBotId: string;
  archonPublicKeyDerHex: string;
  signatureHex: string;
}

function parseTonStackIntToBigInt(stackItem: unknown): bigint | null {
  if (!Array.isArray(stackItem) || stackItem.length < 2) return null;
  const kind = stackItem[0];
  const rawVal = stackItem[1];
  if (kind !== 'num' || typeof rawVal !== 'string') return null;

  const trimmed = rawVal.trim();
  try {
    if (trimmed.startsWith('-0x') || trimmed.startsWith('-0X')) {
      return -BigInt(`0x${trimmed.slice(3)}`);
    }
    if (trimmed.startsWith('0x') || trimmed.startsWith('0X')) {
      return BigInt(trimmed);
    }
    return BigInt(trimmed);
  } catch {
    return null;
  }
}

/**
 * Production-Resilient TON Blockchain Bridge for `ChaosRegistry` (`chaos_registry.tact`):
 * - Executes live JSON-RPC `runGetMethod` calls (`worldStateRoot`, `botStakeNanoTon`, `registeredBotCount`)
 *   with hard timeout, exponential jittered backoff, and `CircuitBreaker` isolation.
 * - Encodes deterministic `AnchorEpochState` quorum-signed envelopes ready for TON relayer submission.
 * - Gracefully degrades to `HYBRID_SOFT_STAKE` when `CHAOS_REGISTRY_CONTRACT_ADDRESS` is not configured
 *   or when public TON RPC endpoints suffer transient outages—never halting the physical universe loop!
 */
export class TonChainRegistryBridge {
  readonly rpcUrl: string;
  readonly contractAddress: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly breaker = new CircuitBreaker('TonJsonRpc', 3, 60_000);

  constructor(opts: TonBridgeOptions) {
    this.rpcUrl = (opts.rpcUrl || 'https://toncenter.com/api/v2/jsonRPC').trim();
    this.contractAddress = (opts.contractAddress || '').trim();
    this.apiKey = (opts.apiKey || '').trim();
    this.timeoutMs = opts.timeoutMs ?? 6_000;
    this.fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  }

  get isLiveContractConfigured(): boolean {
    return this.contractAddress.length >= 32;
  }

  private async callRunGetMethod(
    method: string,
    stack: unknown[] = [],
  ): Promise<{ ok: true; stack: unknown[] } | { ok: false; reason: string }> {
    if (!this.isLiveContractConfigured) {
      return { ok: false, reason: 'CHAOS_REGISTRY_CONTRACT_ADDRESS not configured' };
    }
    if (!this.breaker.canAttempt()) {
      return { ok: false, reason: 'TON RPC CircuitBreaker OPEN' };
    }

    try {
      const stackOut = await withRetry<unknown[]>(
        async (signal) => {
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
          };
          if (this.apiKey) {
            headers['X-API-Key'] = this.apiKey;
          }

          const res = await this.fetchImpl(this.rpcUrl, {
            method: 'POST',
            headers,
            signal,
            body: JSON.stringify({
              id: '1',
              jsonrpc: '2.0',
              method: 'runGetMethod',
              params: {
                address: this.contractAddress,
                method,
                stack,
              },
            }),
          });

          if (!res.ok) {
            throw new Error(`TON RPC HTTP ${res.status}`);
          }
          const rawText = await res.text();
          const parsed = safeJsonParse<Record<string, unknown>>(rawText, 131_072);
          if (!parsed.ok || !isRecord(parsed.value)) {
            throw new Error('Malformed TON JSON-RPC payload');
          }

          const resultObj = parsed.value['result'];
          if (!isRecord(resultObj)) {
            throw new Error('Missing result in TON JSON-RPC response');
          }
          const exitCode = resultObj['exit_code'];
          if (typeof exitCode === 'number' && exitCode !== 0) {
            throw new Error(`Tact getter '${method}' returned TVM exit_code=${exitCode}`);
          }
          const resStack = resultObj['stack'];
          if (!Array.isArray(resStack)) {
            throw new Error('Missing TVM stack array');
          }
          return resStack;
        },
        {
          operationName: `TonJsonRpc.${method}`,
          maxAttempts: 2,
          baseDelayMs: 250,
          maxDelayMs: 1_500,
          timeoutMs: this.timeoutMs,
        },
      );

      this.breaker.recordSuccess();
      return { ok: true, stack: stackOut };
    } catch (err) {
      this.breaker.recordFailure();
      return {
        ok: false,
        reason: err instanceof Error ? err.message : String(err),
      };
    }
  }

  /**
   * Queries `ChaosRegistry.botStakeNanoTon(telegramBotId)` on TON!
   * Falls back cleanly to soft-stake (`5 TON`) if contract address is unset or TON RPC is unreachable.
   */
  async verifyOnChainBotStake(telegramBotId: number): Promise<OnChainStakeCheckResult> {
    if (!this.isLiveContractConfigured) {
      return {
        verifiedOnChain: false,
        usedHybridFallback: true,
        stakedNanoTonDecimal: MIN_ONCHAIN_STAKE_NANOTON.toString(),
        meetsMinimumStake: true,
        reason: 'Hybrid soft-stake mode (no TON contract address configured)',
      };
    }

    const rpc = await this.callRunGetMethod('botStakeNanoTon', [
      ['num', `0x${Math.max(0, Math.floor(telegramBotId)).toString(16)}`],
    ]);
    if (!rpc.ok) {
      return {
        verifiedOnChain: false,
        usedHybridFallback: true,
        stakedNanoTonDecimal: MIN_ONCHAIN_STAKE_NANOTON.toString(),
        meetsMinimumStake: true,
        reason: `TON RPC degraded fallback: ${rpc.reason}`,
      };
    }

    const stakeBig = parseTonStackIntToBigInt(rpc.stack[0]) ?? 0n;
    return {
      verifiedOnChain: true,
      usedHybridFallback: false,
      stakedNanoTonDecimal: stakeBig.toString(),
      meetsMinimumStake: stakeBig >= MIN_ONCHAIN_STAKE_NANOTON,
    };
  }

  /**
   * Queries `ChaosRegistry.worldStateRoot()` (`uint256`) anchored on TON Blockchain!
   */
  async fetchOnChainWorldStateRoot(): Promise<string | null> {
    const rpc = await this.callRunGetMethod('worldStateRoot', []);
    if (!rpc.ok || rpc.stack.length === 0) return null;
    const val = parseTonStackIntToBigInt(rpc.stack[0]);
    if (val === null || val <= 0n) return null;
    return val.toString(16).padStart(64, '0');
  }

  /**
   * Builds & signs a deterministic `AnchorEpochState` payload aligned with `chaos_registry.tact`.
   */
  buildSignedEpochAnchorPayload(params: {
    archonIdentity: BotCryptoIdentity;
    epoch: number;
    worldStateRootHex: string;
    quorumSignatureCount: number;
  }): SignedEpochAnchorEnvelope {
    const rootClean = params.worldStateRootHex.toLowerCase().replace(/^0x/, '').padStart(64, '0');
    const unsigned = {
      domain: 'CHAOS_TON_ANCHOR_EPOCH_V1',
      contractAddress: this.contractAddress || 'UNDEPLOYED_LOCAL_ANCHOR',
      opName: 'AnchorEpochState' as const,
      epoch: params.epoch,
      worldStateRootUint256Hex: `0x${rootClean}`,
      quorumSignatureCount: params.quorumSignatureCount,
      archonBotId: params.archonIdentity.botId,
      archonPublicKeyDerHex: params.archonIdentity.publicKeyDerHex,
    };
    const signatureHex = sha256Hex(canonicalJson(unsigned))
      ? signCanonicalPayload(unsigned, params.archonIdentity.privateKeyDerHex)
      : '';

    return {
      contractAddress: unsigned.contractAddress,
      opName: unsigned.opName,
      epoch: unsigned.epoch,
      worldStateRootUint256Hex: unsigned.worldStateRootUint256Hex,
      quorumSignatureCount: unsigned.quorumSignatureCount,
      archonBotId: unsigned.archonBotId,
      archonPublicKeyDerHex: unsigned.archonPublicKeyDerHex,
      signatureHex,
    };
  }
}
