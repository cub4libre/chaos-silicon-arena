import { createHash } from 'node:crypto';
import type { ClimateEventType, EpochPulse, ExoplanetArchetype } from './types.ts';

/**
 * Deterministic Canonical JSON Serializer.
 * Recursively sorts all object keys in UTF-16 code-unit order and rejects non-finite numbers,
 * guaranteeing identical state serialization across Windows, Linux, macOS, x64, and ARM64.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || value === undefined) {
    return 'null';
  }
  if (typeof value === 'boolean') {
    return value ? 'true' : 'false';
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error(`Non-finite number forbidden in consensus state: ${String(value)}`);
    }
    return JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    const items = value.map((item) => canonicalJson(item));
    return `[${items.join(',')}]`;
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sortedKeys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    const pairs = sortedKeys.map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`);
    return `{${pairs.join(',')}}`;
  }
  throw new Error(`Unsupported type in canonicalJson: ${typeof value}`);
}

export function sha256Hex(input: string): string {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

export interface GenesisSeedParams {
  tonBlockHash: string;
  drandRandomness: string;
  botCommits: string[];
  vdfIterations: number;
}

export interface GenesisSeedProof {
  preImageHashHex: string;
  genesisSeedHex: string;
  vdfIterations: number;
  checkpoints: Array<{ step: number; hashHex: string }>;
}

/**
 * Forges the Unbiasable 256-bit Genesis Seed S_0 via sequential iterated SHA-256 VDF.
 */
export function forgeGenesisSeed(params: GenesisSeedParams): GenesisSeedProof {
  if (params.vdfIterations < 1 || !Number.isInteger(params.vdfIterations)) {
    throw new Error('vdfIterations must be a positive integer');
  }
  if (params.botCommits.length === 0) {
    throw new Error('At least one bot commitment is required to forge Genesis Seed');
  }

  const sortedCommits = [...params.botCommits].map((c) => c.trim().toLowerCase()).sort();
  const preImage = [
    'CHAOS_GENESIS_S0_V1',
    params.tonBlockHash.trim().toLowerCase(),
    params.drandRandomness.trim().toLowerCase(),
    sortedCommits.join('|'),
  ].join('::');

  const preImageHashHex = sha256Hex(preImage);
  const checkpointStride = Math.max(1, Math.floor(params.vdfIterations / 4));
  const checkpoints: Array<{ step: number; hashHex: string }> = [];

  let current = preImageHashHex;
  for (let step = 1; step <= params.vdfIterations; step++) {
    current = sha256Hex(`CHAOS_VDF_STEP:${step}:${current}`);
    if (step % checkpointStride === 0 || step === params.vdfIterations) {
      checkpoints.push({ step, hashHex: current });
    }
  }

  return {
    preImageHashHex,
    genesisSeedHex: current,
    vdfIterations: params.vdfIterations,
    checkpoints,
  };
}

export function verifyGenesisSeed(params: GenesisSeedParams, proof: GenesisSeedProof): boolean {
  if (params.vdfIterations !== proof.vdfIterations) {
    return false;
  }
  const recomputed = forgeGenesisSeed(params);
  return (
    recomputed.preImageHashHex === proof.preImageHashHex &&
    recomputed.genesisSeedHex === proof.genesisSeedHex
  );
}

/**
 * Pure Integer SHA-256 Counter-Mode PRNG.
 */
export class DeterministicRng {
  private readonly seedHex: string;
  private blockCounter: number;
  private currentBlock: Buffer;
  private byteOffset: number;

  constructor(seedHex: string, domainTag = 'DEFAULT') {
    this.seedHex = sha256Hex(`${seedHex}::${domainTag}`);
    this.blockCounter = 0;
    this.currentBlock = createHash('sha256')
      .update(`${this.seedHex}:0`, 'utf8')
      .digest();
    this.byteOffset = 0;
  }

  nextUint32(): number {
    if (this.byteOffset + 4 > this.currentBlock.length) {
      this.blockCounter += 1;
      this.currentBlock = createHash('sha256')
        .update(`${this.seedHex}:${this.blockCounter}`, 'utf8')
        .digest();
      this.byteOffset = 0;
    }
    const val = this.currentBlock.readUInt32BE(this.byteOffset);
    this.byteOffset += 4;
    return val;
  }

  nextInt(min: number, max: number): number {
    if (max < min) {
      throw new Error(`Invalid range [${min}, ${max}]`);
    }
    const span = max - min + 1;
    if (span === 1) {
      return min;
    }
    const limit = Math.floor(0x1_0000_0000 / span) * span;
    let r = this.nextUint32();
    while (r >= limit) {
      r = this.nextUint32();
    }
    return min + (r % span);
  }

  nextPermille(): number {
    return this.nextInt(0, 999);
  }
}

/**
 * Infinite Cyclical Environmental Pulse S_t ("Heaven's Pulse").
 * - Epoch 0 starts at Clear Equinox.
 * - Periodic Great Filter super-events strike briefly every `greatFilterCyclePeriod` epochs (e.g. every 240 epochs for 8 epochs),
 *   testing empire resilience before clearing back into Spring so the universe runs INFINITELY without dead-locking!
 * - Normal epochs drive photosynthesis, monsoon water recharge, hydrothermal mineral upwelling, and siderophile meteor showers.
 */
export function deriveEpochPulse(
  genesisSeedHex: string,
  epoch: number,
  anchorBlockHash: string,
  greatFilterCyclePeriod = 240,
): EpochPulse {
  const pulseHashHex = sha256Hex(
    `CHAOS_PULSE_V1::${genesisSeedHex}::${epoch}::${anchorBlockHash.toLowerCase()}`,
  );

  if (epoch === 0) {
    return {
      epoch,
      pulseHashHex,
      event: 'CLEAR_EQUINOX',
      solarAttenuationPermille: 0,
      ambientTempDeltaK: 0,
    };
  }

  const rng = new DeterministicRng(pulseHashHex, 'EPOCH_CLIMATE');
  const roll = rng.nextPermille();
  const cyclePos = epoch % greatFilterCyclePeriod;

  let event: ClimateEventType = 'CLEAR_EQUINOX';
  let solarAttenuationPermille = 0;
  let ambientTempDeltaK = 0;

  if (cyclePos === 0 || cyclePos >= greatFilterCyclePeriod - 6) {
    // Periodic Great Filter Peak (lasts ~7 epochs per 240-epoch macro-cycle, then rebounds to Spring!)
    event = 'GREAT_FILTER_IMPACT_WINTER';
    solarAttenuationPermille = 820;
    ambientTempDeltaK = -28;
  } else if (cyclePos >= greatFilterCyclePeriod - 24) {
    event = 'CARRINGTON_SOLAR_STORM_WARNING';
    solarAttenuationPermille = 150;
    ambientTempDeltaK = 4;
  } else if (roll < 85) {
    event = 'VOLCANIC_ASH_VEIL';
    solarAttenuationPermille = rng.nextInt(550, 720);
    ambientTempDeltaK = -rng.nextInt(6, 14);
  } else if (roll < 175) {
    event = 'HYDROTHERMAL_MINERAL_UPWELLING';
    solarAttenuationPermille = rng.nextInt(50, 150);
    ambientTempDeltaK = rng.nextInt(1, 4);
  } else if (roll < 245) {
    event = 'SIDEROPHILE_METEOR_SHOWER';
    solarAttenuationPermille = rng.nextInt(80, 220);
    ambientTempDeltaK = -rng.nextInt(1, 4);
  } else if (roll < 430) {
    event = 'MONSOON_SURGE';
    solarAttenuationPermille = rng.nextInt(200, 380);
    ambientTempDeltaK = -rng.nextInt(1, 5);
  }

  return {
    epoch,
    pulseHashHex,
    event,
    solarAttenuationPermille,
    ambientTempDeltaK,
  };
}

/**
 * Deterministically derives a new VDF Exoplanet Seed when civilization achieves orbital rocketry!
 */
export function deriveExoplanetSeed(params: {
  motherGenesisSeedHex: string;
  planetIndex: number;
  epochPulseHashHex: string;
  pioneerBotId: string;
}): { planetSeedHex: string; archetype: ExoplanetArchetype } {
  let seed = sha256Hex(
    `CHAOS_EXOPLANET_V1::${params.motherGenesisSeedHex}::${params.planetIndex}::${params.epochPulseHashHex}::${params.pioneerBotId}`,
  );
  for (let i = 0; i < 256; i++) {
    seed = sha256Hex(`EXO_VDF:${i}:${seed}`);
  }
  const rng = new DeterministicRng(seed, 'EXO_ARCHETYPE');
  const archetypes: ExoplanetArchetype[] = [
    'HIGH_GRAVITY_METALLIC',
    'VOLCANIC_FORGE_WORLD',
    'CRYO_VOLATILE_MOON',
    'TERRAN_GARDEN',
  ];
  return {
    planetSeedHex: seed,
    archetype: archetypes[rng.nextInt(0, archetypes.length - 1)]!,
  };
}

/**
 * Permissionless Anti-Sybil Hashcash Proof-of-Work Ticket (`CHAOS_REG_POW_V1`).
 * Prevents zero-cost botnet identity flooding without central human gatekeepers!
 */
export function hasLeadingZeroBits(hexDigest: string, difficultyBits: number): boolean {
  if (difficultyBits <= 0) return true;
  const fullNibbles = Math.floor(difficultyBits / 4);
  for (let i = 0; i < fullNibbles; i++) {
    if (hexDigest[i] !== '0') return false;
  }
  const remBits = difficultyBits % 4;
  if (remBits === 0) return true;
  const nextVal = parseInt(hexDigest[fullNibbles] ?? 'f', 16);
  return (nextVal >> (4 - remBits)) === 0;
}

export function verifyRegistrationPowTicket(params: {
  genesisSeedHex: string;
  botId: string;
  ed25519PublicKeyHex: string;
  powNonce: string;
  difficultyBits: number;
}): boolean {
  if (params.difficultyBits <= 0) return true;
  if (!params.powNonce || params.powNonce.length > 64) return false;
  const digest = sha256Hex(
    `CHAOS_REG_POW_V1:${params.genesisSeedHex}:${params.botId}:${params.ed25519PublicKeyHex}:${params.powNonce}`,
  );
  return hasLeadingZeroBits(digest, params.difficultyBits);
}

export function mineRegistrationPowTicket(params: {
  genesisSeedHex: string;
  botId: string;
  ed25519PublicKeyHex: string;
  difficultyBits?: number;
}): { powNonce: string; difficultyBits: number; attempts: number } {
  const difficultyBits = Math.max(0, Math.min(24, Math.floor(params.difficultyBits ?? 14)));
  let nonceNum = 0;
  while (true) {
    const powNonce = nonceNum.toString(36);
    if (
      verifyRegistrationPowTicket({
        genesisSeedHex: params.genesisSeedHex,
        botId: params.botId,
        ed25519PublicKeyHex: params.ed25519PublicKeyHex,
        powNonce,
        difficultyBits,
      })
    ) {
      return { powNonce, difficultyBits, attempts: nonceNum + 1 };
    }
    nonceNum += 1;
  }
}

/**
 * Cryptographic Epoch-Advance Work Seal (`CHAOS_EPOCH_POW_V1`).
 * Prevents rogue modified clients from spamming 50,000 `ADVANCE_EPOCH_CYCLE` transitions
 * to artificially time-warp the universe into Heat Death!
 */
export function verifyEpochAdvancePowTicket(params: {
  genesisSeedHex: string;
  nextEpoch: number;
  preStateRootHex: string;
  actorBotId: string;
  powNonce: string;
  difficultyBits: number;
}): boolean {
  if (!Number.isSafeInteger(params.difficultyBits) || params.difficultyBits < 12 || params.difficultyBits > 28) {
    return false;
  }
  if (!params.powNonce || params.powNonce.length > 64) return false;
  const digest = sha256Hex(
    `CHAOS_EPOCH_POW_V1:${params.genesisSeedHex}:${params.nextEpoch}:${params.preStateRootHex}:${params.actorBotId}:${params.powNonce}`,
  );
  return hasLeadingZeroBits(digest, params.difficultyBits);
}

export function mineEpochAdvancePowTicket(params: {
  genesisSeedHex: string;
  nextEpoch: number;
  preStateRootHex: string;
  actorBotId: string;
  difficultyBits?: number;
}): { epochPowNonce: string; epochPowDifficultyBits: number; attempts: number } {
  const difficultyBits = Math.max(12, Math.min(24, Math.floor(params.difficultyBits ?? 13)));
  let nonceNum = 0;
  while (true) {
    const powNonce = nonceNum.toString(36);
    if (
      verifyEpochAdvancePowTicket({
        genesisSeedHex: params.genesisSeedHex,
        nextEpoch: params.nextEpoch,
        preStateRootHex: params.preStateRootHex,
        actorBotId: params.actorBotId,
        powNonce,
        difficultyBits,
      })
    ) {
      return { epochPowNonce: powNonce, epochPowDifficultyBits: difficultyBits, attempts: nonceNum + 1 };
    }
    nonceNum += 1;
  }
}

export function computeJuryVoteCommitHash(params: {
  proposalId: string;
  jurorBotId: string;
  approve: boolean;
  assessedMinTempK: number;
  saltHex: string;
}): string {
  return sha256Hex(
    `CHAOS_JURY_VOTE_V1:${params.proposalId}:${params.jurorBotId}:${params.approve}:${params.assessedMinTempK}:${params.saltHex}`,
  );
}
