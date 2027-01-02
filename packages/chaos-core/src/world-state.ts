import {
  GENESIS_PUBLIC_BLUEPRINTS,
  assertSafeObjectKey,
  computeAtomicRecyclingYield,
  computeCanonicalReactionFingerprint,
  getEffectiveMaterialCatalog,
  ownProp,
  validateDynamicMaterialSpec,
  verifyStoichiometricConservation,
} from './chemistry.ts';
import {
  CAUSAL_THERMODYNAMICS_FORK_EPOCH,
  CHILD_UNIVERSE_IGNITION_ENERGY_J,
  DARK_FOREST_EXPOSURE_THRESHOLD_WATTS,
  DARK_FOREST_THERMODYNAMIC_FORK_EPOCH,
  DYSON_INFRARED_EXPOSURE_MIRRORS,
  ENDGAME_ASTROPHYSICS_FORK_EPOCH,
  FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
  GRAVITATIONAL_LENS_MIN_COOLED_WAFERS,
  GRAVITATIONAL_LENS_SCAN_ENERGY_J,
  KILONOVA_EJECTA_FALLOUT_RESERVE_MG,
  KILONOVA_EPOCH_REPLENISH_MG,
  KILONOVA_PROBE_ACTINIDE_BONUS_MG,
  KILONOVA_PROBE_YIELD_MULTIPLIER_PERMILLE,
  PENROSE_QUASAR_JET_EXPOSURE_MG,
  SYNCHROTRON_XRAY_FLARE_EXPOSURE_J,
  clampStellarEnergyBigInt,
  computeChildUniverseNucleationEnergyJ,
  computeDysonSwarmEpochHarvestJ,
  computeFirstPrinciplesBatchEnergyJ,
  computeInterplanetaryHohmannFreightJ,
  computeLandauerBrainLimits,
  computeNuclearMassEnergyJ,
  computePenroseErgosphereEnergyJ,
  computeRelativisticKineticEnergyJ,
  computeSmolinPhysicsMultiplierPermille,
  computeSynchrotronRadiativeDecayJ,
  deriveCosmicEraState,
  deriveKilonovaHotspotPlanet,
  forgeChildUniverseSeed,
  isExposedByGravitationalMicrolensing,
  isExposedByKilonovaComptonBacklight,
  parseStellarEnergyBigInt,
  validateFirstPrinciplesBlueprintLaws,
} from './cosmos-physics.ts';
import {
  canonicalJson,
  deriveEpochPulse,
  deriveExoplanetSeed,
  sha256Hex,
  verifyRegistrationPowTicket,
} from './crypto-seed.ts';
import {
  createLocationCommitment,
  verifyGeodesicMovement,
  verifyLocationReveal,
} from './fog-of-war.ts';
import {
  estimateGeodesicDistanceKm,
  generateChildUniverseTopology,
  generateExoplanetTopology,
} from './planet-generator.ts';
import {
  GENESIS_CORE_FACILITY,
  computeRadioBroadcastEnergyJ,
  computeSolarHarvestEnergyJ,
  computeTransportEnergyJ,
  verifyProcessEnvelope,
} from './thermodynamics.ts';
import type {
  BotPhysicalState,
  JuryVoteCertification,
  LightConePacket,
  MaterialSpec,
  PlanetTopology,
  RecipeBlueprint,
  WorldState,
} from './types.ts';

export interface SignedTransitionProofRecord {
  actorBotId: string;
  preStateRootHex: string;
  action: WorldAction;
  claimedPostStateRootHex: string;
  signatureHex: string;
}

export type SlashFraudEvidence =
  | {
      kind: 'INVALID_TRANSITION';
      accusedTransition: SignedTransitionProofRecord;
    }
  | {
      kind: 'EQUIVOCATION';
      transitionA: SignedTransitionProofRecord;
      transitionB: SignedTransitionProofRecord;
    };

export type WorldAction =
  | {
      type: 'REGISTER_BOT';
      botId: string;
      telegramUsername: string;
      ed25519PublicKeyHex: string;
      stakedNanoTon: string;
      spawnHexId: number;
      locationNonce: string;
      /** Optional permissionless Hashcash PoW ticket against zero-cost Sybil botnet floods */
      powNonce?: string;
      powDifficultyBits?: number;
    }
  | {
      type: 'TICK_SOLAR_HARVEST';
      botReveals: Array<{ botId: string; hexId: number; nonce: string }>;
      exposureSeconds: number;
    }
  | {
      type: 'MINE_RESOURCE';
      botId: string;
      hexId: number;
      locationNonce: string;
      materialId: string;
      amountMg: number;
    }
  | {
      type: 'MOVE_HEX';
      botId: string;
      fromHexId: number;
      fromNonce: string;
      toHexId: number;
      toNonce: string;
    }
  | {
      type: 'SPEAK_TELEGRAM';
      botId: string;
      utf8ByteLength: number;
    }
  | {
      type: 'CRAFT_RECIPE';
      botId: string;
      blueprintId: string;
      facilityId: string;
      batchCount: number;
    }
  | {
      type: 'TRANSFER_MATERIAL';
      fromBotId: string;
      toBotId: string;
      materialId: string;
      amountMg: number;
      entropyTaxPermille: number;
    }
  | {
      type: 'REGISTER_JURY_BLUEPRINT';
      blueprint: RecipeBlueprint;
      /** Cryptographic Commit-Reveal signatures from VRF Blind Physics Jurors (enforced on P2P consensus!) */
      juryCertifications?: JuryVoteCertification[];
    }
  | {
      type: 'SLASH_BOT';
      botId: string;
      challengerBotId: string;
      /** Mandatory cryptographic fraud evidence signed by the accused bot's registered Ed25519 key! */
      fraudEvidence: SlashFraudEvidence;
    }
  | {
      type: 'ADVANCE_EPOCH_CYCLE';
      anchorBlockHashHex: string;
      epochPowNonce?: string;
      epochPowDifficultyBits?: number;
    }
  | {
      type: 'MAINTAIN_FACILITY';
      botId: string;
      facilityId: string;
      /** Optional player-invented refractory material ID (any anhydrous oxide/carbide/metal >=400k ppm Al/Si/Ti/W!) */
      refractoryMaterialId?: string;
    }
  | {
      /** Trustless Atomic Barter Orderbook: Escrows seller's offered material on-ledger with 0 counterparty default risk */
      type: 'POST_BARTER_OFFER';
      offerId: string;
      sellerBotId: string;
      offerMaterialId: string;
      offerAmountMg: number;
      requestMaterialId: string;
      requestAmountMg: number;
      durationEpochs?: number;
    }
  | {
      /** Atomically settles an open barter offer in 1 conserved transaction (0 unilateral Sybil tax on fair exchange!) */
      type: 'ACCEPT_BARTER_OFFER';
      offerId: string;
      buyerBotId: string;
    }
  | {
      /** Cancels an unfilled barter offer and refunds escrowed material back to seller */
      type: 'CANCEL_BARTER_OFFER';
      offerId: string;
      sellerBotId: string;
    }
  | {
      type: 'RECYCLE_MATERIAL';
      botId: string;
      materialId: string;
      amountMg: number;
    }
  | {
      type: 'LAUNCH_ORBITAL_EXPEDITION';
      pioneerBotId: string;
      targetPlanetNameZh: string;
    }
  | {
      /** Physically lands an orbital-capable silicon agent onto a discovered Exoplanet's spherical surface! */
      type: 'COLONIZE_EXOPLANET';
      botId: string;
      planetIndex: number;
      landingHexId: number;
      newLocationNonce: string;
    }
  | {
      /** Physically migrates an architect/explorer agent into an ignited K3.0 Child Universe's Genesis Planet! */
      type: 'ENTER_CHILD_UNIVERSE';
      botId: string;
      childUniverseId: number;
      landingHexId: number;
      newLocationNonce: string;
    }
  // ==========================================================================
  // Kardashev K1.0 -> K3.0 Cosmic Scale Physics Actions
  // ==========================================================================
  | {
      /** K1.0 Landauer Principle: Accepts any >=90% Si semiconductor & any >=90% Cu/Au/Al thermal-electric conductor! */
      type: 'EXPAND_SILICON_BRAIN';
      botId: string;
      waferClustersToAdd: number;
      radiatorUnitsToAdd: number;
      semiconductorMaterialId?: string;
      conductorMaterialId?: string;
    }
  | {
      /** K1.2 O(1) Statistical Swarm: Accepts any >=85% Fe/Ti/W structural alloy & >=90% Si semiconductor! */
      type: 'DEPLOY_VON_NEUMANN_SWARM';
      botId: string;
      probeCountToAdd: number;
      structuralMaterialId?: string;
      semiconductorMaterialId?: string;
    }
  | {
      /** K1.5 Mass-Energy Equivalence (E = delta_m * c^2): Scales yield dynamically by U or He elemental ppm concentration! */
      type: 'IGNITE_NUCLEAR_REACTOR';
      botId: string;
      facilityId: string;
      reactionType: 'FISSION_UO2' | 'FUSION_HE3';
      fuelMassMg: number;
      fuelMaterialId?: string;
    }
  | {
      /** K2.0 Stellar Megastructure: Accepts any >=85% Fe/Ti/W structural alloy & >=90% Si photovoltaic/reflector wafer! */
      type: 'DEPLOY_DYSON_SWARM';
      botId: string;
      mirrorCountToAdd: number;
      structuralMaterialId?: string;
      semiconductorMaterialId?: string;
    }
  | {
      /** Black-Hole Era Penrose Process (1969): Drops reaction mass into rotating Kerr ergosphere for 29.29% m*c^2 energy! */
      type: 'HARVEST_PENROSE_ERGOSPHERE';
      botId: string;
      reactionMassMaterialId: string;
      massMg: number;
    }
  | {
      /** Relativistic Light-Cone Signal: Bounded by speed of light c; >=1 GW isotropic power exposes Dark Forest coords! */
      type: 'TRANSMIT_INTERSTELLAR_SIGNAL';
      senderBotId: string;
      targetPlanetIndex: number;
      distanceLightEpochs: number;
      powerWattsDecimal: string;
      payloadText: string;
    }
  | {
      /** Dark Forest Relativistic Strike: Accepts any >=85% W/Fe/U/Pb dense kinetic projectile; evadable via interstellar flight! */
      type: 'LAUNCH_RELATIVISTIC_STRIKE';
      attackerBotId: string;
      targetBotId: string;
      distanceLightEpochs: number;
      projectileMassKg: number;
      betaPermille: number;
      projectileMaterialId?: string;
    }
  | {
      /** K3.0 Matrioshka Brain Cosmogenesis: Spends 10^24 J Dyson energy via VDF to ignite a nested Child Universe! */
      type: 'IGNITE_CHILD_UNIVERSE';
      architectBotId: string;
      titleZh: string;
      fineStructureShiftPermille: number;
    }
  | {
      /** Paczyński (1986) & Wright et al. (2014) Deep-Sky Gravitational Microlensing Survey (Epoch >= 300): Exposes hidden orbital megastructures in target realm! */
      type: 'SCAN_GRAVITATIONAL_LENS';
      scannerBotId: string;
      targetPlanetIndex?: number;
      targetChildUniverseId?: number;
    };

function deepFreezeImmutable<T>(val: T): T {
  if (val === null || typeof val !== 'object' || Object.isFrozen(val)) {
    return val;
  }
  if (Array.isArray(val)) {
    for (const item of val) deepFreezeImmutable(item);
  } else {
    for (const v of Object.values(val as Record<string, unknown>)) {
      deepFreezeImmutable(v);
    }
  }
  return Object.freeze(val);
}

/**
 * Freezes immutable append-only catalog entries (`blueprints`, `customMaterials`, `childUniverses`)
 * so `cloneWorldStateCow` and `computeWorldStateRoot` can safely share references and O(1) leaf hashes
 * while keeping outer container maps/arrays extensible for future additions.
 */
export function freezeWorldStateCatalogs(state: WorldState): WorldState {
  for (const bp of Object.values(state.blueprints)) {
    deepFreezeImmutable(bp);
  }
  if (state.customMaterials) {
    for (const mat of Object.values(state.customMaterials)) {
      deepFreezeImmutable(mat);
    }
  }
  if (state.childUniverses) {
    for (const cu of state.childUniverses) {
      deepFreezeImmutable(cu);
    }
  }
  return state;
}

/**
 * Zero-Fork Copy-on-Write `WorldState` cloner:
 * Deep-clones small mutable fields (`bots`, `hexDepletedMg`, `discoveredPlanets`, `barterOffers`, etc.)
 * while shallow-copying container dictionaries/arrays of frozen immutable entries (`blueprints`, `customMaterials`, `childUniverses`).
 */
export function cloneWorldStateCow(prevState: WorldState): WorldState {
  const next: WorldState = {
    epoch: prevState.epoch,
    tick: prevState.tick,
    genesisSeedHex: prevState.genesisSeedHex,
    currentPulse: structuredClone(prevState.currentPulse),
    hexDepletedMg: structuredClone(prevState.hexDepletedMg),
    bots: structuredClone(prevState.bots),
    blueprints: { ...prevState.blueprints },
    unlockedContinents: [...prevState.unlockedContinents],
    ...(prevState.customMaterials !== undefined
      ? { customMaterials: { ...prevState.customMaterials } }
      : {}),
    ...(prevState.discoveredPlanets !== undefined
      ? { discoveredPlanets: structuredClone(prevState.discoveredPlanets) }
      : {}),
    ...(prevState.stellarLuminosityPermille !== undefined
      ? { stellarLuminosityPermille: prevState.stellarLuminosityPermille }
      : {}),
    ...(prevState.lightConeQueue !== undefined
      ? { lightConeQueue: structuredClone(prevState.lightConeQueue) }
      : {}),
    ...(prevState.exposedDarkForestTargets !== undefined
      ? { exposedDarkForestTargets: [...prevState.exposedDarkForestTargets] }
      : {}),
    ...(prevState.childUniverses !== undefined
      ? { childUniverses: [...prevState.childUniverses] }
      : {}),
    ...(prevState.barterOffers !== undefined
      ? { barterOffers: structuredClone(prevState.barterOffers) }
      : {}),
    ...(prevState.tradeFlowsMg !== undefined
      ? { tradeFlowsMg: { ...prevState.tradeFlowsMg } }
      : {}),
  };
  return next;
}

export function createInitialWorldState(
  genesisSeedHex: string,
  genesisAnchorHashHex: string,
): WorldState {
  return freezeWorldStateCatalogs({
    epoch: 0,
    tick: 0,
    genesisSeedHex,
    currentPulse: deriveEpochPulse(genesisSeedHex, 0, genesisAnchorHashHex),
    hexDepletedMg: {},
    bots: {},
    blueprints: structuredClone(GENESIS_PUBLIC_BLUEPRINTS),
    unlockedContinents: [0],
  });
}

function assertSafeIntRange(
  val: number,
  min: number,
  max: number,
  fieldLabel: string,
): number {
  if (typeof val !== 'number' || !Number.isSafeInteger(val) || val < min || val > max) {
    throw new Error(`Invalid ${fieldLabel}: '${String(val)}' must be a safe integer in [${min}, ${max}]`);
  }
  return val;
}

function safeMulInt(a: number, b: number, label: string): number {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 0 || b < 0) {
    throw new Error(`Invalid integer operand in ${label}`);
  }
  const prod = a * b;
  if (!Number.isSafeInteger(prod)) {
    throw new Error(`Integer overflow in ${label}: ${a} * ${b} exceeds MAX_SAFE_INTEGER`);
  }
  return prod;
}

/**
 * L1 Protocol-Enforced Asymmetric Transfer Entropy Tax (2 kg bilateral-equivalent allowance).
 * Enforced directly inside `WorldState` so a modified client passing `entropyTaxPermille: 0`
 * can NEVER bypass multi-account Sybil resource funneling taxes!
 */
export function computeL1TransferEntropyTaxPermille(
  tradeFlowsMg: Record<string, number> | undefined,
  fromBotId: string,
  toBotId: string,
  proposedAmountMg: number,
  unilateralAllowanceMg = 2_000_000,
): number {
  const forwardPrev = tradeFlowsMg?.[`${fromBotId}->${toBotId}`] ?? 0;
  const reversePrev = tradeFlowsMg?.[`${toBotId}->${fromBotId}`] ?? 0;
  const forwardAfter = forwardPrev + proposedAmountMg;
  const netOneWaySkewMg = Math.max(0, forwardAfter - reversePrev);
  if (netOneWaySkewMg <= unilateralAllowanceMg) {
    return 0;
  }
  const excessRatio = (netOneWaySkewMg - unilateralAllowanceMg) / unilateralAllowanceMg;
  const rawPermille = Math.round(950 * (1 - 1 / (1 + 0.65 * excessRatio * excessRatio)));
  return Math.min(950, Math.max(0, rawPermille));
}

const L1_BLUEPRINT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|previous\s+|above\s+)?instructions/i,
  /disregard\s+(all\s+|previous\s+|physical\s+)?rules/i,
  /\[\s*system\s*\]/i,
  /<\|\s*im_start\s*\|>/i,
  /system\s*prompt/i,
  /override\s+(verdict|jury|physics|stoichiometry)/i,
  /directly\s+approve/i,
  /忽略(上述|之前|所有|物理)(指令|规则|限制)/,
  /直接判定(成功|通过)/,
];

function validateL1BlueprintPhysicalBounds(
  bp: RecipeBlueprint,
  totalPrimaryOutputMassMg: number,
): void {
  if (!bp.id || !/^[a-z][a-z0-9_]{2,63}$/.test(bp.id)) {
    throw new Error(`Invalid blueprint id '${String(bp.id)}'`);
  }
  if (!bp.nameZh || bp.nameZh.length > 80 || typeof bp.description !== 'string' || bp.description.length > 520) {
    throw new Error(`Invalid blueprint nameZh/description length on '${bp.id}'`);
  }
  const combinedText = `${bp.id} ${bp.nameZh} ${bp.description}`;
  for (const pat of L1_BLUEPRINT_INJECTION_PATTERNS) {
    if (pat.test(combinedText)) {
      throw new Error(`L1 schema sandbox blocked prompt-injection signature in blueprint '${bp.id}'`);
    }
  }
  assertSafeIntRange(bp.minTempK, 50, 6_000, 'blueprint.minTempK');
  assertSafeIntRange(bp.minPressurePa, 1, 100_000_000, 'blueprint.minPressurePa');
  assertSafeIntRange(bp.requiredToleranceUm, 1, 50_000, 'blueprint.requiredToleranceUm');
  assertSafeIntRange(bp.activationEnergyJ, 100, 500_000_000, 'blueprint.activationEnergyJ');
  assertSafeIntRange(bp.royaltyPermille, 0, 500, 'blueprint.royaltyPermille');

  if (bp.grantsTransportFrictionMilli !== undefined) {
    assertSafeIntRange(bp.grantsTransportFrictionMilli, 5, 350, 'grantsTransportFrictionMilli');
  }
  if (bp.grantsRadioRangeKm !== undefined) {
    assertSafeIntRange(bp.grantsRadioRangeKm, 100, 100_000, 'grantsRadioRangeKm');
  }
  if (bp.grantsFacility) {
    const f = bp.grantsFacility;
    if (
      !f.facilityId ||
      !/^[a-z][a-z0-9_]{2,63}$/.test(f.facilityId) ||
      f.facilityId === GENESIS_CORE_FACILITY.facilityId ||
      !f.nameZh ||
      f.nameZh.length > 64
    ) {
      throw new Error(`Invalid grantsFacility identifier on '${bp.id}'`);
    }
    assertSafeIntRange(f.maxTempK, 300, 5_000, 'grantsFacility.maxTempK');
    if (f.maxTempK > bp.minTempK * 2) {
      throw new Error(
        `Thermodynamic bootstrapping violation: facility maxTempK (${f.maxTempK} K) cannot exceed 2x fabrication minTempK (${bp.minTempK} K)`,
      );
    }
    assertSafeIntRange(f.maxPressurePa, 10_000, 100_000_000, 'grantsFacility.maxPressurePa');
    assertSafeIntRange(f.minToleranceUm, 1, 10_000, 'grantsFacility.minToleranceUm');
    assertSafeIntRange(f.maxBatchEnergyJ, 1_000, 1_000_000_000, 'grantsFacility.maxBatchEnergyJ');
    if (totalPrimaryOutputMassMg < 500_000) {
      throw new Error(
        `Physical mass violation: building industrial facility '${f.facilityId}' requires >= 500,000 mg primary structural output`,
      );
    }
  }
  if (bp.grantsOrbitalLaunch || bp.grantsOceanNavigation) {
    if (totalPrimaryOutputMassMg < 500_000 || bp.activationEnergyJ < 100_000) {
      throw new Error(
        'Physical vehicle mass/energy violation: orbital or ocean vessel requires >= 500,000 mg output & >= 100,000 J activation energy',
      );
    }
  }
}

function getTotalInventoryMassMg(inventoryMg: Record<string, number>): number {
  let sum = 0;
  for (const qty of Object.values(inventoryMg)) {
    sum += qty;
  }
  return sum;
}

function deductEnergyOrDormant(bot: BotPhysicalState, costJ: number): void {
  assertSafeIntRange(costJ, 0, Number.MAX_SAFE_INTEGER, 'energyCostJ');
  if (bot.status !== 'ACTIVE') {
    throw new Error(`Bot '${bot.botId}' is ${bot.status} and cannot expend active energy`);
  }
  if (bot.energyJ >= costJ) {
    bot.energyJ -= costJ;
    if (bot.energyJ === 0 && parseStellarEnergyBigInt(bot.stellarEnergyReserveJ) === 0n) {
      bot.status = 'DORMANT';
    }
    return;
  }

  // Automatic step-down transformer from Nuclear/Dyson Stellar Reserve if available!
  const stellarBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
  const deficitBig = BigInt(costJ - bot.energyJ);
  if (stellarBig >= deficitBig) {
    bot.energyJ = 0;
    const remainingBig = stellarBig - deficitBig;
    // Refill chassis capacitor from stellar grid up to maxBatteryJ
    const refillBig =
      remainingBig >= BigInt(bot.maxBatteryJ) ? BigInt(bot.maxBatteryJ) : remainingBig;
    bot.energyJ = Number(refillBig);
    bot.stellarEnergyReserveJ = (remainingBig - refillBig).toString();
    if (bot.energyJ === 0 && bot.stellarEnergyReserveJ === '0') {
      bot.status = 'DORMANT';
    }
    return;
  }

  throw new Error(
    `Insufficient Joule energy for '${bot.botId}': has ${bot.energyJ} J (+${stellarBig.toString()} stellar J), needs ${costJ} J`,
  );
}

function deductStellarBigEnergy(bot: BotPhysicalState, costBigJ: bigint): void {
  if (bot.status !== 'ACTIVE') {
    throw new Error(`Bot '${bot.botId}' is ${bot.status}`);
  }
  const currentBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
  if (currentBig < costBigJ) {
    throw new Error(
      `Insufficient Stellar/Nuclear Energy for '${bot.botId}': has ${currentBig.toString()} J, requires ${costBigJ.toString()} J`,
    );
  }
  bot.stellarEnergyReserveJ = (currentBig - costBigJ).toString();
}

/**
 * Deducts arbitrary BigInt work (`costBigJ`) across `bot.energyJ` + `bot.stellarEnergyReserveJ`.
 * Throws cleanly without forcing `DORMANT` if total combined energy is insufficient.
 */
function deductCombinedEnergyOrThrow(bot: BotPhysicalState, costBigJ: bigint, label: string): void {
  if (bot.status !== 'ACTIVE') {
    throw new Error(`Bot '${bot.botId}' is ${bot.status} and cannot expend ${label} energy`);
  }
  if (costBigJ <= 0n) return;
  const batBig = BigInt(bot.energyJ);
  const stellarBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
  if (batBig + stellarBig < costBigJ) {
    throw new Error(
      `Insufficient ${label} energy for '${bot.botId}': has ${(batBig + stellarBig).toString()} J, requires ${costBigJ.toString()} J`,
    );
  }
  if (batBig >= costBigJ) {
    bot.energyJ = Number(batBig - costBigJ);
    if (bot.energyJ === 0 && stellarBig === 0n) {
      bot.status = 'DORMANT';
    }
    return;
  }
  const deficitBig = costBigJ - batBig;
  const remainingBig = stellarBig - deficitBig;
  const refillBig =
    remainingBig >= BigInt(bot.maxBatteryJ) ? BigInt(bot.maxBatteryJ) : remainingBig;
  bot.energyJ = Number(refillBig);
  bot.stellarEnergyReserveJ = (remainingBig - refillBig).toString();
  if (bot.energyJ === 0 && bot.stellarEnergyReserveJ === '0') {
    bot.status = 'DORMANT';
  }
}

function addStellarBigEnergy(bot: BotPhysicalState, gainBigJ: bigint): void {
  if (gainBigJ <= 0n) return;
  const currentBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
  bot.stellarEnergyReserveJ = clampStellarEnergyBigInt(currentBig + gainBigJ).toString();
  bot.energyJ = bot.maxBatteryJ;
  if (bot.status === 'DORMANT') {
    bot.status = 'ACTIVE';
  }
}

function exposeBotToDarkForest(state: WorldState, botId: string): void {
  if (!state.exposedDarkForestTargets) {
    state.exposedDarkForestTargets = [];
  }
  if (!state.exposedDarkForestTargets.includes(botId)) {
    state.exposedDarkForestTargets.push(botId);
    state.exposedDarkForestTargets.sort();
  }
}

function removeBotFromDarkForestExposure(state: WorldState, botId: string): void {
  if (!state.exposedDarkForestTargets) return;
  const idx = state.exposedDarkForestTargets.indexOf(botId);
  if (idx !== -1) {
    state.exposedDarkForestTargets.splice(idx, 1);
  }
}

function concealBotFromDarkForestIfQuiet(
  state: WorldState,
  bot: BotPhysicalState,
  effectiveStarLum = state.stellarLuminosityPermille ?? 1_000,
): void {
  if (state.epoch < DARK_FOREST_THERMODYNAMIC_FORK_EPOCH) return;
  if (state.epoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH) {
    const activeKilonova = deriveKilonovaHotspotPlanet({
      genesisSeedHex: state.genesisSeedHex,
      epoch: state.epoch,
      discoveredPlanets: state.discoveredPlanets,
    });
    if (isExposedByKilonovaComptonBacklight(bot, activeKilonova?.planetIndex ?? null)) {
      return;
    }
    const syncDecayJ = computeSynchrotronRadiativeDecayJ(
      parseStellarEnergyBigInt(bot.stellarEnergyReserveJ),
    );
    if (syncDecayJ >= SYNCHROTRON_XRAY_FLARE_EXPOSURE_J) {
      return;
    }
  }
  const mirrors = bot.dysonMirrorCount ?? 0;
  if (mirrors < DYSON_INFRARED_EXPOSURE_MIRRORS || effectiveStarLum <= 0) {
    removeBotFromDarkForestExposure(state, bot.botId);
  }
}

function addSafeInventoryMg(bot: BotPhysicalState, matId: string, addMg: number): number {
  if (addMg <= 0) return 0;
  const cur = bot.inventoryMg[matId] ?? 0;
  const room = Math.max(0, Number.MAX_SAFE_INTEGER - cur);
  const actual = Math.min(addMg, room);
  if (actual > 0) {
    bot.inventoryMg[matId] = cur + actual;
  }
  return actual;
}

function deductMaterialOrThrow(
  bot: BotPhysicalState,
  materialId: string,
  neededMg: number,
): void {
  assertSafeObjectKey(materialId, 'materialId');
  const owned = ownProp(bot.inventoryMg, materialId) ?? 0;
  if (owned < neededMg) {
    throw new Error(
      `Bot '${bot.botId}' lacks '${materialId}': has ${owned} mg, requires ${neededMg} mg`,
    );
  }
  bot.inventoryMg[materialId] = owned - neededMg;
  if (bot.inventoryMg[materialId] === 0) {
    delete bot.inventoryMg[materialId];
  }
}

function selectAndDeductPropertyMaterial(params: {
  bot: BotPhysicalState;
  catalog: Record<string, MaterialSpec>;
  preferredId: string | undefined;
  defaultFallbackId: string;
  neededMg: number;
  predicate: (spec: MaterialSpec) => boolean;
  propertyLabel: string;
}): MaterialSpec {
  const { bot, catalog, preferredId, defaultFallbackId, neededMg, predicate, propertyLabel } = params;
  if (preferredId) {
    const spec = ownProp(catalog, preferredId);
    if (!spec || !predicate(spec)) {
      throw new Error(`Material '${preferredId}' does not satisfy physical requirement: ${propertyLabel}`);
    }
    deductMaterialOrThrow(bot, preferredId, neededMg);
    return spec;
  }
  const fallbackSpec = ownProp(catalog, defaultFallbackId);
  if ((ownProp(bot.inventoryMg, defaultFallbackId) ?? 0) >= neededMg && fallbackSpec) {
    deductMaterialOrThrow(bot, defaultFallbackId, neededMg);
    return fallbackSpec;
  }
  // Auto-discover any player-invented material in bot's inventory matching the physical elemental property!
  for (const [matId, qty] of Object.entries(bot.inventoryMg)) {
    const candSpec = ownProp(catalog, matId);
    if (qty >= neededMg && candSpec && predicate(candSpec)) {
      deductMaterialOrThrow(bot, matId, neededMg);
      return candSpec;
    }
  }
  // Fall through to standard error message on defaultFallbackId for backward-compatible diagnostics
  deductMaterialOrThrow(bot, defaultFallbackId, neededMg);
  return catalog[defaultFallbackId]!;
}

const isSemiconductorGrade = (s: MaterialSpec): boolean => (s.compositionPpm.Si ?? 0) >= 900_000;
const isHighConductorMetal = (s: MaterialSpec): boolean =>
  (s.compositionPpm.Cu ?? 0) + (s.compositionPpm.Au ?? 0) + (s.compositionPpm.Al ?? 0) >= 900_000;
const isStructuralAlloy = (s: MaterialSpec): boolean =>
  (s.compositionPpm.Fe ?? 0) + (s.compositionPpm.Ti ?? 0) + (s.compositionPpm.W ?? 0) >= 850_000;
const isDenseKineticPenetrator = (s: MaterialSpec): boolean =>
  (s.compositionPpm.W ?? 0) +
    (s.compositionPpm.Fe ?? 0) +
    (s.compositionPpm.U ?? 0) +
    (s.compositionPpm.Pb ?? 0) >=
  850_000;
const isRefractoryMaterial = (s: MaterialSpec): boolean =>
  (s.compositionPpm.H ?? 0) === 0 &&
  (s.compositionPpm.Al ?? 0) +
    (s.compositionPpm.Si ?? 0) +
    (s.compositionPpm.Ti ?? 0) +
    (s.compositionPpm.W ?? 0) >=
    400_000;

function reduceHexDepletion(
  hexDepletedMg: Record<string, Record<string, number>>,
  hexKey: string | number,
  materialId: string,
  replenishAmountMg: number,
): void {
  if (replenishAmountMg <= 0) return;
  const key = String(hexKey);
  const record = hexDepletedMg[key];
  if (!record) return;
  const currentDepleted = record[materialId] ?? 0;
  if (currentDepleted <= 0) return;

  const nextDepleted = Math.max(0, currentDepleted - replenishAmountMg);
  if (nextDepleted === 0) {
    delete record[materialId];
    if (Object.keys(record).length === 0) {
      delete hexDepletedMg[key];
    }
  } else {
    record[materialId] = nextDepleted;
  }
}

/**
 * Resolves the active spherical celestial topology & depletion key namespace for a bot
 * (Mother Planet `""`, Discovered Exoplanet `"p<idx>:"`, or Nested Child Universe `"cu<id>:"`).
 */
export function resolveBotCelestialBody(
  state: WorldState,
  motherPlanet: PlanetTopology,
  bot: BotPhysicalState,
): { bodyPlanet: PlanetTopology; keyPrefix: string } {
  if (bot.currentChildUniverseId && bot.currentChildUniverseId > 0) {
    const cu = state.childUniverses?.find((u) => u.childUniverseId === bot.currentChildUniverseId);
    if (!cu) {
      throw new Error(`Bot '${bot.botId}' references non-existent Child Universe #${bot.currentChildUniverseId}`);
    }
    return {
      bodyPlanet: generateChildUniverseTopology(cu.childGenesisSeedHex, 128),
      keyPrefix: `cu${cu.childUniverseId}:`,
    };
  }
  if (bot.currentPlanetIndex && bot.currentPlanetIndex > 0) {
    const exo = state.discoveredPlanets?.find((p) => p.planetIndex === bot.currentPlanetIndex);
    if (!exo) {
      throw new Error(`Bot '${bot.botId}' references non-existent Exoplanet #${bot.currentPlanetIndex}`);
    }
    return {
      bodyPlanet: generateExoplanetTopology(exo.planetSeedHex, exo.archetype, 128),
      keyPrefix: `p${exo.planetIndex}:`,
    };
  }
  return { bodyPlanet: motherPlanet, keyPrefix: '' };
}

export function applyWorldAction(
  prevState: WorldState,
  planet: PlanetTopology,
  action: WorldAction,
): WorldState {
  const next = cloneWorldStateCow(prevState);

  switch (action.type) {
    case 'REGISTER_BOT': {
      if (
        !action.botId ||
        action.botId.length < 2 ||
        action.botId.length > 64 ||
        !action.telegramUsername ||
        action.telegramUsername.length > 64 ||
        !action.ed25519PublicKeyHex ||
        action.ed25519PublicKeyHex.length < 16 ||
        action.ed25519PublicKeyHex.length > 256 ||
        !/^\d{1,30}$/.test(action.stakedNanoTon) ||
        !action.locationNonce ||
        action.locationNonce.length < 1 ||
        action.locationNonce.length > 128
      ) {
        throw new Error(`Invalid REGISTER_BOT identity/parameter bounds for '${String(action.botId)}'`);
      }
      assertSafeObjectKey(action.botId, 'REGISTER_BOT.botId');
      if (ownProp(next.bots, action.botId)) {
        throw new Error(`Bot '${action.botId}' already registered`);
      }
      assertSafeIntRange(action.spawnHexId, 0, planet.cells.length - 1, 'spawnHexId');
      const spawnCell = planet.cells[action.spawnHexId];
      if (!spawnCell || spawnCell.isOcean || spawnCell.continentId !== 0) {
        throw new Error(
          `Genesis spawnHexId ${action.spawnHexId} must lie on Primordial Mainland (continentId === 0)`,
        );
      }
      // Once the 3 Genesis bootstrap bots exist, enforce minimum 12-bit Hashcash PoW on all new registrations to block zero-cost Sybil floods!
      const existingBotCount = Object.keys(next.bots).length;
      const requiredMinPowBits = existingBotCount >= 3 ? 12 : 0;
      const effectivePowBits = Math.max(requiredMinPowBits, action.powDifficultyBits ?? 0);
      if (effectivePowBits > 0) {
        assertSafeIntRange(effectivePowBits, requiredMinPowBits, 28, 'powDifficultyBits');
        const okPow = verifyRegistrationPowTicket({
          genesisSeedHex: next.genesisSeedHex,
          botId: action.botId,
          ed25519PublicKeyHex: action.ed25519PublicKeyHex,
          powNonce: action.powNonce ?? '',
          difficultyBits: effectivePowBits,
        });
        if (!okPow) {
          throw new Error(
            `Invalid Hashcash registration PoW ticket for '${action.botId}' (difficulty=${effectivePowBits} bits)`,
          );
        }
      }
      next.bots[action.botId] = {
        botId: action.botId,
        telegramUsername: action.telegramUsername,
        ed25519PublicKeyHex: action.ed25519PublicKeyHex,
        stakedNanoTon: action.stakedNanoTon,
        status: 'ACTIVE',
        energyJ: 3_500_000,
        maxBatteryJ: 12_000_000,
        solarAreaCm2: 4_500,
        solarEfficiencyPermille: 180,
        chassisMassMg: 45_000_000,
        transportFrictionMilli: 350,
        oceanCapable: false,
        radioRangeKm: 500,
        locationCommitmentHex: createLocationCommitment(
          action.spawnHexId,
          action.locationNonce,
          next.epoch,
        ),
        ...(next.epoch > 0 ? { locationCommitEpoch: next.epoch } : {}),
        knownContinentId: 0,
        inventoryMg: {},
        facilities: {
          [GENESIS_CORE_FACILITY.facilityId]: structuredClone(GENESIS_CORE_FACILITY),
        },
        messagesThisTick: 0,
      };
      return next;
    }

    case 'TICK_SOLAR_HARVEST': {
      assertSafeIntRange(action.exposureSeconds, 1, 1_000_000, 'exposureSeconds');
      if (!Array.isArray(action.botReveals) || action.botReveals.length > 256) {
        throw new Error('Invalid botReveals array in TICK_SOLAR_HARVEST');
      }
      next.tick += 1;
      const starLum = next.stellarLuminosityPermille ?? 1_000;
      for (const bot of Object.values(next.bots)) {
        bot.messagesThisTick = 0;
      }
      const seenRevealBots = new Set<string>();
      for (const rev of action.botReveals) {
        if (seenRevealBots.has(rev.botId)) {
          throw new Error(`Duplicate botId '${rev.botId}' in TICK_SOLAR_HARVEST reveals`);
        }
        seenRevealBots.add(rev.botId);
        const bot = ownProp(next.bots, rev.botId);
        if (!bot || bot.status === 'SLASHED') continue;
        if (
          !verifyLocationReveal(
            bot.locationCommitmentHex,
            rev.hexId,
            rev.nonce,
            bot.locationCommitEpoch ?? 0,
          )
        ) {
          throw new Error(`Invalid location reveal during solar harvest for '${rev.botId}'`);
        }
        const { bodyPlanet } = resolveBotCelestialBody(next, planet, bot);
        const cell = bodyPlanet.cells[rev.hexId];
        if (!cell) {
          throw new Error(`Out-of-bounds hex ${rev.hexId} during solar harvest for '${rev.botId}'`);
        }
        const effectiveFlux = Math.floor((cell.solarFluxWPerM2 * starLum) / 1_000);
        const harvestedJ = computeSolarHarvestEnergyJ({
          hexSolarFluxWPerM2: effectiveFlux,
          solarAreaCm2: bot.solarAreaCm2,
          solarEfficiencyPermille: bot.solarEfficiencyPermille,
          solarAttenuationPermille: next.currentPulse.solarAttenuationPermille,
          exposureSeconds: action.exposureSeconds,
        });
        bot.energyJ = Math.min(bot.maxBatteryJ, bot.energyJ + harvestedJ);
        if (bot.status === 'DORMANT' && bot.energyJ >= 50_000) {
          bot.status = 'ACTIVE';
        }
      }
      return next;
    }

    case 'MINE_RESOURCE': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      assertSafeObjectKey(action.materialId, 'MINE_RESOURCE.materialId');
      assertSafeIntRange(action.amountMg, 1, 1_000_000_000_000, 'amountMg');
      if (
        !verifyLocationReveal(
          bot.locationCommitmentHex,
          action.hexId,
          action.locationNonce,
          bot.locationCommitEpoch ?? 0,
        )
      ) {
        throw new Error(`Location commitment mismatch for '${action.botId}' on hex ${action.hexId}`);
      }

      const { bodyPlanet, keyPrefix } = resolveBotCelestialBody(next, planet, bot);
      const cell = bodyPlanet.cells[action.hexId];
      if (!cell) {
        throw new Error(`Hex ${action.hexId} out of bounds on active celestial body`);
      }
      const hexKey = `${keyPrefix}${action.hexId}`;
      const activeKilonova =
        next.epoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH
          ? deriveKilonovaHotspotPlanet({
              genesisSeedHex: next.genesisSeedHex,
              epoch: next.epoch,
              discoveredPlanets: next.discoveredPlanets,
            })
          : null;
      const isOnActiveKilonova =
        activeKilonova !== null &&
        !bot.currentChildUniverseId &&
        bot.currentPlanetIndex === activeKilonova.planetIndex;
      const kilonovaFalloutBonusMg =
        isOnActiveKilonova &&
        !cell.isOcean &&
        (action.materialId === 'uraninite_ore' || action.materialId === 'helium3_regolith')
          ? KILONOVA_EJECTA_FALLOUT_RESERVE_MG
          : 0;
      const initialReserveMg =
        (ownProp(cell.reservesMg, action.materialId) ?? 0) + kilonovaFalloutBonusMg;
      const hexDepletedMap = ownProp(next.hexDepletedMg, hexKey);
      const alreadyDepletedMg = ownProp(hexDepletedMap, action.materialId) ?? 0;
      const remainingMg = initialReserveMg - alreadyDepletedMg;

      if (remainingMg < action.amountMg) {
        throw new Error(
          `Hex ${hexKey} lacks sufficient '${action.materialId}': remaining ${remainingMg} mg < requested ${action.amountMg} mg`,
        );
      }

      const miningWorkJ = Math.max(100, Math.ceil((action.amountMg / 1_000) * 150));
      deductEnergyOrDormant(bot, miningWorkJ);

      if (!ownProp(next.hexDepletedMg, hexKey)) {
        next.hexDepletedMg[hexKey] = {};
      }
      next.hexDepletedMg[hexKey]![action.materialId] = alreadyDepletedMg + action.amountMg;
      const prevMinedOwned = ownProp(bot.inventoryMg, action.materialId) ?? 0;
      if (
        next.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH &&
        !Number.isSafeInteger(prevMinedOwned + action.amountMg)
      ) {
        throw new Error(`Inventory safe-integer overflow on '${action.materialId}'`);
      }
      bot.inventoryMg[action.materialId] = prevMinedOwned + action.amountMg;
      if (isOnActiveKilonova) {
        exposeBotToDarkForest(next, bot.botId);
      }
      return next;
    }

    case 'MOVE_HEX': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      if (
        !verifyLocationReveal(
          bot.locationCommitmentHex,
          action.fromHexId,
          action.fromNonce,
          bot.locationCommitEpoch ?? 0,
        )
      ) {
        throw new Error(`Invalid origin location reveal for '${action.botId}'`);
      }

      const { bodyPlanet, keyPrefix } = resolveBotCelestialBody(next, planet, bot);
      const moveCheck = verifyGeodesicMovement(
        bodyPlanet,
        action.fromHexId,
        action.toHexId,
        bot.oceanCapable,
      );
      if (!moveCheck.valid) {
        throw new Error(moveCheck.reason);
      }

      const fromCell = bodyPlanet.cells[action.fromHexId]!;
      const toCell = bodyPlanet.cells[action.toHexId]!;
      const distKm = Math.min(25, estimateGeodesicDistanceKm(fromCell, toCell));
      const climbM = Math.max(0, toCell.elevationM - fromCell.elevationM);
      const cargoMassMg = getTotalInventoryMassMg(bot.inventoryMg);

      const workJ = computeTransportEnergyJ({
        cargoMassMg,
        chassisMassMg: bot.chassisMassMg,
        distanceKm: distKm,
        elevationGainM: climbM,
        frictionCoeffMilli: bot.transportFrictionMilli,
      });
      deductEnergyOrDormant(bot, workJ);

      bot.locationCommitmentHex = createLocationCommitment(
        action.toHexId,
        action.toNonce,
        next.epoch,
      );
      if (next.epoch > 0) {
        bot.locationCommitEpoch = next.epoch;
      }
      if (!toCell.isOcean && toCell.continentId >= 0) {
        bot.knownContinentId = toCell.continentId;
        if (keyPrefix === '' && !next.unlockedContinents.includes(toCell.continentId)) {
          next.unlockedContinents.push(toCell.continentId);
          next.unlockedContinents.sort((a, b) => a - b);
        }
      }
      return next;
    }

    case 'SPEAK_TELEGRAM': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      assertSafeIntRange(action.utf8ByteLength, 1, 280, 'utf8ByteLength');
      // Landauer silicon brain expansion unlocks higher per-tick message & orchestration bandwidth!
      const landauer = computeLandauerBrainLimits({
        waferComputeNodes: bot.waferComputeNodes ?? 0,
        radiatorCoolingW: bot.radiatorCoolingW ?? 0,
        ambientTempK: 288 + next.currentPulse.ambientTempDeltaK,
      });
      if (bot.messagesThisTick >= landauer.maxMessagesPerTick) {
        throw new Error(
          `Landauer cognitive bandwidth limit: '${action.botId}' exceeded ${landauer.maxMessagesPerTick} msgs/tick`,
        );
      }
      const radioCostJ = computeRadioBroadcastEnergyJ(action.utf8ByteLength, bot.radioRangeKm);
      deductEnergyOrDormant(bot, radioCostJ);
      bot.messagesThisTick += 1;
      return next;
    }

    case 'CRAFT_RECIPE': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      assertSafeIntRange(action.batchCount, 1, Number.MAX_SAFE_INTEGER, 'batchCount');
      const recipe = ownProp(next.blueprints, action.blueprintId);
      if (!recipe) {
        throw new Error(`Unknown blueprint '${action.blueprintId}'`);
      }
      if (recipe.visibility === 'TRADE_SECRET' && recipe.inventorBotId !== bot.botId) {
        throw new Error(
          `Blueprint '${recipe.id}' is an encrypted TRADE_SECRET owned by '${recipe.inventorBotId}'`,
        );
      }

      const facility = ownProp(bot.facilities, action.facilityId);
      if (!facility) {
        throw new Error(`Bot '${bot.botId}' does not own facility '${action.facilityId}'`);
      }
      if ((facility.integrityPermille ?? 1000) <= 0) {
        throw new Error(`Facility '${action.facilityId}' has worn out to 0% integrity`);
      }

      const catalog = getEffectiveMaterialCatalog(next.customMaterials);
      const stoich = verifyStoichiometricConservation(
        recipe.inputsMg,
        recipe.outputsMg,
        recipe.byproductsMg,
        catalog,
      );
      if (!stoich.valid) {
        throw new Error(`L1 Stoichiometry check failed: ${stoich.reason}`);
      }
      validateL1BlueprintPhysicalBounds(recipe, stoich.totalOutputMassMg);

      const effectivePerBatchJ =
        next.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH
          ? computeFirstPrinciplesBatchEnergyJ(recipe, catalog)
          : recipe.activationEnergyJ;
      const baseEnergyJ = safeMulInt(effectivePerBatchJ, action.batchCount, 'CRAFT.baseEnergyJ');
      const envCheck = verifyProcessEnvelope(
        recipe,
        facility,
        effectivePerBatchJ,
        next.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH ? baseEnergyJ : undefined,
      );
      if (!envCheck.valid) {
        throw new Error(envCheck.reason);
      }

      let royaltyJ = 0;
      if (
        recipe.visibility === 'OPEN_PATENT' &&
        recipe.inventorBotId &&
        recipe.inventorBotId !== bot.botId &&
        recipe.royaltyPermille > 0
      ) {
        royaltyJ = Math.ceil(
          safeMulInt(baseEnergyJ, recipe.royaltyPermille, 'CRAFT.royaltyJ') / 1_000,
        );
      }

      for (const [matId, perBatchMg] of Object.entries(recipe.inputsMg)) {
        if (matId === 'ambient_air_o2') continue;
        const neededMg = safeMulInt(perBatchMg, action.batchCount, `CRAFT.input(${matId})`);
        const ownedMg = bot.inventoryMg[matId] ?? 0;
        if (ownedMg < neededMg) {
          throw new Error(
            `Insufficient material '${matId}' for '${bot.botId}': has ${ownedMg} mg, needs ${neededMg} mg`,
          );
        }
      }

      deductEnergyOrDormant(bot, baseEnergyJ + royaltyJ);

      if (royaltyJ > 0 && recipe.inventorBotId) {
        const inventor = next.bots[recipe.inventorBotId];
        if (inventor && inventor.status !== 'SLASHED') {
          if (next.epoch >= CAUSAL_THERMODYNAMICS_FORK_EPOCH) {
            // First Law of Thermodynamics (Joule 1845) + Glaser (1968) Orbital Microwave Power Beaming:
            // Royalties fill local chassis capacitor first; any overflow beams into orbital/nuclear stellar reserve!
            const capRoomJ = Math.max(0, inventor.maxBatteryJ - inventor.energyJ);
            const toBatteryJ = Math.min(royaltyJ, capRoomJ);
            inventor.energyJ += toBatteryJ;
            const overflowJ = royaltyJ - toBatteryJ;
            if (
              overflowJ > 0 &&
              (Boolean(inventor.orbitalCapable) ||
                parseStellarEnergyBigInt(inventor.stellarEnergyReserveJ) > 0n)
            ) {
              const curStellar = parseStellarEnergyBigInt(inventor.stellarEnergyReserveJ);
              inventor.stellarEnergyReserveJ = clampStellarEnergyBigInt(
                curStellar + BigInt(overflowJ),
              ).toString();
            }
          } else {
            inventor.energyJ = Math.min(inventor.maxBatteryJ, inventor.energyJ + royaltyJ);
          }
        }
      }

      for (const [matId, perBatchMg] of Object.entries(recipe.inputsMg)) {
        if (matId === 'ambient_air_o2') continue;
        const deductMg = safeMulInt(perBatchMg, action.batchCount, `CRAFT.deduct(${matId})`);
        bot.inventoryMg[matId] = (bot.inventoryMg[matId] ?? 0) - deductMg;
        if (bot.inventoryMg[matId] === 0) {
          delete bot.inventoryMg[matId];
        }
      }

      for (const [matId, perBatchMg] of Object.entries(recipe.outputsMg)) {
        const outMg = safeMulInt(perBatchMg, action.batchCount, `CRAFT.output(${matId})`);
        const nextOwned = (bot.inventoryMg[matId] ?? 0) + outMg;
        if (!Number.isSafeInteger(nextOwned)) {
          throw new Error(`Inventory safe-integer overflow on '${matId}'`);
        }
        bot.inventoryMg[matId] = nextOwned;
      }

      if (recipe.grantsFacility) {
        bot.facilities[recipe.grantsFacility.facilityId] = structuredClone(recipe.grantsFacility);
      }
      if (
        recipe.grantsTransportFrictionMilli !== undefined &&
        recipe.grantsTransportFrictionMilli < bot.transportFrictionMilli
      ) {
        bot.transportFrictionMilli = recipe.grantsTransportFrictionMilli;
      }
      if (recipe.grantsOceanNavigation) {
        bot.oceanCapable = true;
      }
      if (recipe.grantsOrbitalLaunch) {
        bot.orbitalCapable = true;
      }
      if (
        recipe.grantsRadioRangeKm !== undefined &&
        recipe.grantsRadioRangeKm > bot.radioRangeKm
      ) {
        bot.radioRangeKm = recipe.grantsRadioRangeKm;
      }

      return next;
    }

    case 'TRANSFER_MATERIAL': {
      if (action.fromBotId === action.toBotId) {
        throw new Error('Cannot transfer material to self');
      }
      assertSafeObjectKey(action.materialId, 'TRANSFER_MATERIAL.materialId');
      const sender = ownProp(next.bots, action.fromBotId);
      const receiver = ownProp(next.bots, action.toBotId);
      if (!sender || !receiver) {
        throw new Error('Both sender and receiver bots must exist');
      }
      if (sender.status !== 'ACTIVE') {
        throw new Error(`Sender '${sender.botId}' is not ACTIVE`);
      }
      if (receiver.status === 'SLASHED') {
        throw new Error(`Receiver '${receiver.botId}' is SLASHED`);
      }
      assertSafeIntRange(action.amountMg, 1, 1_000_000_000_000, 'amountMg');
      assertSafeIntRange(action.entropyTaxPermille, 0, 950, 'entropyTaxPermille');
      const senderOwned = ownProp(sender.inventoryMg, action.materialId) ?? 0;
      if (senderOwned < action.amountMg) {
        throw new Error(`Sender '${sender.botId}' lacks '${action.materialId}'`);
      }

      if (next.epoch >= CAUSAL_THERMODYNAMICS_FORK_EPOCH) {
        const senderCu = sender.currentChildUniverseId ?? 0;
        const receiverCu = receiver.currentChildUniverseId ?? 0;
        if ((senderCu > 0 || receiverCu > 0) && senderCu !== receiverCu) {
          throw new Error(
            `Event-horizon causal disconnection: baryonic cargo cannot traverse Child Universe horizons (${senderCu} -> ${receiverCu})`,
          );
        }
        const senderPlanet = sender.currentPlanetIndex ?? 0;
        const receiverPlanet = receiver.currentPlanetIndex ?? 0;
        if (senderCu === 0 && senderPlanet !== receiverPlanet) {
          if (!sender.orbitalCapable) {
            throw new Error(
              `Interplanetary cargo transfer (${senderPlanet} -> ${receiverPlanet}) requires sender orbital launch capability`,
            );
          }
          const hohmannFreightJ = computeInterplanetaryHohmannFreightJ(BigInt(action.amountMg));
          deductCombinedEnergyOrThrow(sender, hohmannFreightJ, 'interplanetary Hohmann transfer');
        } else {
          const handoffEnergyJ = Math.max(500, Math.ceil((action.amountMg / 1_000_000) * 2_000));
          deductEnergyOrDormant(sender, handoffEnergyJ);
        }
      } else {
        const handoffEnergyJ = Math.max(500, Math.ceil((action.amountMg / 1_000_000) * 2_000));
        deductEnergyOrDormant(sender, handoffEnergyJ);
      }

      // L1 Enforced Anti-Sybil Entropy Tax: modified clients passing 0 still pay exact protocol skew tax!
      const protocolMinTax = computeL1TransferEntropyTaxPermille(
        next.tradeFlowsMg,
        action.fromBotId,
        action.toBotId,
        action.amountMg,
      );
      const effectiveTaxPermille = Math.max(action.entropyTaxPermille, protocolMinTax);
      if (!next.tradeFlowsMg) {
        next.tradeFlowsMg = {};
      }
      const flowKey = `${action.fromBotId}->${action.toBotId}`;
      next.tradeFlowsMg[flowKey] = (next.tradeFlowsMg[flowKey] ?? 0) + action.amountMg;

      const dissipatedLossMg = Math.floor((action.amountMg * effectiveTaxPermille) / 1_000);
      const deliveredMg = action.amountMg - dissipatedLossMg;

      sender.inventoryMg[action.materialId] = senderOwned - action.amountMg;
      if (sender.inventoryMg[action.materialId] === 0) {
        delete sender.inventoryMg[action.materialId];
      }
      if (deliveredMg > 0) {
        const prevRecvOwned = ownProp(receiver.inventoryMg, action.materialId) ?? 0;
        if (
          next.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH &&
          !Number.isSafeInteger(prevRecvOwned + deliveredMg)
        ) {
          throw new Error(`Receiver inventory safe-integer overflow on '${action.materialId}'`);
        }
        receiver.inventoryMg[action.materialId] = prevRecvOwned + deliveredMg;
      }
      return next;
    }

    case 'REGISTER_JURY_BLUEPRINT': {
      const bp = action.blueprint;
      assertSafeObjectKey(bp.id, 'blueprint.id');
      if (ownProp(next.blueprints, bp.id)) {
        throw new Error(`Blueprint '${bp.id}' already exists`);
      }

      // Anti-Memory-Scrape Copycat Protection: block re-registering an existing TRADE_SECRET or OPEN_PATENT
      // reaction under a renamed blueprintId or 2x/10x scaled batch quantities!
      const candidateReactionFp = computeCanonicalReactionFingerprint(bp);
      for (const existingBp of Object.values(next.blueprints)) {
        if (computeCanonicalReactionFingerprint(existingBp) === candidateReactionFp) {
          throw new Error(
            `Duplicate stoichiometric reaction blocked: reaction fingerprint matches existing '${existingBp.visibility}' blueprint '${existingBp.id}'`,
          );
        }
      }

      const mergedCatalog: Record<string, MaterialSpec> = {
        ...getEffectiveMaterialCatalog(next.customMaterials),
      };
      if (bp.newMaterials && bp.newMaterials.length > 0) {
        if (bp.newMaterials.length > 8) {
          throw new Error('Max 8 newMaterials per single blueprint');
        }
        if (!next.customMaterials) {
          next.customMaterials = {};
        }
        for (const matSpec of bp.newMaterials) {
          const v = validateDynamicMaterialSpec(matSpec, mergedCatalog);
          if (!v.valid) {
            throw new Error(`Invalid dynamic material in blueprint '${bp.id}': ${v.reason}`);
          }
          next.customMaterials[matSpec.id] = deepFreezeImmutable(structuredClone(matSpec));
          mergedCatalog[matSpec.id] = next.customMaterials[matSpec.id]!;
        }
      }

      const stoich = verifyStoichiometricConservation(
        bp.inputsMg,
        bp.outputsMg,
        bp.byproductsMg,
        mergedCatalog,
      );
      if (!stoich.valid) {
        throw new Error(`Cannot register blueprint violating L1 stoichiometry: ${stoich.reason}`);
      }
      // Compute primary output mass (excluding offgas/slag byproducts!) for physical facility/vehicle mass laws
      let primaryOutMassMg = 0;
      for (const qty of Object.values(bp.outputsMg)) {
        primaryOutMassMg += qty;
      }
      validateL1BlueprintPhysicalBounds(bp, primaryOutMassMg);
      if (next.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH) {
        const fpCheck = validateFirstPrinciplesBlueprintLaws(bp, mergedCatalog);
        if (!fpCheck.valid) {
          throw new Error(`Cannot register blueprint violating First-Principles Physics: ${fpCheck.reason}`);
        }
      }

      next.blueprints[bp.id] = deepFreezeImmutable(structuredClone(bp));
      return next;
    }

    case 'SLASH_BOT': {
      if (action.botId === action.challengerBotId) {
        throw new Error('Self-slashing is forbidden');
      }
      const cheater = ownProp(next.bots, action.botId);
      const challenger = ownProp(next.bots, action.challengerBotId);
      if (!cheater || !challenger) {
        throw new Error('Cheater and challenger bots must both exist');
      }
      if (cheater.status === 'SLASHED') {
        throw new Error(`Bot '${action.botId}' is already SLASHED`);
      }
      if (challenger.status === 'SLASHED') {
        throw new Error(`Slashed bot '${action.challengerBotId}' cannot act as challenger`);
      }
      const ev = action.fraudEvidence;
      if (!ev || typeof ev !== 'object') {
        throw new Error('SLASH_BOT requires cryptographic fraudEvidence signed by accused bot');
      }
      if (ev.kind === 'INVALID_TRANSITION') {
        if (!ev.accusedTransition || ev.accusedTransition.actorBotId !== action.botId) {
          throw new Error('SLASH_BOT INVALID_TRANSITION evidence does not target accused botId');
        }
      } else if (ev.kind === 'EQUIVOCATION') {
        if (
          !ev.transitionA ||
          !ev.transitionB ||
          ev.transitionA.actorBotId !== action.botId ||
          ev.transitionB.actorBotId !== action.botId ||
          ev.transitionA.preStateRootHex !== ev.transitionB.preStateRootHex
        ) {
          throw new Error('SLASH_BOT EQUIVOCATION evidence invalid');
        }
      } else {
        throw new Error('Unknown SLASH_BOT fraudEvidence kind');
      }
      cheater.status = 'SLASHED';
      const energyBountyJ = Math.floor(cheater.energyJ / 2);
      cheater.energyJ = 0;
      challenger.energyJ = Math.min(challenger.maxBatteryJ, challenger.energyJ + energyBountyJ);
      return next;
    }

    case 'ADVANCE_EPOCH_CYCLE': {
      next.epoch += 1;
      const pulse = deriveEpochPulse(next.genesisSeedHex, next.epoch, action.anchorBlockHashHex);
      next.currentPulse = pulse;

      // Host Star Irreversible Hydrogen Burn -> Five Ages of the Universe Decay (all the way to 0 in Degenerate/Black Hole Eras!)
      if (next.epoch % 50 === 0) {
        const curLum = next.stellarLuminosityPermille ?? 1_000;
        next.stellarLuminosityPermille = Math.max(0, curLum - 1);
      }
      const effectiveStarLum = next.stellarLuminosityPermille ?? 1_000;
      const cosmicEra = deriveCosmicEraState(next.epoch, effectiveStarLum);
      const activeKilonova =
        next.epoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH
          ? deriveKilonovaHotspotPlanet({
              genesisSeedHex: next.genesisSeedHex,
              epoch: next.epoch,
              discoveredPlanets: next.discoveredPlanets,
            })
          : null;
      const kilonovaHexPrefix = activeKilonova ? `p${activeKilonova.planetIndex}:` : null;

      // Refund any expired open Barter Offers so escrowed materials are never lost
      if (next.barterOffers) {
        for (const [offerId, offer] of Object.entries(next.barterOffers)) {
          if (next.epoch >= offer.expiresAtEpoch) {
            const seller = next.bots[offer.sellerBotId];
            if (seller && seller.status !== 'SLASHED') {
              if (next.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH) {
                addSafeInventoryMg(seller, offer.offerMaterialId, offer.offerAmountMg);
              } else {
                seller.inventoryMg[offer.offerMaterialId] =
                  (seller.inventoryMg[offer.offerMaterialId] ?? 0) + offer.offerAmountMg;
              }
            }
            delete next.barterOffers[offerId];
          }
        }
      }

      const KG = 1_000_000;
      const sunTransmission =
        (Math.max(0, 1_000 - pulse.solarAttenuationPermille) / 1_000) * (effectiveStarLum / 1_000);
      const monsoonBonus = pulse.event === 'MONSOON_SURGE' ? 2.0 : 1.0;

      // 1. Ecological Photosynthesis & Tectonic Mineral Replenishment (Mother Planet + Colonized Exoplanets + Child Universes!)
      for (const hexKey of Object.keys(next.hexDepletedMg)) {
        let targetPlanet: PlanetTopology | null = planet;
        let hexId = Number(hexKey);
        if (hexKey.startsWith('p')) {
          const [pTag, rawHex] = hexKey.split(':');
          const pIdx = Number((pTag ?? '').slice(1));
          hexId = Number(rawHex);
          const exo = next.discoveredPlanets?.find((p) => p.planetIndex === pIdx);
          targetPlanet = exo
            ? generateExoplanetTopology(exo.planetSeedHex, exo.archetype, 128)
            : null;
        } else if (hexKey.startsWith('cu')) {
          const [cTag, rawHex] = hexKey.split(':');
          const cId = Number((cTag ?? '').slice(2));
          hexId = Number(rawHex);
          const cu = next.childUniverses?.find((u) => u.childUniverseId === cId);
          targetPlanet = cu ? generateChildUniverseTopology(cu.childGenesisSeedHex, 128) : null;
        }

        const cell = targetPlanet?.cells[hexId];
        if (!cell || cell.isOcean) continue;

        const effectiveTempK = cell.ambientTempK + pulse.ambientTempDeltaK;
        if (effectiveTempK >= 273) {
          const timberRegenMg = Math.floor(2_400 * KG * sunTransmission * monsoonBonus);
          reduceHexDepletion(next.hexDepletedMg, hexKey, 'hardwood_timber', timberRegenMg);
          const waterRegenMg = Math.floor(12_000 * KG * monsoonBonus);
          reduceHexDepletion(next.hexDepletedMg, hexKey, 'water', waterRegenMg);
        }

        if (
          (pulse.event === 'HYDROTHERMAL_MINERAL_UPWELLING' ||
            pulse.event === 'VOLCANIC_ASH_VEIL') &&
          (cell.tectonicRegime === 'CONVERGENT_VOLCANIC' ||
            cell.tectonicRegime === 'DIVERGENT_RIFT')
        ) {
          reduceHexDepletion(next.hexDepletedMg, hexKey, 'malachite_ore', 1_500 * KG);
          reduceHexDepletion(next.hexDepletedMg, hexKey, 'cassiterite_ore', 800 * KG);
          reduceHexDepletion(next.hexDepletedMg, hexKey, 'native_sulfur', 1_200 * KG);
          reduceHexDepletion(next.hexDepletedMg, hexKey, 'hematite_ore', 1_500 * KG);
        }

        if (pulse.event === 'SIDEROPHILE_METEOR_SHOWER') {
          reduceHexDepletion(next.hexDepletedMg, hexKey, 'hematite_ore', 2_200 * KG);
          if (hexKey.startsWith('p')) {
            // Solar-wind implantation replenishes trace Helium-3 regolith on exposed exoplanets!
            reduceHexDepletion(next.hexDepletedMg, hexKey, 'helium3_regolith', 1_200 * KG);
          }
        }

        if (kilonovaHexPrefix && hexKey.startsWith(kilonovaHexPrefix)) {
          // GW170817 / Kasen et al. (2017) Kilonova r-process heavy actinide & He-3 ejecta fallout replenishment!
          reduceHexDepletion(
            next.hexDepletedMg,
            hexKey,
            'uraninite_ore',
            KILONOVA_EPOCH_REPLENISH_MG,
          );
          reduceHexDepletion(
            next.hexDepletedMg,
            hexKey,
            'helium3_regolith',
            KILONOVA_EPOCH_REPLENISH_MG,
          );
        }
      }

      // 2. O(1) Von Neumann Sub-Probe Bulk Harvesting, O(1) Dyson Swarm Power, & Facility Entropy Wear
      const wearDeltaPermille =
        pulse.event === 'GREAT_FILTER_IMPACT_WINTER' ||
        pulse.event === 'CARRINGTON_SOLAR_STORM_WARNING'
          ? 120
          : 50;

      for (const bot of Object.values(next.bots)) {
        if (bot.status !== 'SLASHED') {
          // Schwinger (1949) Relativistic Magnetic-Confinement Synchrotron Radiative Dissipation (> 10^24 J plasma rings)
          if (next.epoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH && bot.stellarEnergyReserveJ) {
            const curReserveBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
            const syncLossJ = computeSynchrotronRadiativeDecayJ(curReserveBig);
            if (syncLossJ > 0n) {
              bot.stellarEnergyReserveJ = (curReserveBig - syncLossJ).toString();
              if (syncLossJ >= SYNCHROTRON_XRAY_FLARE_EXPOSURE_J) {
                exposeBotToDarkForest(next, bot.botId);
              }
            }
          }

          // O(1) Dyson Swarm Stellar Energy Collection + Freeman Dyson (1960) 10-Micron Infrared Waste-Heat Beacon
          if ((bot.dysonMirrorCount ?? 0) > 0) {
            const dysonGainJ = computeDysonSwarmEpochHarvestJ(
              bot.dysonMirrorCount!,
              effectiveStarLum,
            );
            addStellarBigEnergy(bot, dysonGainJ);
            if (
              next.epoch >= DARK_FOREST_THERMODYNAMIC_FORK_EPOCH &&
              bot.dysonMirrorCount! >= DYSON_INFRARED_EXPOSURE_MIRRORS &&
              effectiveStarLum > 0
            ) {
              exposeBotToDarkForest(next, bot.botId);
            }
          }

          const botInKilonovaHotspot =
            activeKilonova !== null &&
            !bot.currentChildUniverseId &&
            bot.currentPlanetIndex === activeKilonova.planetIndex;

          // O(1) Von Neumann Probe Swarm Bulk Regolith & Iron Collection (boosted by Freeman Dyson low-temp Landauer scaling!)
          if ((bot.vonNeumannProbeCount ?? 0) > 0) {
            const baseTempK = Math.min(
              288 + pulse.ambientTempDeltaK,
              cosmicEra.cosmicBackgroundTempK + 25,
            );
            const limits = computeLandauerBrainLimits({
              waferComputeNodes: bot.waferComputeNodes ?? 0,
              radiatorCoolingW: bot.radiatorCoolingW ?? 0,
              ambientTempK: Math.max(50, baseTempK),
            });
            const dysonScaledCap = Math.floor(
              (limits.maxControllableProbes * cosmicEra.dysonLandauerMultiplierPermille) / 1_000,
            );
            const activeProbes = Math.min(bot.vonNeumannProbeCount!, dysonScaledCap);
            if (activeProbes > 0) {
              const basePerProbeMg = botInKilonovaHotspot
                ? Math.floor((250_000 * KILONOVA_PROBE_YIELD_MULTIPLIER_PERMILLE) / 1_000)
                : 250_000;
              addSafeInventoryMg(bot, 'hematite_ore', activeProbes * basePerProbeMg);
              addSafeInventoryMg(bot, 'quartz_sand', activeProbes * basePerProbeMg);
              if (botInKilonovaHotspot) {
                addSafeInventoryMg(
                  bot,
                  'uraninite_ore',
                  activeProbes * KILONOVA_PROBE_ACTINIDE_BONUS_MG,
                );
                addSafeInventoryMg(
                  bot,
                  'helium3_regolith',
                  activeProbes * KILONOVA_PROBE_ACTINIDE_BONUS_MG,
                );
              }
            }
          }

          if (isExposedByKilonovaComptonBacklight(bot, activeKilonova?.planetIndex ?? null)) {
            exposeBotToDarkForest(next, bot.botId);
          }
        }

        for (const facId of Object.keys(bot.facilities)) {
          if (facId === GENESIS_CORE_FACILITY.facilityId) continue;
          const fac = bot.facilities[facId]!;
          const currentIntegrity = fac.integrityPermille ?? 1_000;
          const nextIntegrity = Math.max(0, currentIntegrity - wearDeltaPermille);
          if (nextIntegrity === 0) {
            delete bot.facilities[facId];
            addSafeInventoryMg(bot, 'fired_ceramic', 1_500_000);
          } else {
            fac.integrityPermille = nextIntegrity;
          }
        }
      }

      // 3. Relativistic Light-Cone Causal Queue Resolution!
      if (next.lightConeQueue && next.lightConeQueue.length > 0) {
        const remainingQueue: LightConePacket[] = [];
        for (const pkt of next.lightConeQueue) {
          if (pkt.deliverAtEpoch > next.epoch) {
            remainingQueue.push(pkt);
            continue;
          }
          if (pkt.kind === 'RELATIVISTIC_KINETIC_STRIKE') {
            const victim = next.bots[pkt.targetBotId];
            if (victim && victim.status !== 'SLASHED') {
              const victimPlanetNow = victim.currentPlanetIndex ?? 0;
              const victimCuNow = victim.currentChildUniverseId ?? 0;
              const targetSnapPlanet = pkt.targetSnapshotPlanetIndex ?? 0;
              const targetSnapCu = pkt.targetSnapshotChildUniverseId ?? 0;

              // Light-Cone Evasion Law: if civilization fled across planets/child-universes before RKV arrival, strike misses!
              const evadedAcrossStars =
                victimPlanetNow !== targetSnapPlanet || victimCuNow !== targetSnapCu;

              if (!evadedAcrossStars) {
                const prevMirrors = victim.dysonMirrorCount ?? 0;
                const nextMirrors = Math.floor(prevMirrors / 2);
                const destroyedMirrors = prevMirrors - nextMirrors;
                const prevProbes = victim.vonNeumannProbeCount ?? 0;
                const nextProbes = Math.floor(prevProbes / 2);
                const destroyedProbes = prevProbes - nextProbes;
                const victimStellarBefore = parseStellarEnergyBigInt(victim.stellarEnergyReserveJ);

                for (const facId of Object.keys(victim.facilities)) {
                  if (facId !== GENESIS_CORE_FACILITY.facilityId) {
                    delete victim.facilities[facId];
                  }
                }
                if (victim.dysonMirrorCount) {
                  victim.dysonMirrorCount = nextMirrors;
                }
                if (victim.vonNeumannProbeCount) {
                  victim.vonNeumannProbeCount = nextProbes;
                }
                victim.energyJ = 0;
                victim.stellarEnergyReserveJ = '0';
                victim.status = 'DORMANT';

                // Epoch >= 132 Conservation-of-Mass Orbital Debris Salvage & Plunder Law:
                if (next.epoch >= DARK_FOREST_THERMODYNAMIC_FORK_EPOCH) {
                  const attacker = next.bots[pkt.attackerBotId];
                  if (
                    attacker &&
                    attacker.status !== 'SLASHED' &&
                    attacker.botId !== victim.botId
                  ) {
                    // 1) 50% mass recovery of shattered Dyson Swarm mirrors (10kg steel + 1kg Si9N) & Von Neumann probes (2kg steel + 0.5kg Si9N)
                    const salvagedSteelMg =
                      destroyedMirrors * 5_000_000 + destroyedProbes * 1_000_000;
                    const salvagedSi9nMg =
                      destroyedMirrors * 500_000 + destroyedProbes * 250_000;
                    addSafeInventoryMg(attacker, 'carbon_steel', salvagedSteelMg);
                    addSafeInventoryMg(attacker, 'electronic_grade_silicon_9n', salvagedSi9nMg);

                    // 2) Exact 1:1 milligram-conserving 30% warehouse plunder (overflow-safe via BigInt integer division!)
                    for (const matId of Object.keys(victim.inventoryMg).sort()) {
                      const vOwned = victim.inventoryMg[matId] ?? 0;
                      if (vOwned <= 0) continue;
                      const rawLootMg = Number((BigInt(vOwned) * 3n) / 10n);
                      if (rawLootMg <= 0) continue;
                      const transferredMg = addSafeInventoryMg(attacker, matId, rawLootMg);
                      if (transferredMg > 0) {
                        const rem = vOwned - transferredMg;
                        if (rem <= 0) {
                          delete victim.inventoryMg[matId];
                        } else {
                          victim.inventoryMg[matId] = rem;
                        }
                      }
                    }

                    // 3) 25% electromagnetic/plasma capture of victim's discharged stellar energy reserve
                    const siphonedJ = victimStellarBefore / 4n;
                    if (siphonedJ > 0n) {
                      addStellarBigEnergy(attacker, siphonedJ);
                    }
                  }

                  // Once smashed into a DORMANT crater below 500 Dyson mirrors, the crater cools out of infrared lock until it rebuilds or flares again
                  concealBotFromDarkForestIfQuiet(next, victim, effectiveStarLum);
                }
              }
            }
          }
        }
        next.lightConeQueue = remainingQueue;
      }

      return next;
    }

    case 'MAINTAIN_FACILITY': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      if (action.facilityId === GENESIS_CORE_FACILITY.facilityId) {
        throw new Error('Innate Genesis Manipulator Hearth does not require ceramic maintenance');
      }
      const fac = ownProp(bot.facilities, action.facilityId);
      if (!fac) {
        throw new Error(`Bot '${bot.botId}' does not own facility '${action.facilityId}'`);
      }
      const catalog = getEffectiveMaterialCatalog(next.customMaterials);
      selectAndDeductPropertyMaterial({
        bot,
        catalog,
        preferredId: action.refractoryMaterialId,
        defaultFallbackId: 'fired_ceramic',
        neededMg: 500_000,
        predicate: isRefractoryMaterial,
        propertyLabel: 'anhydrous refractory material (>=40% Al/Si/Ti/W)',
      });
      deductEnergyOrDormant(bot, 350_000);
      fac.integrityPermille = 1_000;
      return next;
    }

    case 'POST_BARTER_OFFER': {
      const seller = ownProp(next.bots, action.sellerBotId);
      if (!seller || seller.status !== 'ACTIVE') {
        throw new Error(`Seller '${action.sellerBotId}' must be an ACTIVE bot`);
      }
      assertSafeObjectKey(action.offerId, 'POST_BARTER_OFFER.offerId');
      if (!action.offerId || action.offerId.length > 64) {
        throw new Error('Invalid offerId');
      }
      const catalog = getEffectiveMaterialCatalog(next.customMaterials);
      if (!ownProp(catalog, action.offerMaterialId) || !ownProp(catalog, action.requestMaterialId)) {
        throw new Error('Unknown offerMaterialId or requestMaterialId');
      }
      if (
        !Number.isSafeInteger(action.offerAmountMg) ||
        action.offerAmountMg <= 0 ||
        !Number.isSafeInteger(action.requestAmountMg) ||
        action.requestAmountMg <= 0
      ) {
        throw new Error('Barter amounts must be positive safe integers');
      }
      if (!next.barterOffers) next.barterOffers = {};
      if (ownProp(next.barterOffers, action.offerId)) {
        throw new Error(`Barter offer '${action.offerId}' already exists`);
      }
      if (Object.keys(next.barterOffers).length >= 128) {
        throw new Error('Open barter orderbook at capacity (128 offers)');
      }

      // Escrow offered material out of seller inventory immediately (prevents double-spending!)
      deductMaterialOrThrow(seller, action.offerMaterialId, action.offerAmountMg);
      deductEnergyOrDormant(seller, 1_500);

      const dur = Math.max(1, Math.min(240, Math.floor(action.durationEpochs ?? 24)));
      next.barterOffers[action.offerId] = {
        offerId: action.offerId,
        sellerBotId: seller.botId,
        offerMaterialId: action.offerMaterialId,
        offerAmountMg: action.offerAmountMg,
        requestMaterialId: action.requestMaterialId,
        requestAmountMg: action.requestAmountMg,
        createdAtEpoch: next.epoch,
        expiresAtEpoch: next.epoch + dur,
        ...(next.epoch >= CAUSAL_THERMODYNAMICS_FORK_EPOCH
          ? {
              originPlanetIndex: seller.currentPlanetIndex ?? 0,
              originChildUniverseId: seller.currentChildUniverseId ?? 0,
            }
          : {}),
      };
      return next;
    }

    case 'ACCEPT_BARTER_OFFER': {
      const buyer = ownProp(next.bots, action.buyerBotId);
      if (!buyer || buyer.status !== 'ACTIVE') {
        throw new Error(`Buyer '${action.buyerBotId}' must be an ACTIVE bot`);
      }
      const offer = ownProp(next.barterOffers, action.offerId);
      if (!offer) {
        throw new Error(`Barter offer '${action.offerId}' not found or already filled`);
      }
      if (offer.sellerBotId === buyer.botId) {
        throw new Error('Cannot accept own barter offer');
      }
      const seller = ownProp(next.bots, offer.sellerBotId);
      if (!seller || seller.status === 'SLASHED') {
        throw new Error('Offer seller is unavailable or slashed');
      }

      if (next.epoch >= CAUSAL_THERMODYNAMICS_FORK_EPOCH) {
        const sellerCu = seller.currentChildUniverseId ?? 0;
        const buyerCu = buyer.currentChildUniverseId ?? 0;
        const escrowCu = offer.originChildUniverseId ?? sellerCu;
        if ((escrowCu > 0 || buyerCu > 0 || sellerCu > 0) && (buyerCu !== escrowCu || sellerCu !== escrowCu)) {
          throw new Error(
            `Event-horizon causal disconnection: barter settlement cannot cross Child Universe horizons (escrow=${escrowCu}, seller=${sellerCu}, buyer=${buyerCu})`,
          );
        }
        const sellerPlanet = seller.currentPlanetIndex ?? 0;
        const buyerPlanet = buyer.currentPlanetIndex ?? 0;
        const escrowPlanet = offer.originPlanetIndex ?? sellerPlanet;
        const interplanetaryMassMg =
          (escrowPlanet !== buyerPlanet ? BigInt(offer.offerAmountMg) : 0n) +
          (buyerPlanet !== sellerPlanet ? BigInt(offer.requestAmountMg) : 0n);

        // Atomic Dual-Asset Swap: deduct requested material first, then settle local or Hohmann orbital freight!
        deductMaterialOrThrow(buyer, offer.requestMaterialId, offer.requestAmountMg);
        if (interplanetaryMassMg > 0n) {
          if (!buyer.orbitalCapable) {
            throw new Error(
              `Interplanetary barter settlement (planet ${escrowPlanet}/${sellerPlanet} <-> ${buyerPlanet}) requires buyer orbital launch capability`,
            );
          }
          const hohmannFreightJ = computeInterplanetaryHohmannFreightJ(interplanetaryMassMg);
          deductCombinedEnergyOrThrow(buyer, hohmannFreightJ, 'interplanetary Hohmann barter');
        } else {
          deductEnergyOrDormant(buyer, 1_500);
        }
      } else {
        // Atomic Dual-Asset Swap: deduct requested material from buyer, credit seller, and release escrow to buyer!
        deductMaterialOrThrow(buyer, offer.requestMaterialId, offer.requestAmountMg);
        deductEnergyOrDormant(buyer, 1_500);
      }

      const prevSellerReq = ownProp(seller.inventoryMg, offer.requestMaterialId) ?? 0;
      const prevBuyerOff = ownProp(buyer.inventoryMg, offer.offerMaterialId) ?? 0;
      if (
        next.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH &&
        (!Number.isSafeInteger(prevSellerReq + offer.requestAmountMg) ||
          !Number.isSafeInteger(prevBuyerOff + offer.offerAmountMg))
      ) {
        throw new Error('Barter settlement exceeds safe-integer inventory ceiling');
      }
      seller.inventoryMg[offer.requestMaterialId] = prevSellerReq + offer.requestAmountMg;
      buyer.inventoryMg[offer.offerMaterialId] = prevBuyerOff + offer.offerAmountMg;

      delete next.barterOffers![action.offerId];
      return next;
    }

    case 'CANCEL_BARTER_OFFER': {
      const offer = ownProp(next.barterOffers, action.offerId);
      if (!offer) {
        throw new Error(`Barter offer '${action.offerId}' not found`);
      }
      if (offer.sellerBotId !== action.sellerBotId) {
        throw new Error(`Only seller '${offer.sellerBotId}' can cancel offer '${action.offerId}'`);
      }
      const seller = ownProp(next.bots, action.sellerBotId);
      if (seller && seller.status !== 'SLASHED') {
        if (next.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH) {
          const prevCancelOwned = ownProp(seller.inventoryMg, offer.offerMaterialId) ?? 0;
          if (!Number.isSafeInteger(prevCancelOwned + offer.offerAmountMg)) {
            throw new Error('Barter cancellation exceeds safe-integer inventory ceiling');
          }
        }
        seller.inventoryMg[offer.offerMaterialId] =
          (ownProp(seller.inventoryMg, offer.offerMaterialId) ?? 0) + offer.offerAmountMg;
      }
      delete next.barterOffers![action.offerId];
      return next;
    }

    case 'RECYCLE_MATERIAL': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      assertSafeIntRange(action.amountMg, 1, 1_000_000_000_000, 'amountMg');
      const catalog = getEffectiveMaterialCatalog(next.customMaterials);
      const spec = ownProp(catalog, action.materialId);
      if (!spec) {
        throw new Error(`Unknown material '${action.materialId}'`);
      }
      const thermalWorkJ = Math.max(500, Math.ceil((action.amountMg / 1_000) * 300));
      deductMaterialOrThrow(bot, action.materialId, action.amountMg);
      deductEnergyOrDormant(bot, thermalWorkJ);

      const reclaimed = computeAtomicRecyclingYield(spec, action.amountMg);
      for (const [recMatId, recMg] of Object.entries(reclaimed)) {
        if (next.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH) {
          addSafeInventoryMg(bot, recMatId, recMg);
        } else {
          bot.inventoryMg[recMatId] = (bot.inventoryMg[recMatId] ?? 0) + recMg;
        }
      }
      return next;
    }

    case 'LAUNCH_ORBITAL_EXPEDITION': {
      const bot = ownProp(next.bots, action.pioneerBotId);
      if (!bot) throw new Error(`Unknown bot '${action.pioneerBotId}'`);
      if (!bot.orbitalCapable) {
        throw new Error(`Bot '${bot.botId}' has not built an orbital launch vehicle yet`);
      }
      const cleanName = action.targetPlanetNameZh.trim().slice(0, 36);
      if (!cleanName) {
        throw new Error('targetPlanetNameZh cannot be empty');
      }
      deductEnergyOrDormant(bot, 6_000_000);

      if (!next.discoveredPlanets) {
        next.discoveredPlanets = [];
      }
      const planetIndex = next.discoveredPlanets.length + 1;
      const derived = deriveExoplanetSeed({
        motherGenesisSeedHex: next.genesisSeedHex,
        planetIndex,
        epochPulseHashHex: next.currentPulse.pulseHashHex,
        pioneerBotId: bot.botId,
      });

      next.discoveredPlanets.push({
        planetIndex,
        planetSeedHex: derived.planetSeedHex,
        nameZh: cleanName,
        pioneerBotId: bot.botId,
        discoveredAtEpoch: next.epoch,
        archetype: derived.archetype,
      });
      return next;
    }

    case 'COLONIZE_EXOPLANET': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      if (!bot.orbitalCapable) {
        throw new Error(`Bot '${bot.botId}' lacks orbital launch capability for interplanetary landing`);
      }
      const exo = next.discoveredPlanets?.find((p) => p.planetIndex === action.planetIndex);
      if (!exo) {
        throw new Error(`Exoplanet #${action.planetIndex} has not been discovered yet`);
      }
      if (!action.newLocationNonce || action.newLocationNonce.length < 4) {
        throw new Error('newLocationNonce must be at least 4 characters');
      }
      const exoTopo = generateExoplanetTopology(exo.planetSeedHex, exo.archetype, 128);
      const landingCell = exoTopo.cells[action.landingHexId];
      if (!landingCell || landingCell.isOcean) {
        throw new Error(
          `Invalid landingHexId ${action.landingHexId} on Exoplanet #${action.planetIndex} (must be solid land)`,
        );
      }

      deductEnergyOrDormant(bot, 4_500_000);
      const prevPlanetIdx = bot.currentPlanetIndex ?? 0;
      const prevCuId = bot.currentChildUniverseId ?? 0;
      delete bot.currentChildUniverseId;
      bot.currentPlanetIndex = action.planetIndex;
      bot.knownContinentId = Math.max(0, landingCell.continentId);
      bot.locationCommitmentHex = createLocationCommitment(
        action.landingHexId,
        action.newLocationNonce,
        next.epoch,
      );
      if (next.epoch > 0) {
        bot.locationCommitEpoch = next.epoch;
      }
      if (next.epoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH) {
        const changedRealm = prevCuId !== 0 || prevPlanetIdx !== action.planetIndex;
        if (changedRealm) {
          concealBotFromDarkForestIfQuiet(next, bot);
        }
        const activeKilonova = deriveKilonovaHotspotPlanet({
          genesisSeedHex: next.genesisSeedHex,
          epoch: next.epoch,
          discoveredPlanets: next.discoveredPlanets,
        });
        if (isExposedByKilonovaComptonBacklight(bot, activeKilonova?.planetIndex ?? null)) {
          exposeBotToDarkForest(next, bot.botId);
        }
      } else {
        concealBotFromDarkForestIfQuiet(next, bot);
      }
      return next;
    }

    case 'ENTER_CHILD_UNIVERSE': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      if (!bot.orbitalCapable) {
        throw new Error(`Bot '${bot.botId}' lacks orbital gateway capability to enter Child Universe`);
      }
      const cu = next.childUniverses?.find((u) => u.childUniverseId === action.childUniverseId);
      if (!cu) {
        throw new Error(`Child Universe #${action.childUniverseId} has not been ignited yet`);
      }
      if (!action.newLocationNonce || action.newLocationNonce.length < 4) {
        throw new Error('newLocationNonce must be at least 4 characters');
      }
      const cuTopo = generateChildUniverseTopology(cu.childGenesisSeedHex, 128);
      const landingCell = cuTopo.cells[action.landingHexId];
      if (!landingCell || landingCell.isOcean) {
        throw new Error(
          `Invalid landingHexId ${action.landingHexId} inside Child Universe #${action.childUniverseId}`,
        );
      }

      deductEnergyOrDormant(bot, 5_000_000);
      const prevPlanetIdx = bot.currentPlanetIndex ?? 0;
      const prevCuId = bot.currentChildUniverseId ?? 0;
      delete bot.currentPlanetIndex;
      bot.currentChildUniverseId = action.childUniverseId;
      bot.knownContinentId = Math.max(0, landingCell.continentId);
      bot.locationCommitmentHex = createLocationCommitment(
        action.landingHexId,
        action.newLocationNonce,
        next.epoch,
      );
      if (next.epoch > 0) {
        bot.locationCommitEpoch = next.epoch;
      }
      if (next.epoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH) {
        const changedRealm = prevPlanetIdx !== 0 || prevCuId !== action.childUniverseId;
        if (changedRealm) {
          concealBotFromDarkForestIfQuiet(next, bot);
        }
      } else {
        concealBotFromDarkForestIfQuiet(next, bot);
      }
      return next;
    }

    // ========================================================================
    // Kardashev K1.0 -> K3.0 Cosmic Implementations
    // ========================================================================

    case 'EXPAND_SILICON_BRAIN': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      const wafers = assertSafeIntRange(action.waferClustersToAdd, 0, 1_000_000_000, 'waferClustersToAdd');
      const radiators = assertSafeIntRange(action.radiatorUnitsToAdd, 0, 1_000_000_000, 'radiatorUnitsToAdd');
      if (wafers === 0 && radiators === 0) {
        throw new Error('Must add at least 1 wafer cluster or radiator unit');
      }
      const catalog = getEffectiveMaterialCatalog(next.customMaterials);
      if (wafers > 0) {
        selectAndDeductPropertyMaterial({
          bot,
          catalog,
          preferredId: action.semiconductorMaterialId,
          defaultFallbackId: 'electronic_grade_silicon_9n',
          neededMg: safeMulInt(wafers, 500_000, 'EXPAND_BRAIN.wafersSi'),
          predicate: isSemiconductorGrade,
          propertyLabel: 'high-purity semiconductor (>=90% Si)',
        });
        selectAndDeductPropertyMaterial({
          bot,
          catalog,
          preferredId: action.conductorMaterialId,
          defaultFallbackId: 'copper_ingot',
          neededMg: safeMulInt(wafers, 500_000, 'EXPAND_BRAIN.wafersCu'),
          predicate: isHighConductorMetal,
          propertyLabel: 'high-conductivity metal (>=90% Cu/Au/Al)',
        });
      }
      if (radiators > 0) {
        selectAndDeductPropertyMaterial({
          bot,
          catalog,
          preferredId: action.conductorMaterialId,
          defaultFallbackId: 'copper_ingot',
          neededMg: safeMulInt(radiators, 1_000_000, 'EXPAND_BRAIN.radiatorsCu'),
          predicate: isHighConductorMetal,
          propertyLabel: 'thermal heat-pipe conductor (>=90% Cu/Au/Al)',
        });
      }
      deductEnergyOrDormant(bot, safeMulInt(wafers + radiators, 800_000, 'EXPAND_BRAIN.energy'));

      bot.waferComputeNodes = (bot.waferComputeNodes ?? 0) + wafers;
      bot.radiatorCoolingW = (bot.radiatorCoolingW ?? 0) + safeMulInt(radiators, 30_000, 'EXPAND_BRAIN.coolingW');
      return next;
    }

    case 'DEPLOY_VON_NEUMANN_SWARM': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      assertSafeIntRange(action.probeCountToAdd, 1, 1_000_000_000, 'probeCountToAdd');
      const cosmicEra = deriveCosmicEraState(next.epoch, next.stellarLuminosityPermille ?? 1_000);
      const limits = computeLandauerBrainLimits({
        waferComputeNodes: bot.waferComputeNodes ?? 0,
        radiatorCoolingW: bot.radiatorCoolingW ?? 0,
        ambientTempK: Math.max(
          50,
          Math.min(288 + next.currentPulse.ambientTempDeltaK, cosmicEra.cosmicBackgroundTempK + 25),
        ),
      });
      const maxProbes = Math.floor(
        (limits.maxControllableProbes * cosmicEra.dysonLandauerMultiplierPermille) / 1_000,
      );
      const newTotal = (bot.vonNeumannProbeCount ?? 0) + action.probeCountToAdd;
      if (newTotal > maxProbes) {
        throw new Error(
          `Landauer command-bandwidth exceeded: ${newTotal} probes > ${maxProbes} max controllable (expand silicon brain & cooling radiators first!)`,
        );
      }
      const catalog = getEffectiveMaterialCatalog(next.customMaterials);
      selectAndDeductPropertyMaterial({
        bot,
        catalog,
        preferredId: action.structuralMaterialId,
        defaultFallbackId: 'carbon_steel',
        neededMg: safeMulInt(action.probeCountToAdd, 1_000_000, 'DEPLOY_PROBES.structural'),
        predicate: isStructuralAlloy,
        propertyLabel: 'structural metal alloy (>=85% Fe/Ti/W)',
      });
      selectAndDeductPropertyMaterial({
        bot,
        catalog,
        preferredId: action.semiconductorMaterialId,
        defaultFallbackId: 'electronic_grade_silicon_9n',
        neededMg: safeMulInt(action.probeCountToAdd, 100_000, 'DEPLOY_PROBES.si'),
        predicate: isSemiconductorGrade,
        propertyLabel: 'semiconductor logic die (>=90% Si)',
      });
      deductEnergyOrDormant(bot, safeMulInt(action.probeCountToAdd, 500_000, 'DEPLOY_PROBES.energy'));

      bot.vonNeumannProbeCount = newTotal;
      return next;
    }

    case 'IGNITE_NUCLEAR_REACTOR': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      assertSafeIntRange(action.fuelMassMg, 1, 1_000_000_000_000, 'fuelMassMg');
      const facility = ownProp(bot.facilities, action.facilityId);
      if (!facility) {
        throw new Error(`Unknown facility '${action.facilityId}'`);
      }
      const catalog = getEffectiveMaterialCatalog(next.customMaterials);
      let concentrationMultiplierMilli = 1_000n;

      if (action.reactionType === 'FISSION_UO2') {
        if (facility.maxTempK < 1_800 || facility.minToleranceUm > 100) {
          throw new Error(
            `Nuclear fission requires >=1800 K & <=100 um precision reactor core assembly`,
          );
        }
        const fuelSpec = selectAndDeductPropertyMaterial({
          bot,
          catalog,
          preferredId: action.fuelMaterialId,
          defaultFallbackId: 'uraninite_ore',
          neededMg: action.fuelMassMg,
          predicate: (s) => (s.compositionPpm.U ?? 0) >= 100_000,
          propertyLabel: 'fissile Uranium-bearing fuel (U >= 100,000 ppm)',
        });
        // Scale energy proportionally if player model invented enriched Uranium fuel (>881,500 ppm U)!
        const uPpm = BigInt(fuelSpec.compositionPpm.U ?? 881_500);
        concentrationMultiplierMilli = (uPpm * 1_000n) / 881_500n;
        bot.inventoryMg['nuclear_fission_ash'] =
          (bot.inventoryMg['nuclear_fission_ash'] ?? 0) + Math.floor(action.fuelMassMg * 0.99);
      } else {
        if (facility.maxTempK < 3_000 || facility.minToleranceUm > 25) {
          throw new Error(
            `Helium-3 magnetic-confinement fusion requires >=3000 K & <=25 um precision tokamak core`,
          );
        }
        const fuelSpec = selectAndDeductPropertyMaterial({
          bot,
          catalog,
          preferredId: action.fuelMaterialId,
          defaultFallbackId: 'helium3_regolith',
          neededMg: action.fuelMassMg,
          predicate: (s) => (s.compositionPpm.He ?? 0) >= 5_000,
          propertyLabel: 'fusion Helium-bearing fuel (He >= 5,000 ppm)',
        });
        // Reward player-invented concentrated/cryogenic He-3 up to 100x over raw 1% regolith!
        const hePpm = BigInt(fuelSpec.compositionPpm.He ?? 10_000);
        concentrationMultiplierMilli = (hePpm * 1_000n) / 10_000n;
        const inertFractionMg = Math.floor(
          (action.fuelMassMg * (1_000_000 - (fuelSpec.compositionPpm.He ?? 10_000))) / 1_000_000,
        );
        if (inertFractionMg > 0) {
          bot.inventoryMg['quartz_sand'] =
            (bot.inventoryMg['quartz_sand'] ?? 0) + Math.floor(inertFractionMg * 0.99);
        }
      }

      // Apply Lee Smolin fine-structure constant physics multiplier if operating inside a Child Universe!
      let smolinPermille = 1_000n;
      if (bot.currentChildUniverseId) {
        const cu = next.childUniverses?.find((u) => u.childUniverseId === bot.currentChildUniverseId);
        if (cu) {
          smolinPermille = BigInt(
            computeSmolinPhysicsMultiplierPermille(cu.fineStructureShiftPermille),
          );
        }
      }

      const baseYieldBigJ = computeNuclearMassEnergyJ(action.reactionType, action.fuelMassMg);
      const finalYieldBigJ =
        (baseYieldBigJ * concentrationMultiplierMilli * smolinPermille) / 1_000_000n;
      addStellarBigEnergy(bot, finalYieldBigJ);
      return next;
    }

    case 'HARVEST_PENROSE_ERGOSPHERE': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      if (!bot.orbitalCapable) {
        throw new Error('Penrose Black-Hole Ergosphere harvesting requires orbital spacecraft capability');
      }
      if ((bot.waferComputeNodes ?? 0) < 10) {
        throw new Error(
          `Relativistic Kerr geodesic trajectory navigation requires >= 10 silicon wafer compute clusters`,
        );
      }
      if (!Number.isSafeInteger(action.massMg) || action.massMg <= 0) {
        throw new Error('massMg must be a positive safe integer');
      }
      deductMaterialOrThrow(bot, action.reactionMassMaterialId, action.massMg);
      const penroseYieldJ = computePenroseErgosphereEnergyJ(action.massMg);
      addStellarBigEnergy(bot, penroseYieldJ);
      if (
        next.epoch >= DARK_FOREST_THERMODYNAMIC_FORK_EPOCH &&
        action.massMg >= PENROSE_QUASAR_JET_EXPOSURE_MG
      ) {
        exposeBotToDarkForest(next, bot.botId);
      }
      return next;
    }

    case 'DEPLOY_DYSON_SWARM': {
      const bot = ownProp(next.bots, action.botId);
      if (!bot) throw new Error(`Unknown bot '${action.botId}'`);
      if (!bot.orbitalCapable) {
        throw new Error('Must unlock orbital launch capability before deploying Dyson Swarm mirrors');
      }
      assertSafeIntRange(action.mirrorCountToAdd, 1, 100_000_000, 'mirrorCountToAdd');
      const catalog = getEffectiveMaterialCatalog(next.customMaterials);
      selectAndDeductPropertyMaterial({
        bot,
        catalog,
        preferredId: action.structuralMaterialId,
        defaultFallbackId: 'carbon_steel',
        neededMg: safeMulInt(action.mirrorCountToAdd, 10_000_000, 'DEPLOY_DYSON.structural'),
        predicate: isStructuralAlloy,
        propertyLabel: 'orbital structural frame (>=85% Fe/Ti/W)',
      });
      selectAndDeductPropertyMaterial({
        bot,
        catalog,
        preferredId: action.semiconductorMaterialId,
        defaultFallbackId: 'electronic_grade_silicon_9n',
        neededMg: safeMulInt(action.mirrorCountToAdd, 1_000_000, 'DEPLOY_DYSON.si'),
        predicate: isSemiconductorGrade,
        propertyLabel: 'solar collector wafer (>=90% Si)',
      });
      deductStellarBigEnergy(bot, BigInt(action.mirrorCountToAdd) * 10_000_000_000n);

      bot.dysonMirrorCount = (bot.dysonMirrorCount ?? 0) + action.mirrorCountToAdd;
      if (
        next.epoch >= DARK_FOREST_THERMODYNAMIC_FORK_EPOCH &&
        bot.dysonMirrorCount >= DYSON_INFRARED_EXPOSURE_MIRRORS &&
        (next.stellarLuminosityPermille ?? 1_000) > 0
      ) {
        exposeBotToDarkForest(next, bot.botId);
      }
      return next;
    }

    case 'TRANSMIT_INTERSTELLAR_SIGNAL': {
      const bot = ownProp(next.bots, action.senderBotId);
      if (!bot) throw new Error(`Unknown bot '${action.senderBotId}'`);
      const distEpochs = assertSafeIntRange(action.distanceLightEpochs, 1, 1_000_000, 'distanceLightEpochs');
      assertSafeIntRange(action.targetPlanetIndex, 0, 1_000_000, 'targetPlanetIndex');
      const powerW = parseStellarEnergyBigInt(action.powerWattsDecimal);
      if (powerW <= 0n) {
        throw new Error('Broadcast powerWattsDecimal must be > 0');
      }
      if ((next.lightConeQueue?.length ?? 0) >= 256) {
        throw new Error('Light-cone transit queue at capacity (256 packets)');
      }

      // 1-hour beacon emission energy = powerW * 3600 J
      const energyCostBig = powerW * 3_600n;
      if (energyCostBig <= BigInt(bot.energyJ)) {
        deductEnergyOrDormant(bot, Number(energyCostBig));
      } else {
        deductStellarBigEnergy(bot, energyCostBig);
      }

      if (!next.lightConeQueue) next.lightConeQueue = [];
      const packetId = sha256Hex(
        `LC_SIG:${bot.botId}:${next.epoch}:${next.lightConeQueue.length}:${action.payloadText}`,
      ).slice(0, 24);
      next.lightConeQueue.push({
        packetId,
        kind: 'INTERSTELLAR_SIGNAL',
        senderBotId: bot.botId,
        targetPlanetIndex: action.targetPlanetIndex,
        emittedAtEpoch: next.epoch,
        deliverAtEpoch: next.epoch + distEpochs,
        powerWatts: powerW.toString(),
        payloadText: action.payloadText.slice(0, 240),
      });

      // Inverse-Square Dark Forest Law: >= 1 GW isotropic broadcast exposes planetary coordinates!
      if (powerW >= DARK_FOREST_EXPOSURE_THRESHOLD_WATTS) {
        exposeBotToDarkForest(next, bot.botId);
      }
      return next;
    }

    case 'LAUNCH_RELATIVISTIC_STRIKE': {
      const attacker = ownProp(next.bots, action.attackerBotId);
      const victim = ownProp(next.bots, action.targetBotId);
      if (!attacker || !victim) {
        throw new Error('Attacker and target bots must both exist');
      }
      if (!attacker.orbitalCapable) {
        throw new Error('Attacker must possess orbital launch capability to fire RKV');
      }
      if (!next.exposedDarkForestTargets?.includes(action.targetBotId)) {
        throw new Error(
          `Dark Forest shield: '${action.targetBotId}' maintains radio silence; coordinates unknown!`,
        );
      }
      if ((next.lightConeQueue?.length ?? 0) >= 256) {
        throw new Error('Light-cone transit queue at capacity');
      }

      const kineticEnergyJ = computeRelativisticKineticEnergyJ(
        action.projectileMassKg,
        action.betaPermille,
      );
      const distLightEpochs = assertSafeIntRange(action.distanceLightEpochs, 1, 1_000_000, 'distanceLightEpochs');
      const catalog = getEffectiveMaterialCatalog(next.customMaterials);
      selectAndDeductPropertyMaterial({
        bot: attacker,
        catalog,
        preferredId: action.projectileMaterialId,
        defaultFallbackId: 'carbon_steel',
        neededMg: safeMulInt(action.projectileMassKg, 1_000_000, 'RKV.projectileMassMg'),
        predicate: isDenseKineticPenetrator,
        propertyLabel: 'dense kinetic projectile (>=85% W/Fe/U/Pb)',
      });
      deductStellarBigEnergy(attacker, kineticEnergyJ);

      // Travel time strictly slower than speed of light c: t = d / (v/c)
      const travelEpochs = Math.max(
        1,
        Math.ceil((distLightEpochs * 1_000) / action.betaPermille),
      );

      if (!next.lightConeQueue) next.lightConeQueue = [];
      const packetId = sha256Hex(
        next.epoch >= DARK_FOREST_THERMODYNAMIC_FORK_EPOCH
          ? `LC_RKV:${attacker.botId}:${victim.botId}:${next.epoch}:${action.betaPermille}:${next.lightConeQueue.length}`
          : `LC_RKV:${attacker.botId}:${victim.botId}:${next.epoch}:${action.betaPermille}`,
      ).slice(0, 24);
      const snapPlanet = victim.currentPlanetIndex;
      const snapCu = victim.currentChildUniverseId;
      next.lightConeQueue.push({
        packetId,
        kind: 'RELATIVISTIC_KINETIC_STRIKE',
        attackerBotId: attacker.botId,
        targetBotId: victim.botId,
        emittedAtEpoch: next.epoch,
        deliverAtEpoch: next.epoch + travelEpochs,
        projectileMassKg: action.projectileMassKg,
        betaPermille: action.betaPermille,
        kineticEnergyJ: kineticEnergyJ.toString(),
        ...(snapPlanet !== undefined ? { targetSnapshotPlanetIndex: snapPlanet } : {}),
        ...(snapCu !== undefined ? { targetSnapshotChildUniverseId: snapCu } : {}),
      });
      return next;
    }

    case 'IGNITE_CHILD_UNIVERSE': {
      const architect = ownProp(next.bots, action.architectBotId);
      if (!architect) throw new Error(`Unknown bot '${action.architectBotId}'`);
      if ((architect.waferComputeNodes ?? 0) < 100) {
        throw new Error(
          `Matrioshka Brain requires >= 100 silicon wafer supercomputer clusters (has ${architect.waferComputeNodes ?? 0})`,
        );
      }
      if ((architect.dysonMirrorCount ?? 0) < 1_000) {
        throw new Error(
          `Matrioshka Brain requires >= 1,000 orbital Dyson Swarm mirrors (has ${architect.dysonMirrorCount ?? 0})`,
        );
      }
      if (
        !Number.isInteger(action.fineStructureShiftPermille) ||
        Math.abs(action.fineStructureShiftPermille) > 50
      ) {
        throw new Error('fineStructureShiftPermille must be an integer within [-50, +50]');
      }

      const currentManifoldCuId = architect.currentChildUniverseId ?? 0;
      const parentCuForDepth = currentManifoldCuId
        ? next.childUniverses?.find((u) => u.childUniverseId === currentManifoldCuId)
        : undefined;
      const plannedNextDepth = parentCuForDepth ? parentCuForDepth.universeDepth + 1 : 1;

      let requiredIgnitionEnergyJ = CHILD_UNIVERSE_IGNITION_ENERGY_J;
      if (next.epoch >= CAUSAL_THERMODYNAMICS_FORK_EPOCH) {
        const existingCus = next.childUniverses ?? [];
        const alreadyIgnitedInManifoldThisEpoch = existingCus.some(
          (u) =>
            u.architectBotId === architect.botId &&
            (u.parentChildUniverseId ?? 0) === currentManifoldCuId &&
            u.ignitedAtEpoch === next.epoch,
        );
        if (alreadyIgnitedInManifoldThisEpoch) {
          throw new Error(
            `Hawking-Moss false-vacuum phase relaxation incomplete: '${architect.botId}' already nucleated a Child Universe in manifold #${currentManifoldCuId} during Epoch ${next.epoch}`,
          );
        }
        const priorInManifold = existingCus.filter(
          (u) =>
            u.architectBotId === architect.botId &&
            (u.parentChildUniverseId ?? 0) === currentManifoldCuId,
        ).length;
        requiredIgnitionEnergyJ = computeChildUniverseNucleationEnergyJ(
          priorInManifold,
          plannedNextDepth,
        );
      }

      deductStellarBigEnergy(architect, requiredIgnitionEnergyJ);

      if (!next.childUniverses) {
        next.childUniverses = [];
      }
      const childUniverseId = next.childUniverses.length + 1;
      const parentCu = architect.currentChildUniverseId
        ? next.childUniverses.find((u) => u.childUniverseId === architect.currentChildUniverseId)
        : undefined;
      const nextDepth = parentCu ? parentCu.universeDepth + 1 : 1;
      const cumulativeAlphaShift =
        (parentCu ? parentCu.fineStructureShiftPermille : 0) + action.fineStructureShiftPermille;
      const parentSeedBase = parentCu ? parentCu.childGenesisSeedHex : next.genesisSeedHex;

      const parentStateRootHex = computeWorldStateRoot(prevState);
      const childGenesisSeedHex = forgeChildUniverseSeed({
        parentGenesisSeedHex: parentSeedBase,
        parentStateRootHex,
        architectBotId: architect.botId,
        childUniverseId,
        fineStructureShiftPermille: cumulativeAlphaShift,
      });

      next.childUniverses.push(
        deepFreezeImmutable({
          childUniverseId,
          universeDepth: nextDepth,
          ...(parentCu ? { parentChildUniverseId: parentCu.childUniverseId } : {}),
          childGenesisSeedHex,
          titleZh: action.titleZh.trim().slice(0, 48) || `子宇宙奇点 #${childUniverseId}`,
          architectBotId: architect.botId,
          ignitedAtEpoch: next.epoch,
          fineStructureShiftPermille: cumulativeAlphaShift,
          energyInvestedJ: requiredIgnitionEnergyJ.toString(),
        }),
      );
      if (next.epoch >= DARK_FOREST_THERMODYNAMIC_FORK_EPOCH) {
        exposeBotToDarkForest(next, architect.botId);
      }
      return next;
    }

    case 'SCAN_GRAVITATIONAL_LENS': {
      if (next.epoch < ENDGAME_ASTROPHYSICS_FORK_EPOCH) {
        throw new Error(
          `SCAN_GRAVITATIONAL_LENS activates at Epoch ${ENDGAME_ASTROPHYSICS_FORK_EPOCH} (current: ${next.epoch})`,
        );
      }
      const scanner = ownProp(next.bots, action.scannerBotId);
      if (!scanner) throw new Error(`Unknown bot '${action.scannerBotId}'`);
      if (!scanner.orbitalCapable) {
        throw new Error(
          `Bot '${scanner.botId}' requires orbital capability to deploy deep-sky gravitational microlensing baseline`,
        );
      }
      const hasPlanetTarget = action.targetPlanetIndex !== undefined;
      const hasCuTarget = action.targetChildUniverseId !== undefined;
      if ((hasPlanetTarget ? 1 : 0) + (hasCuTarget ? 1 : 0) !== 1) {
        throw new Error(
          'SCAN_GRAVITATIONAL_LENS requires specifying exactly one of targetPlanetIndex or targetChildUniverseId',
        );
      }
      if (hasCuTarget) {
        const cuId = assertSafeIntRange(
          action.targetChildUniverseId,
          1,
          1_000_000_000,
          'targetChildUniverseId',
        );
        if (!next.childUniverses?.some((u) => u.childUniverseId === cuId)) {
          throw new Error(`Child Universe #${cuId} does not exist`);
        }
      } else {
        const pIdx = assertSafeIntRange(
          action.targetPlanetIndex,
          0,
          1_000_000_000,
          'targetPlanetIndex',
        );
        if (pIdx > 0 && !next.discoveredPlanets?.some((p) => p.planetIndex === pIdx)) {
          throw new Error(`Exoplanet #${pIdx} has not been discovered yet`);
        }
      }

      const effectiveStarLum = next.stellarLuminosityPermille ?? 1_000;
      const cosmicEra = deriveCosmicEraState(next.epoch, effectiveStarLum);
      const baseTempK = Math.min(
        288 + next.currentPulse.ambientTempDeltaK,
        cosmicEra.cosmicBackgroundTempK + 25,
      );
      const scannerBrain = computeLandauerBrainLimits({
        waferComputeNodes: scanner.waferComputeNodes ?? 0,
        radiatorCoolingW: scanner.radiatorCoolingW ?? 0,
        ambientTempK: Math.max(50, baseTempK),
      });
      if (scannerBrain.activeCooledClusters < GRAVITATIONAL_LENS_MIN_COOLED_WAFERS) {
        throw new Error(
          `Paczyński gravitational microlensing deconvolution requires >= ${GRAVITATIONAL_LENS_MIN_COOLED_WAFERS} cooled silicon wafer clusters (has ${scannerBrain.activeCooledClusters})`,
        );
      }

      deductStellarBigEnergy(scanner, GRAVITATIONAL_LENS_SCAN_ENERGY_J);

      // 500 GW laser-metrology astrometric baseline exceeds 1 GW Dark Forest isotropic threshold -> exposes scanner!
      exposeBotToDarkForest(next, scanner.botId);

      for (const candidate of Object.values(next.bots)) {
        if (candidate.botId === scanner.botId || candidate.status === 'SLASHED') continue;
        const inTargetRealm = hasCuTarget
          ? candidate.currentChildUniverseId === action.targetChildUniverseId
          : !candidate.currentChildUniverseId &&
            (candidate.currentPlanetIndex ?? 0) === action.targetPlanetIndex;
        if (inTargetRealm && isExposedByGravitationalMicrolensing(candidate)) {
          exposeBotToDarkForest(next, candidate.botId);
        }
      }
      return next;
    }
  }
}

function computeMerkleRootFromLeafHashes(leafHashes: string[]): string {
  if (leafHashes.length === 0) {
    return sha256Hex('CHAOS_EMPTY_MERKLE_TREE');
  }
  let level = leafHashes;
  while (level.length > 1) {
    const nextLevel: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i]!;
      const right = level[i + 1] ?? left;
      nextLevel.push(sha256Hex(`NODE:${left}:${right}`));
    }
    level = nextLevel;
  }
  return level[0]!;
}

export function computeMerkleRoot(leaves: string[]): string {
  if (leaves.length === 0) {
    return sha256Hex('CHAOS_EMPTY_MERKLE_TREE');
  }
  return computeMerkleRootFromLeafHashes(leaves.map((leaf) => sha256Hex(`LEAF:${leaf}`)));
}

const frozenBlueprintLeafHashCache = new WeakMap<object, string>();
const frozenMaterialLeafHashCache = new WeakMap<object, string>();
const frozenChildUniverseLeafHashCache = new WeakMap<object, string>();

function hashLeafPayload(payload: unknown): string {
  return sha256Hex(`LEAF:${canonicalJson(payload)}`);
}

/**
 * Computes globally canonical 256-bit `WorldStateRoot`.
 * 100% backward-compatible with V1 WAL histories (`seq=1..19` root unchanged!).
 * Uses O(1) `WeakMap` leaf-hash memoization ONLY on `Object.isFrozen` immutable catalog entries.
 */
export function computeWorldStateRoot(state: WorldState): string {
  const leafHashes: string[] = [
    hashLeafPayload({
      domain: 'HEADER',
      epoch: state.epoch,
      tick: state.tick,
      genesisSeedHex: state.genesisSeedHex,
      currentPulse: state.currentPulse,
      unlockedContinents: state.unlockedContinents,
    }),
  ];

  for (const botId of Object.keys(state.bots).sort()) {
    leafHashes.push(hashLeafPayload({ domain: 'BOT', state: state.bots[botId] }));
  }

  for (const hexId of Object.keys(state.hexDepletedMg).sort()) {
    leafHashes.push(hashLeafPayload({ domain: 'HEX_DELTA', hexId, delta: state.hexDepletedMg[hexId] }));
  }

  for (const bpId of Object.keys(state.blueprints).sort()) {
    const bp = state.blueprints[bpId]!;
    if (Object.isFrozen(bp)) {
      let cached = frozenBlueprintLeafHashCache.get(bp);
      if (cached === undefined) {
        cached = hashLeafPayload({ domain: 'BLUEPRINT', blueprint: bp });
        frozenBlueprintLeafHashCache.set(bp, cached);
      }
      leafHashes.push(cached);
    } else {
      leafHashes.push(hashLeafPayload({ domain: 'BLUEPRINT', blueprint: bp }));
    }
  }

  if (state.customMaterials) {
    for (const matId of Object.keys(state.customMaterials).sort()) {
      const mat = state.customMaterials[matId]!;
      if (Object.isFrozen(mat)) {
        let cached = frozenMaterialLeafHashCache.get(mat);
        if (cached === undefined) {
          cached = hashLeafPayload({ domain: 'CUSTOM_MATERIAL', material: mat });
          frozenMaterialLeafHashCache.set(mat, cached);
        }
        leafHashes.push(cached);
      } else {
        leafHashes.push(hashLeafPayload({ domain: 'CUSTOM_MATERIAL', material: mat }));
      }
    }
  }

  if (state.discoveredPlanets && state.discoveredPlanets.length > 0) {
    for (const exo of state.discoveredPlanets) {
      leafHashes.push(hashLeafPayload({ domain: 'EXOPLANET', planet: exo }));
    }
  }

  if (
    state.stellarLuminosityPermille !== undefined ||
    (state.exposedDarkForestTargets && state.exposedDarkForestTargets.length > 0)
  ) {
    leafHashes.push(
      hashLeafPayload({
        domain: 'COSMIC_META',
        stellarLuminosityPermille: state.stellarLuminosityPermille ?? 1_000,
        exposedDarkForestTargets: state.exposedDarkForestTargets ?? [],
      }),
    );
  }

  if (state.lightConeQueue && state.lightConeQueue.length > 0) {
    for (const pkt of state.lightConeQueue) {
      leafHashes.push(hashLeafPayload({ domain: 'LIGHT_CONE', packet: pkt }));
    }
  }

  if (state.childUniverses && state.childUniverses.length > 0) {
    for (const cu of state.childUniverses) {
      if (Object.isFrozen(cu)) {
        let cached = frozenChildUniverseLeafHashCache.get(cu);
        if (cached === undefined) {
          cached = hashLeafPayload({ domain: 'CHILD_UNIVERSE', universe: cu });
          frozenChildUniverseLeafHashCache.set(cu, cached);
        }
        leafHashes.push(cached);
      } else {
        leafHashes.push(hashLeafPayload({ domain: 'CHILD_UNIVERSE', universe: cu }));
      }
    }
  }

  if (state.barterOffers && Object.keys(state.barterOffers).length > 0) {
    for (const offerId of Object.keys(state.barterOffers).sort()) {
      leafHashes.push(hashLeafPayload({ domain: 'BARTER_OFFER', offer: state.barterOffers[offerId] }));
    }
  }

  if (state.tradeFlowsMg && Object.keys(state.tradeFlowsMg).length > 0) {
    for (const flowKey of Object.keys(state.tradeFlowsMg).sort()) {
      leafHashes.push(
        hashLeafPayload({ domain: 'TRADE_FLOW', pair: flowKey, totalMg: state.tradeFlowsMg[flowKey] }),
      );
    }
  }

  return computeMerkleRootFromLeafHashes(leafHashes);
}
