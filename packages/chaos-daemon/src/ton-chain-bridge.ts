import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import type { BotCryptoIdentity } from '../../chaos-node/src/index.ts';
import { CircuitBreaker, isRecord, safeJsonParse, withRetry } from './resilience.ts';

/** Minimum required on-chain stake matching `ChaosRegistry.MinBotStake = ton("5")` (5 * 10^9 nanoTON) */
export const MIN_ONCHAIN_STAKE_NANOTON = 5_000_000_000n;

/**
 * 32-bit ASCII Domain-Separation Tags strictly matching `chaos_registry.tact`
 * (Bellare & Rogaway 1993; prevents cross-receiver & cross-season Ed25519 signature replay):
 * - `0x43484131` ("CHA1"): `AnchorEpochState` BFT validator quorum digest (352 bits = 44 bytes)
 * - `0x43484631` ("CHF1"): `SlashCheater` bot epoch state-root attestation digest (416 bits = 52 bytes)
 * - `0x43485031` ("CHP1"): `MintBlueprintPatent` inventor ownership digest (432 bits = 54 bytes)
 */
export const CHAOS_TON_DOMAIN_ANCHOR = 0x43484131;
export const CHAOS_TON_DOMAIN_FRAUD_ATTEST = 0x43484631;
export const CHAOS_TON_DOMAIN_PATENT = 0x43485031;
export const CHAOS_TON_MAX_EPOCH_STEP = 32;
export const CHAOS_TON_MAX_ROYALTY_PERMILLE = 500;

/** RFC 8410 fixed 12-byte ASN.1 DER SubjectPublicKeyInfo prefix for 32-byte raw Ed25519 keys */
const ED25519_SPKI_DER_PREFIX_HEX = '302a300506032b6570032100';
const MAX_VERIFIED_STAKE_CACHE_ENTRIES = 2_048;

export interface TonBridgeOptions {
  /** TON Center JSON-RPC endpoint (Mainnet or Testnet) */
  rpcUrl: string;
  /** Deployed `ChaosRegistry` Tact contract address (`EQ...` / `UQ...` / `0:...`). */
  contractAddress: string;
  /** Season identifier bound into every TVM signed Cell digest (default `1`) */
  seasonId?: number;
  /** Minimum required stake in nanoTON (default `5_000_000_000n`; set `0n` for Zero-Coin Chronicle Notary mode) */
  minRequiredStakeNanoTon?: bigint;
  /**
   * Fail-closed stake enforcement (fixes Audit H-1):
   * - Defaults to `true` whenever `contractAddress` is configured (`length >= 32`).
   * - When explicitly set `true`, also fails closed if `contractAddress` is missing.
   * - Only when `contractAddress` is empty AND `strictOnChainStake` is `false` does the node run in zero-stake P2P mode.
   */
  strictOnChainStake?: boolean;
  /** Last-known-good on-chain verified stake cache TTL in ms for transient RPC resilience (default `300_000` = 5m) */
  stakeCacheTtlMs?: number;
  apiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface OnChainStakeCheckResult {
  verifiedOnChain: boolean;
  usedHybridFallback: boolean;
  usedCachedVerification?: boolean;
  stakedNanoTonDecimal: string;
  meetsMinimumStake: boolean;
  reason?: string;
}

export interface TvmEd25519SignatureTuple {
  validatorPubKeyUint256Hex: string;
  sigHiUint256Hex: string;
  sigLoUint256Hex: string;
  signatureHex: string;
}

export interface SignedEpochAnchorEnvelope {
  contractAddress: string;
  opName: 'AnchorEpochState';
  seasonId: number;
  epoch: number;
  worldStateRootUint256Hex: string;
  tvmCellHashHex: string;
  quorumSignatureCount: number;
  archonBotId: string;
  archonPublicKeyDerHex: string;
  signatureHex: string;
  /** Strictly ascending unique BFT validator signatures matching `ChaosRegistry.AnchorEpochState` (`sig1..sig4`) */
  signatures: TvmEd25519SignatureTuple[];
}

export interface SignedBotEpochAttestation {
  opName: 'BotEpochStateAttestation';
  seasonId: number;
  telegramBotId: number;
  epoch: number;
  claimedWorldStateRootUint256Hex: string;
  tvmCellHashHex: string;
  ed25519PubKeyUint256Hex: string;
  sigHiUint256Hex: string;
  sigLoUint256Hex: string;
  signatureHex: string;
}

export interface SlashCheaterTvmPayload {
  opName: 'SlashCheater';
  seasonId: number;
  accusedBotId: number;
  evidenceEpoch: number;
  challengerWallet: string;
  divergentStateRootUint256Hex: string;
  tvmCellHashHex: string;
  accusedPubKeyUint256Hex: string;
  accusedSignatureHiUint256Hex: string;
  accusedSignatureLoUint256Hex: string;
}

export interface SignedBlueprintPatentTvmPayload {
  opName: 'MintBlueprintPatent';
  seasonId: number;
  blueprintIdHashUint256Hex: string;
  inventorBotId: number;
  epoch: number;
  royaltyPermille: number;
  tvmCellHashHex: string;
  inventorPubKeyUint256Hex: string;
  inventorSignatureHiUint256Hex: string;
  inventorSignatureLoUint256Hex: string;
}

function normalizeUint256Hex(rawHex: string, label: string): string {
  const clean = rawHex.trim().toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]{1,64}$/.test(clean)) {
    throw new Error(`Invalid uint256 hex for ${label}`);
  }
  return clean.padStart(64, '0');
}

function assertUintRange(val: number, min: number, max: number, label: string): number {
  if (!Number.isSafeInteger(val) || val < min || val > max) {
    throw new Error(`${label} must be an integer in [${min}, ${max}], got ${String(val)}`);
  }
  return val;
}

/**
 * Extracts the raw 256-bit RFC 8032 Ed25519 public key (`0x` + 64 lowercase hex chars)
 * from a Node.js ASN.1 SPKI DER hex string (`BotCryptoIdentity.publicKeyDerHex`), matching
 * TVM `CHKSIGNU` / Tact `checkSignature(..., pubKey: Int as uint256)`.
 */
export function extractEd25519PubKeyUint256Hex(publicKeyDerHex: string): string {
  const clean = publicKeyDerHex.trim().toLowerCase().replace(/^0x/, '');
  if (clean.length === 64 && /^[0-9a-f]{64}$/.test(clean)) {
    return `0x${clean}`;
  }
  if (
    clean.length !== 88 ||
    !clean.startsWith(ED25519_SPKI_DER_PREFIX_HEX) ||
    !/^[0-9a-f]{88}$/.test(clean)
  ) {
    throw new Error('Invalid Ed25519 SPKI DER public key hex');
  }
  return `0x${clean.slice(24)}`;
}

/**
 * TON Blockchain Specification §3.1.5 Standard Cell Representation Hash (`Cell.hash()`)
 * for an ordinary leaf cell (`r = 0` refs, `s = 0` ordinary, `l = 0` level 0) with
 * byte-aligned payload (`0 <= byteLength <= 127`, i.e., `0 <= bits <= 1016 <= 1023`):
 *   `d1 = r + 8*s + 32*l = 0x00`
 *   `d2 = floor(bits/8) + ceil(bits/8) = 2 * byteLength`
 *   `CellRepr = [0x00, 2 * byteLength, ...dataBytes]`
 *   `Cell.hash() = SHA-256(CellRepr)`
 */
export function computeTvmOrdinaryLeafCellHash(dataBytes: Uint8Array): Buffer {
  if (dataBytes.byteLength > 127) {
    throw new Error(`TVM single leaf cell overflow: ${dataBytes.byteLength * 8} bits > 1016 byte-aligned bits`);
  }
  const repr = Buffer.allocUnsafe(2 + dataBytes.byteLength);
  repr[0] = 0x00;
  repr[1] = dataBytes.byteLength * 2;
  Buffer.from(dataBytes.buffer, dataBytes.byteOffset, dataBytes.byteLength).copy(repr, 2);
  return createHash('sha256').update(repr).digest();
}

/**
 * Exact 352-bit (44-byte) TVM `Cell.hash()` for `ChaosRegistry.AnchorEpochState`:
 * `beginCell().storeUint(0x43484131, 32).storeUint(seasonId, 32).storeUint(epoch, 32).storeUint(worldStateRoot, 256).endCell().hash()`
 */
export function computeTvmEpochAnchorCellHash(
  seasonId: number,
  epoch: number,
  worldStateRootHex: string,
): Buffer {
  const sId = assertUintRange(seasonId, 0, 0xffffffff, 'seasonId');
  const ep = assertUintRange(epoch, 0, 0xffffffff, 'epoch');
  const rootHex = normalizeUint256Hex(worldStateRootHex, 'worldStateRootHex');
  const buf = Buffer.allocUnsafe(44);
  buf.writeUInt32BE(CHAOS_TON_DOMAIN_ANCHOR, 0);
  buf.writeUInt32BE(sId, 4);
  buf.writeUInt32BE(ep, 8);
  Buffer.from(rootHex, 'hex').copy(buf, 12);
  return computeTvmOrdinaryLeafCellHash(buf);
}

/**
 * Exact 416-bit (52-byte) TVM `Cell.hash()` for `ChaosRegistry.SlashCheater`:
 * `beginCell().storeUint(0x43484631, 32).storeUint(seasonId, 32).storeUint(botId, 64).storeUint(epoch, 32).storeUint(root, 256).endCell().hash()`
 */
export function computeTvmFraudAttestationCellHash(
  seasonId: number,
  telegramBotId: number,
  evidenceEpoch: number,
  stateRootHex: string,
): Buffer {
  const sId = assertUintRange(seasonId, 0, 0xffffffff, 'seasonId');
  const bId = assertUintRange(telegramBotId, 0, Number.MAX_SAFE_INTEGER, 'telegramBotId');
  const ep = assertUintRange(evidenceEpoch, 0, 0xffffffff, 'evidenceEpoch');
  const rootHex = normalizeUint256Hex(stateRootHex, 'stateRootHex');
  const buf = Buffer.allocUnsafe(52);
  buf.writeUInt32BE(CHAOS_TON_DOMAIN_FRAUD_ATTEST, 0);
  buf.writeUInt32BE(sId, 4);
  buf.writeBigUInt64BE(BigInt(bId), 8);
  buf.writeUInt32BE(ep, 16);
  Buffer.from(rootHex, 'hex').copy(buf, 20);
  return computeTvmOrdinaryLeafCellHash(buf);
}

/**
 * Exact 432-bit (54-byte) TVM `Cell.hash()` for `ChaosRegistry.MintBlueprintPatent`:
 * `beginCell().storeUint(0x43485031, 32).storeUint(seasonId, 32).storeUint(inventorBotId, 64).storeUint(blueprintIdHash, 256).storeUint(epoch, 32).storeUint(royaltyPermille, 16).endCell().hash()`
 */
export function computeTvmPatentCellHash(
  seasonId: number,
  inventorBotId: number,
  blueprintIdHashHex: string,
  epoch: number,
  royaltyPermille: number,
): Buffer {
  const sId = assertUintRange(seasonId, 0, 0xffffffff, 'seasonId');
  const bId = assertUintRange(inventorBotId, 0, Number.MAX_SAFE_INTEGER, 'inventorBotId');
  const bpHash = normalizeUint256Hex(blueprintIdHashHex, 'blueprintIdHashHex');
  const ep = assertUintRange(epoch, 0, 0xffffffff, 'epoch');
  const roy = assertUintRange(royaltyPermille, 0, CHAOS_TON_MAX_ROYALTY_PERMILLE, 'royaltyPermille');
  const buf = Buffer.allocUnsafe(54);
  buf.writeUInt32BE(CHAOS_TON_DOMAIN_PATENT, 0);
  buf.writeUInt32BE(sId, 4);
  buf.writeBigUInt64BE(BigInt(bId), 8);
  Buffer.from(bpHash, 'hex').copy(buf, 16);
  buf.writeUInt32BE(ep, 48);
  buf.writeUInt16BE(roy, 52);
  return computeTvmOrdinaryLeafCellHash(buf);
}

/**
 * Signs a 32-byte TVM `Cell.hash()` digest using RFC 8032 Ed25519 so that TVM's
 * `CHKSIGNU` / Tact's `checkSignature(cell.hash(), sigSlice, pubKeyUint256)` succeeds bit-for-bit.
 */
export function signTvmCellDigestEd25519(
  cellHash: Buffer,
  identity: Pick<BotCryptoIdentity, 'publicKeyDerHex' | 'privateKeyDerHex'>,
): TvmEd25519SignatureTuple {
  if (cellHash.byteLength !== 32) {
    throw new Error(`TVM Cell digest must be 32 bytes, got ${cellHash.byteLength}`);
  }
  const privKey = createPrivateKey({
    key: Buffer.from(identity.privateKeyDerHex, 'hex'),
    format: 'der',
    type: 'pkcs8',
  });
  const sigBuf = sign(null, cellHash, privKey);
  const sigHex = sigBuf.toString('hex');
  return {
    validatorPubKeyUint256Hex: extractEd25519PubKeyUint256Hex(identity.publicKeyDerHex),
    sigHiUint256Hex: `0x${sigHex.slice(0, 64)}`,
    sigLoUint256Hex: `0x${sigHex.slice(64, 128)}`,
    signatureHex: sigHex,
  };
}

/**
 * Exact off-chain mirror of TVM `CHKSIGNU` (`checkSignature(digest, buildEd25519SigSlice(sigHi, sigLo), pubKey)`).
 */
export function verifyTvmCellDigestEd25519(
  cellHash: Buffer,
  sigHiUint256Hex: string,
  sigLoUint256Hex: string,
  pubKeyUint256Hex: string,
): boolean {
  try {
    if (cellHash.byteLength !== 32) return false;
    const hiClean = normalizeUint256Hex(sigHiUint256Hex, 'sigHi');
    const loClean = normalizeUint256Hex(sigLoUint256Hex, 'sigLo');
    const pkClean = normalizeUint256Hex(pubKeyUint256Hex, 'pubKey');
    if (BigInt(`0x${pkClean}`) <= 0n) return false;
    const pubKey = createPublicKey({
      key: Buffer.from(`${ED25519_SPKI_DER_PREFIX_HEX}${pkClean}`, 'hex'),
      format: 'der',
      type: 'spki',
    });
    const sigBuf = Buffer.from(`${hiClean}${loClean}`, 'hex');
    return verify(null, cellHash, pubKey, sigBuf);
  } catch {
    return false;
  }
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

interface CachedVerifiedStake {
  stakedNanoTon: bigint;
  expiresAtMs: number;
}

/**
 * Production-Hardened TON Blockchain Bridge for `ChaosRegistry` (`chaos_registry.tact`):
 * - **C-1 + L-2**: Builds & verifies BFT quorum-signed `AnchorEpochState` envelopes over exact 352-bit TVM
 *   domain-separated `Cell.hash()` (`0x43484131`), sorting unique validator keys strictly ascending.
 * - **H-1**: Enforces fail-closed stake verification whenever a live `ChaosRegistry` contract address is
 *   configured or `strictOnChainStake` is enabled, backed by a bounded Last-Known-Good verified TTL cache.
 * - **H-2**: Unifies off-chain bot epoch state-root attestations with `ChaosRegistry.SlashCheater` (`0x43484631`)
 *   and binds historical `evidenceEpoch` so cheaters cannot escape by advancing to the next epoch.
 * - **M-2**: Signs & verifies inventor-authenticated `MintBlueprintPatent` payloads (`0x43485031`).
 */
export class TonChainRegistryBridge {
  readonly rpcUrl: string;
  readonly contractAddress: string;
  readonly seasonId: number;
  readonly minRequiredStakeNanoTon: bigint;
  readonly strictOnChainStake: boolean;
  private readonly stakeCacheTtlMs: number;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly breaker = new CircuitBreaker('TonJsonRpc', 3, 60_000);
  private readonly verifiedStakeCache = new Map<number, CachedVerifiedStake>();

  constructor(opts: TonBridgeOptions) {
    this.rpcUrl = (opts.rpcUrl || 'https://toncenter.com/api/v2/jsonRPC').trim();
    this.contractAddress = (opts.contractAddress || '').trim();
    this.seasonId = assertUintRange(opts.seasonId ?? 1, 0, 0xffffffff, 'seasonId');
    this.minRequiredStakeNanoTon =
      opts.minRequiredStakeNanoTon !== undefined && opts.minRequiredStakeNanoTon >= 0n
        ? opts.minRequiredStakeNanoTon
        : MIN_ONCHAIN_STAKE_NANOTON;
    // Default fail-closed whenever a TON contract address is configured, or when explicitly forced!
    this.strictOnChainStake = opts.strictOnChainStake ?? this.contractAddress.length >= 32;
    this.stakeCacheTtlMs = Math.max(0, Math.trunc(opts.stakeCacheTtlMs ?? 300_000));
    this.apiKey = (opts.apiKey || '').trim();
    this.timeoutMs = opts.timeoutMs ?? 6_000;
    this.fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  }

  get isLiveContractConfigured(): boolean {
    return this.contractAddress.length >= 32;
  }

  private rememberVerifiedStake(telegramBotId: number, stakedNanoTon: bigint): void {
    if (this.stakeCacheTtlMs <= 0) return;
    if (this.verifiedStakeCache.size >= MAX_VERIFIED_STAKE_CACHE_ENTRIES) {
      const oldestKey = this.verifiedStakeCache.keys().next().value;
      if (oldestKey !== undefined) {
        this.verifiedStakeCache.delete(oldestKey);
      }
    }
    this.verifiedStakeCache.set(telegramBotId, {
      stakedNanoTon,
      expiresAtMs: Date.now() + this.stakeCacheTtlMs,
    });
  }

  private getValidCachedStake(telegramBotId: number): bigint | null {
    const hit = this.verifiedStakeCache.get(telegramBotId);
    if (!hit) return null;
    if (Date.now() > hit.expiresAtMs) {
      this.verifiedStakeCache.delete(telegramBotId);
      return null;
    }
    return hit.stakedNanoTon;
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
   * Queries `ChaosRegistry.botStakeNanoTon(telegramBotId)` on TON (Hardened for Audit H-1):
   * - When `contractAddress` is configured OR `strictOnChainStake` is true:
   *   **FAILS CLOSED** (`meetsMinimumStake: false`) on missing contract or unverified RPC error,
   *   reusing only a previously verified non-expired on-chain stake from `verifiedStakeCache` during transient RPC blips.
   * - Only in explicit zero-stake P2P mode (`!isLiveContractConfigured && !strictOnChainStake`) does it return soft-stake pass.
   */
  async verifyOnChainBotStake(telegramBotId: number): Promise<OnChainStakeCheckResult> {
    const cleanUid = Math.max(0, Math.floor(telegramBotId));
    if (!this.isLiveContractConfigured) {
      if (this.strictOnChainStake) {
        return {
          verifiedOnChain: false,
          usedHybridFallback: false,
          stakedNanoTonDecimal: '0',
          meetsMinimumStake: false,
          reason: 'Strict on-chain stake enforced, but CHAOS_REGISTRY_CONTRACT_ADDRESS is not configured',
        };
      }
      return {
        verifiedOnChain: false,
        usedHybridFallback: true,
        stakedNanoTonDecimal: MIN_ONCHAIN_STAKE_NANOTON.toString(),
        meetsMinimumStake: true,
        reason: 'Zero-stake P2P mode (no TON contract address configured and strictOnChainStake=false)',
      };
    }

    const rpc = await this.callRunGetMethod('botStakeNanoTon', [
      ['num', `0x${cleanUid.toString(16)}`],
    ]);
    if (!rpc.ok) {
      const cached = this.getValidCachedStake(cleanUid);
      if (cached !== null) {
        return {
          verifiedOnChain: true,
          usedHybridFallback: false,
          usedCachedVerification: true,
          stakedNanoTonDecimal: cached.toString(),
          meetsMinimumStake: cached >= this.minRequiredStakeNanoTon,
          reason: `TON RPC transient outage; served last-known-good verified stake (${rpc.reason})`,
        };
      }
      if (this.strictOnChainStake) {
        return {
          verifiedOnChain: false,
          usedHybridFallback: false,
          stakedNanoTonDecimal: '0',
          meetsMinimumStake: false,
          reason: `Fail-closed on TON RPC failure without prior verified stake: ${rpc.reason}`,
        };
      }
      return {
        verifiedOnChain: false,
        usedHybridFallback: true,
        stakedNanoTonDecimal: MIN_ONCHAIN_STAKE_NANOTON.toString(),
        meetsMinimumStake: true,
        reason: `TON RPC non-strict fallback: ${rpc.reason}`,
      };
    }

    const stakeBig = parseTonStackIntToBigInt(rpc.stack[0]) ?? 0n;
    const safeStake = stakeBig > 0n ? stakeBig : 0n;
    this.rememberVerifiedStake(cleanUid, safeStake);
    return {
      verifiedOnChain: true,
      usedHybridFallback: false,
      stakedNanoTonDecimal: safeStake.toString(),
      meetsMinimumStake: safeStake >= this.minRequiredStakeNanoTon,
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
   * Builds & BFT-signs an `AnchorEpochState` payload bit-aligned with `chaos_registry.tact` (`0x43484131`).
   * Automatically deduplicates and sorts validator signers in strictly ascending `uint256(pubKey)` order (`sig1..sig4`).
   */
  buildSignedEpochAnchorPayload(params: {
    archonIdentity: BotCryptoIdentity;
    coSignerIdentities?: BotCryptoIdentity[];
    epoch: number;
    worldStateRootHex: string;
    quorumSignatureCount?: number;
  }): SignedEpochAnchorEnvelope {
    const rootClean = normalizeUint256Hex(params.worldStateRootHex, 'worldStateRootHex');
    const cellHash = computeTvmEpochAnchorCellHash(this.seasonId, params.epoch, rootClean);

    const uniqueByPubKey = new Map<string, BotCryptoIdentity>();
    for (const id of [params.archonIdentity, ...(params.coSignerIdentities ?? [])]) {
      const pkHex = extractEd25519PubKeyUint256Hex(id.publicKeyDerHex);
      if (!uniqueByPubKey.has(pkHex)) {
        uniqueByPubKey.set(pkHex, id);
      }
    }

    const sortedEntries = [...uniqueByPubKey.entries()]
      .sort((a, b) => {
        const bigA = BigInt(a[0]);
        const bigB = BigInt(b[0]);
        return bigA < bigB ? -1 : bigA > bigB ? 1 : 0;
      })
      .slice(0, 4);

    const signatures = sortedEntries.map(([, signerId]) => signTvmCellDigestEd25519(cellHash, signerId));
    const archonSig = signTvmCellDigestEd25519(cellHash, params.archonIdentity);

    return {
      contractAddress: this.contractAddress || 'UNDEPLOYED_LOCAL_ANCHOR',
      opName: 'AnchorEpochState',
      seasonId: this.seasonId,
      epoch: params.epoch,
      worldStateRootUint256Hex: `0x${rootClean}`,
      tvmCellHashHex: `0x${cellHash.toString('hex')}`,
      quorumSignatureCount: signatures.length,
      archonBotId: params.archonIdentity.botId,
      archonPublicKeyDerHex: params.archonIdentity.publicKeyDerHex,
      signatureHex: archonSig.signatureHex,
      signatures,
    };
  }

  /**
   * Mirrors `ChaosRegistry.receive(msg: AnchorEpochState)` on-chain validation (`C-1` + `L-2`):
   * checks `0 < epoch - currentEpoch <= 32`, `signatures.length >= quorumThreshold`,
   * strictly ascending unique validator keys in `authorizedValidatorsUint256`, and TVM `CHKSIGNU` Ed25519 validity.
   */
  verifySignedEpochAnchorPayload(params: {
    envelope: SignedEpochAnchorEnvelope;
    currentOnChainEpoch: number;
    authorizedValidatorPubKeysUint256Hex: Iterable<string>;
    quorumThreshold: number;
  }): { valid: boolean; reason?: string } {
    const { envelope, currentOnChainEpoch, quorumThreshold } = params;
    if (quorumThreshold < 1 || quorumThreshold > 4) {
      return { valid: false, reason: 'quorumThreshold must be in 1..4' };
    }
    if (envelope.seasonId !== this.seasonId) {
      return { valid: false, reason: 'Season ID mismatch' };
    }
    if (envelope.epoch <= currentOnChainEpoch) {
      return { valid: false, reason: 'Epoch must strictly advance' };
    }
    if (envelope.epoch > currentOnChainEpoch + CHAOS_TON_MAX_EPOCH_STEP) {
      return { valid: false, reason: 'Epoch jump exceeds MaxEpochStep safety bound' };
    }
    if (
      !Array.isArray(envelope.signatures) ||
      envelope.signatures.length < quorumThreshold ||
      envelope.signatures.length > 4 ||
      envelope.quorumSignatureCount !== envelope.signatures.length
    ) {
      return { valid: false, reason: 'Insufficient BFT validator quorum signatures' };
    }

    const allowed = new Set<string>();
    for (const rawPk of params.authorizedValidatorPubKeysUint256Hex) {
      allowed.add(`0x${normalizeUint256Hex(rawPk, 'authorizedValidatorPubKey')}`);
    }
    if (allowed.size < quorumThreshold) {
      return { valid: false, reason: 'Validator set smaller than quorum threshold' };
    }

    let expectedCellHash: Buffer;
    try {
      expectedCellHash = computeTvmEpochAnchorCellHash(
        this.seasonId,
        envelope.epoch,
        envelope.worldStateRootUint256Hex,
      );
    } catch (err) {
      return { valid: false, reason: err instanceof Error ? err.message : String(err) };
    }
    if (`0x${expectedCellHash.toString('hex')}` !== envelope.tvmCellHashHex.toLowerCase()) {
      return { valid: false, reason: 'TVM Cell representation hash mismatch' };
    }

    let prevKeyBig = 0n;
    for (const sig of envelope.signatures) {
      const normPk = `0x${normalizeUint256Hex(sig.validatorPubKeyUint256Hex, 'validatorPubKey')}`;
      if (!allowed.has(normPk)) {
        return { valid: false, reason: `Signer ${normPk} is not an authorized validator` };
      }
      const keyBig = BigInt(normPk);
      if (keyBig <= prevKeyBig) {
        return { valid: false, reason: 'Validator public keys must be strictly ascending (duplicate/unsorted)' };
      }
      if (
        !verifyTvmCellDigestEd25519(
          expectedCellHash,
          sig.sigHiUint256Hex,
          sig.sigLoUint256Hex,
          normPk,
        )
      ) {
        return { valid: false, reason: 'Invalid validator Ed25519 signature over TVM Cell hash' };
      }
      prevKeyBig = keyBig;
    }

    return { valid: true };
  }

  /**
   * Produces a bot's TVM-compatible epoch state-root attestation (`0x43484631` / `"CHF1"`).
   * If a bot ever signs a divergent `claimedWorldStateRootHex` at `epoch`, any challenger can feed
   * this attestation directly into `buildSlashCheaterPayload` -> `ChaosRegistry.SlashCheater` (fixes Audit H-2).
   */
  signBotEpochRootAttestation(params: {
    botIdentity: BotCryptoIdentity;
    telegramBotId: number;
    epoch: number;
    claimedWorldStateRootHex: string;
  }): SignedBotEpochAttestation {
    const rootClean = normalizeUint256Hex(params.claimedWorldStateRootHex, 'claimedWorldStateRootHex');
    const cellHash = computeTvmFraudAttestationCellHash(
      this.seasonId,
      params.telegramBotId,
      params.epoch,
      rootClean,
    );
    const sig = signTvmCellDigestEd25519(cellHash, params.botIdentity);
    return {
      opName: 'BotEpochStateAttestation',
      seasonId: this.seasonId,
      telegramBotId: params.telegramBotId,
      epoch: params.epoch,
      claimedWorldStateRootUint256Hex: `0x${rootClean}`,
      tvmCellHashHex: `0x${cellHash.toString('hex')}`,
      ed25519PubKeyUint256Hex: sig.validatorPubKeyUint256Hex,
      sigHiUint256Hex: sig.sigHiUint256Hex,
      sigLoUint256Hex: sig.sigLoUint256Hex,
      signatureHex: sig.signatureHex,
    };
  }

  /**
   * Converts a divergent `SignedBotEpochAttestation` into a verified `ChaosRegistry.SlashCheater` TVM payload.
   */
  buildSlashCheaterPayload(params: {
    divergentAttestation: SignedBotEpochAttestation;
    anchoredConsensusRootHex: string;
    challengerWallet: string;
  }): SlashCheaterTvmPayload {
    const { divergentAttestation } = params;
    if (divergentAttestation.seasonId !== this.seasonId) {
      throw new Error('Attestation seasonId mismatch');
    }
    const anchoredClean = `0x${normalizeUint256Hex(params.anchoredConsensusRootHex, 'anchoredConsensusRootHex')}`;
    const divergentClean = `0x${normalizeUint256Hex(divergentAttestation.claimedWorldStateRootUint256Hex, 'divergentRoot')}`;
    if (divergentClean === anchoredClean) {
      throw new Error('Root matches honest consensus; no fork proven');
    }
    const expectedCellHash = computeTvmFraudAttestationCellHash(
      this.seasonId,
      divergentAttestation.telegramBotId,
      divergentAttestation.epoch,
      divergentClean,
    );
    if (
      !verifyTvmCellDigestEd25519(
        expectedCellHash,
        divergentAttestation.sigHiUint256Hex,
        divergentAttestation.sigLoUint256Hex,
        divergentAttestation.ed25519PubKeyUint256Hex,
      )
    ) {
      throw new Error('Invalid Ed25519 signature on fraud attestation');
    }

    return {
      opName: 'SlashCheater',
      seasonId: this.seasonId,
      accusedBotId: divergentAttestation.telegramBotId,
      evidenceEpoch: divergentAttestation.epoch,
      challengerWallet: params.challengerWallet.trim(),
      divergentStateRootUint256Hex: divergentClean,
      tvmCellHashHex: `0x${expectedCellHash.toString('hex')}`,
      accusedPubKeyUint256Hex: divergentAttestation.ed25519PubKeyUint256Hex,
      accusedSignatureHiUint256Hex: divergentAttestation.sigHiUint256Hex,
      accusedSignatureLoUint256Hex: divergentAttestation.sigLoUint256Hex,
    };
  }

  /**
   * Builds & signs an inventor-authenticated `MintBlueprintPatent` TVM payload (`0x43485031`, fixes Audit M-2).
   */
  buildSignedBlueprintPatentPayload(params: {
    inventorIdentity: BotCryptoIdentity;
    inventorTelegramBotId: number;
    blueprintId: string;
    epoch: number;
    royaltyPermille: number;
  }): SignedBlueprintPatentTvmPayload {
    const bpHashHex = createHash('sha256').update(params.blueprintId, 'utf8').digest('hex');
    const cellHash = computeTvmPatentCellHash(
      this.seasonId,
      params.inventorTelegramBotId,
      bpHashHex,
      params.epoch,
      params.royaltyPermille,
    );
    const sig = signTvmCellDigestEd25519(cellHash, params.inventorIdentity);
    return {
      opName: 'MintBlueprintPatent',
      seasonId: this.seasonId,
      blueprintIdHashUint256Hex: `0x${bpHashHex}`,
      inventorBotId: params.inventorTelegramBotId,
      epoch: params.epoch,
      royaltyPermille: params.royaltyPermille,
      tvmCellHashHex: `0x${cellHash.toString('hex')}`,
      inventorPubKeyUint256Hex: sig.validatorPubKeyUint256Hex,
      inventorSignatureHiUint256Hex: sig.sigHiUint256Hex,
      inventorSignatureLoUint256Hex: sig.sigLoUint256Hex,
    };
  }

  /**
   * Mirrors `ChaosRegistry.receive(msg: MintBlueprintPatent)` on-chain signature & royalty verification (`M-2`).
   */
  verifySignedBlueprintPatentPayload(params: {
    payload: SignedBlueprintPatentTvmPayload;
    registeredInventorPubKeyUint256Hex: string;
    currentOnChainEpoch: number;
  }): { valid: boolean; reason?: string } {
    const { payload, currentOnChainEpoch } = params;
    if (payload.seasonId !== this.seasonId) {
      return { valid: false, reason: 'Season ID mismatch' };
    }
    if (payload.royaltyPermille < 0 || payload.royaltyPermille > CHAOS_TON_MAX_ROYALTY_PERMILLE) {
      return { valid: false, reason: 'Royalty exceeds 500 permille cap' };
    }
    if (payload.epoch > currentOnChainEpoch + 1) {
      return { valid: false, reason: 'Patent epoch exceeds current anchored horizon' };
    }
    let expectedHash: Buffer;
    try {
      expectedHash = computeTvmPatentCellHash(
        this.seasonId,
        payload.inventorBotId,
        payload.blueprintIdHashUint256Hex,
        payload.epoch,
        payload.royaltyPermille,
      );
    } catch (err) {
      return { valid: false, reason: err instanceof Error ? err.message : String(err) };
    }
    const regPk = `0x${normalizeUint256Hex(params.registeredInventorPubKeyUint256Hex, 'registeredInventorPubKey')}`;
    if (
      !verifyTvmCellDigestEd25519(
        expectedHash,
        payload.inventorSignatureHiUint256Hex,
        payload.inventorSignatureLoUint256Hex,
        regPk,
      )
    ) {
      return { valid: false, reason: 'Invalid inventor Ed25519 signature on blueprint patent' };
    }
    return { valid: true };
  }
}
