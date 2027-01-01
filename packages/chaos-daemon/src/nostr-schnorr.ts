import { createHash, randomBytes } from 'node:crypto';
import { sha256Hex } from '../../chaos-core/src/index.ts';

/**
 * Pure Zero-Dependency `secp256k1` + BIP-340 Schnorr Cryptography for Public Nostr NIP-01 Relays!
 *
 * Ensures every decentralized failover/mesh `EVENT` frame sent by CHAOS carries a 100% genuine,
 * cryptographically verifiable BIP-340 Schnorr signature accepted by strict public Nostr relays
 * (`wss://nos.lol`, `wss://relay.damus.io`, `wss://relay.primal.net`) without ANY npm dependencies!
 */

const SECP_P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const SECP_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const SECP_GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
const SECP_GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;

interface AffinePoint {
  x: bigint;
  y: bigint;
}

function mod(a: bigint, m: bigint = SECP_P): bigint {
  const r = a % m;
  return r >= 0n ? r : r + m;
}

function modPow(base: bigint, exp: bigint, m: bigint = SECP_P): bigint {
  let result = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if ((e & 1n) === 1n) {
      result = (result * b) % m;
    }
    b = (b * b) % m;
    e >>= 1n;
  }
  return result;
}

function modInv(a: bigint, m: bigint = SECP_P): bigint {
  // Extended Euclidean Algorithm (O(log p), ~10x faster than Fermat exponentiation)
  let t = 0n;
  let newT = 1n;
  let r = m;
  let newR = mod(a, m);
  while (newR !== 0n) {
    const q = r / newR;
    [t, newT] = [newT, t - q * newT];
    [r, newR] = [newR, r - q * newR];
  }
  if (r > 1n) {
    throw new Error('Element is not invertible');
  }
  return t < 0n ? t + m : t;
}

function pointAdd(p1: AffinePoint | null, p2: AffinePoint | null): AffinePoint | null {
  if (p1 === null) return p2;
  if (p2 === null) return p1;

  if (p1.x === p2.x) {
    if (mod(p1.y + p2.y) === 0n) {
      return null; // Point at infinity
    }
    // Point doubling: lambda = (3 * x1^2) / (2 * y1) mod p
    const lam = mod(3n * p1.x * p1.x * modInv(2n * p1.y));
    const x3 = mod(lam * lam - 2n * p1.x);
    const y3 = mod(lam * (p1.x - x3) - p1.y);
    return { x: x3, y: y3 };
  }

  const lam = mod((p2.y - p1.y) * modInv(p2.x - p1.x));
  const x3 = mod(lam * lam - p1.x - p2.x);
  const y3 = mod(lam * (p1.x - x3) - p1.y);
  return { x: x3, y: y3 };
}

function pointMul(scalar: bigint, base: AffinePoint = { x: SECP_GX, y: SECP_GY }): AffinePoint | null {
  let k = mod(scalar, SECP_N);
  if (k === 0n) return null;
  let result: AffinePoint | null = null;
  let addend: AffinePoint | null = base;
  while (k > 0n) {
    if ((k & 1n) === 1n) {
      result = pointAdd(result, addend);
    }
    addend = pointAdd(addend, addend);
    k >>= 1n;
  }
  return result;
}

function liftXEvenY(x: bigint): AffinePoint | null {
  if (x <= 0n || x >= SECP_P) return null;
  const c = mod(modPow(x, 3n) + 7n);
  const y = modPow(c, (SECP_P + 1n) / 4n);
  if (mod(y * y) !== c) return null;
  return { x, y: (y & 1n) === 0n ? y : SECP_P - y };
}

function bigIntToBytes32(num: bigint): Buffer {
  const hex = num.toString(16).padStart(64, '0');
  return Buffer.from(hex, 'hex');
}

function bytesToBigInt(buf: Buffer): bigint {
  return BigInt(`0x${buf.toString('hex')}`);
}

const TAG_HASH_CACHE = new Map<string, Buffer>();

export function bip340TaggedHash(tag: string, msg: Buffer): Buffer {
  let tagDigest = TAG_HASH_CACHE.get(tag);
  if (!tagDigest) {
    tagDigest = createHash('sha256').update(tag, 'utf8').digest();
    TAG_HASH_CACHE.set(tag, tagDigest);
  }
  return createHash('sha256')
    .update(tagDigest)
    .update(tagDigest)
    .update(msg)
    .digest();
}

/**
 * Computes the 32-byte lowercase hex `x-only` BIP-340 public key from a 32-byte private key hex.
 */
export function getBip340PublicKeyHex(privKey32Hex: string): string {
  const d0 = BigInt(`0x${privKey32Hex}`);
  if (d0 <= 0n || d0 >= SECP_N) {
    throw new Error('secp256k1 secret scalar out of range [1, n-1]');
  }
  const P = pointMul(d0);
  if (!P) throw new Error('Invalid point at infinity');
  return P.x.toString(16).padStart(64, '0');
}

/**
 * Signs a 32-byte message hash hex according to exact Bitcoin BIP-340 specification.
 * Returns a 64-byte (128-hex-char) lowercase hex Schnorr signature.
 */
export function signBip340Schnorr(
  msg32Hex: string,
  privKey32Hex: string,
  auxRand32Hex?: string,
): string {
  const msgBuf = Buffer.from(msg32Hex, 'hex');
  if (msgBuf.length !== 32) {
    throw new Error('BIP-340 message digest must be 32 bytes');
  }
  const d0 = BigInt(`0x${privKey32Hex}`);
  if (d0 <= 0n || d0 >= SECP_N) {
    throw new Error('BIP-340 private key out of range');
  }
  const P = pointMul(d0);
  if (!P) throw new Error('Invalid public key');

  // Even-Y secret key normalization
  const d = (P.y & 1n) === 0n ? d0 : SECP_N - d0;

  const auxBuf = auxRand32Hex ? Buffer.from(auxRand32Hex, 'hex') : randomBytes(32);
  if (auxBuf.length !== 32) {
    throw new Error('BIP-340 auxRand must be 32 bytes');
  }

  const t = d ^ bytesToBigInt(bip340TaggedHash('BIP0340/aux', auxBuf));
  const pxBytes = bigIntToBytes32(P.x);
  const rand = bip340TaggedHash(
    'BIP0340/nonce',
    Buffer.concat([bigIntToBytes32(t), pxBytes, msgBuf]),
  );
  const k0 = mod(bytesToBigInt(rand), SECP_N);
  if (k0 === 0n) {
    throw new Error('BIP-340 nonce reduced to zero');
  }

  const R = pointMul(k0);
  if (!R) throw new Error('Invalid nonce point');
  const k = (R.y & 1n) === 0n ? k0 : SECP_N - k0;

  const rxBytes = bigIntToBytes32(R.x);
  const e = mod(
    bytesToBigInt(
      bip340TaggedHash('BIP0340/challenge', Buffer.concat([rxBytes, pxBytes, msgBuf])),
    ),
    SECP_N,
  );
  const s = mod(k + e * d, SECP_N);

  return Buffer.concat([rxBytes, bigIntToBytes32(s)]).toString('hex');
}

/**
 * Verifies a 64-byte BIP-340 Schnorr signature against a 32-byte x-only public key and 32-byte message hash.
 */
export function verifyBip340Schnorr(
  msg32Hex: string,
  pubKeyX32Hex: string,
  sig64Hex: string,
): boolean {
  try {
    const msgBuf = Buffer.from(msg32Hex, 'hex');
    const pubBuf = Buffer.from(pubKeyX32Hex, 'hex');
    const sigBuf = Buffer.from(sig64Hex, 'hex');
    if (msgBuf.length !== 32 || pubBuf.length !== 32 || sigBuf.length !== 64) {
      return false;
    }

    const px = bytesToBigInt(pubBuf);
    const P = liftXEvenY(px);
    if (!P) return false;

    const r = bytesToBigInt(sigBuf.subarray(0, 32));
    const s = bytesToBigInt(sigBuf.subarray(32, 64));
    if (r >= SECP_P || s >= SECP_N) return false;

    const e = mod(
      bytesToBigInt(
        bip340TaggedHash(
          'BIP0340/challenge',
          Buffer.concat([sigBuf.subarray(0, 32), pubBuf, msgBuf]),
        ),
      ),
      SECP_N,
    );

    const sG = pointMul(s);
    const minusEP = pointMul(mod(SECP_N - e, SECP_N), P);
    const R = pointAdd(sG, minusEP);
    if (!R || (R.y & 1n) !== 0n || R.x !== r) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export interface SignedNostrNip01Event {
  id: string;
  pubkey: string;
  created_at: number;
  kind: number;
  tags: string[][];
  content: string;
  sig: string;
}

/**
 * Signs a NIP-01 Nostr relay transport envelope using an ephemeral or caller-supplied
 * secp256k1 BIP-340 Schnorr keypair so public Nostr relays validate event framing integrity.
 * NOTE: Nostr NIP-01 signatures authenticate outer relay transport framing ONLY;
 * peer identity & state-transition authority are strictly enforced by inner `Ed25519` signatures!
 */
export function createSignedNostrNip01Event(params: {
  seedMaterial: string;
  content: string;
  kind?: number;
  tags?: string[][];
  createdAtSec?: number;
}): SignedNostrNip01Event {
  // Derive deterministic scalar in [1, n - 1]
  let privBig = mod(BigInt(`0x${sha256Hex(`CHAOS_NOSTR_SECP256K1_V1:${params.seedMaterial}`)}`), SECP_N - 1n) + 1n;
  if (privBig <= 0n || privBig >= SECP_N) privBig = 1n;
  const privHex = privBig.toString(16).padStart(64, '0');
  const pubkey = getBip340PublicKeyHex(privHex);

  const created_at = params.createdAtSec ?? Math.floor(Date.now() / 1000);
  const kind = params.kind ?? 29700;
  const tags = params.tags ?? [['t', 'chaos-silicon-arena-v1']];
  const id = sha256Hex(JSON.stringify([0, pubkey, created_at, kind, tags, params.content]));
  const sig = signBip340Schnorr(id, privHex, sha256Hex(`NOSTR_AUX:${id}`));

  return {
    id,
    pubkey,
    created_at,
    kind,
    tags,
    content: params.content,
    sig,
  };
}

export function verifySignedNostrNip01Event(ev: SignedNostrNip01Event): boolean {
  if (
    !ev ||
    typeof ev.id !== 'string' ||
    !/^[0-9a-f]{64}$/.test(ev.id) ||
    typeof ev.pubkey !== 'string' ||
    !/^[0-9a-f]{64}$/.test(ev.pubkey) ||
    typeof ev.sig !== 'string' ||
    !/^[0-9a-f]{128}$/.test(ev.sig) ||
    typeof ev.created_at !== 'number' ||
    !Number.isFinite(ev.created_at) ||
    typeof ev.kind !== 'number' ||
    !Array.isArray(ev.tags) ||
    typeof ev.content !== 'string'
  ) {
    return false;
  }
  const expectedId = sha256Hex(
    JSON.stringify([0, ev.pubkey, ev.created_at, ev.kind, ev.tags, ev.content]),
  );
  if (expectedId !== ev.id) return false;
  return verifyBip340Schnorr(ev.id, ev.pubkey, ev.sig);
}
