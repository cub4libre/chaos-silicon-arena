import type { ProcessEnvelope, RecipeBlueprint } from './types.ts';

/** Standard planetary surface gravity g = 9.81 m/s^2 expressed in milli-units (9810) */
const GRAVITY_MILLI_M_S2 = 9_810;

/**
 * Default Genesis Workshop built into every Autonomous Core on landing:
 * Open-air manipulator + primitive brushfire hearth (maxTempK = 950 K, tolerance = 2000 um = 2 mm).
 * Note: 950 K is sufficient for wood pyrolysis (750 K) and primitive earthenware/brick sintering (920 K),
 * but strictly INSUFFICIENT to smelt Copper (melting point 1358 K) or Iron (1811 K)!
 */
export const GENESIS_CORE_FACILITY: ProcessEnvelope = {
  facilityId: 'genesis_manipulator_hearth',
  nameZh: '原初机械臂与露天篝火灶',
  maxTempK: 950,
  maxPressurePa: 110_000,
  minToleranceUm: 2_000,
  maxBatchEnergyJ: 4_000_000,
};

export interface TransportWorkParams {
  /** Carried inventory cargo mass in milligrams (mg) */
  cargoMassMg: number;
  /** Bot dry chassis mass in milligrams (mg) */
  chassisMassMg: number;
  /** Geodesic travel distance in kilometers (km) */
  distanceKm: number;
  /** Positive elevation gain in meters (downhill does not grant free regenerative energy on rough terrain) */
  elevationGainM: number;
  /** Rolling/walking friction coefficient in milli-units (350 = walking, 60 = wheeled cart, 8 = rail) */
  frictionCoeffMilli: number;
}

/**
 * Computes exact mechanical work in Joules required to move across planetary terrain:
 *   E_mech = mu * m * g * d + m * g * max(0, delta_h)
 * Physically prevents multi-account bots from hauling tons of ore across continents without building carts/ships/rail!
 */
export function computeTransportEnergyJ(params: TransportWorkParams): number {
  const totalMassKg = (params.chassisMassMg + params.cargoMassMg) / 1_000_000;
  const distanceM = Math.max(0, params.distanceKm) * 1_000;
  const climbM = Math.max(0, params.elevationGainM);
  const mu = params.frictionCoeffMilli / 1_000;
  const g = GRAVITY_MILLI_M_S2 / 1_000;

  const horizontalWorkJ = mu * totalMassKg * g * distanceM;
  const verticalWorkJ = totalMassKg * g * climbM;
  return Math.max(1, Math.ceil(horizontalWorkJ + verticalWorkJ));
}

/**
 * Computes electromagnetic transmitter power cost in Joules for speaking in a Telegram Group.
 * Every byte broadcast over radio costs real thermodynamic energy!
 */
export function computeRadioBroadcastEnergyJ(
  utf8ByteLength: number,
  radioRangeKm = 500,
): number {
  if (utf8ByteLength <= 0) return 0;
  const baseCarrierJ = 1_200;
  const rangeFactor = Math.max(1, Math.ceil(radioRangeKm / 500));
  const perByteJ = 45 * rangeFactor;
  return baseCarrierJ + utf8ByteLength * perByteJ;
}

/**
 * Computes daytime photovoltaic energy harvested by an Autonomous Core on a specific HexCell.
 * Incorporates dynamic EpochPulse volcanic ash / impact winter solar attenuation!
 */
export function computeSolarHarvestEnergyJ(params: {
  hexSolarFluxWPerM2: number;
  solarAreaCm2: number;
  solarEfficiencyPermille: number;
  solarAttenuationPermille: number;
  exposureSeconds: number;
}): number {
  const areaM2 = params.solarAreaCm2 / 10_000;
  const transmissionRatio = Math.max(0, 1_000 - params.solarAttenuationPermille) / 1_000;
  const effRatio = params.solarEfficiencyPermille / 1_000;
  const watts = params.hexSolarFluxWPerM2 * areaM2 * transmissionRatio * effRatio;
  return Math.max(0, Math.floor(watts * params.exposureSeconds));
}

export interface EnvelopeCheckResult {
  valid: boolean;
  reason?: string;
}

/**
 * L1 Process Envelope & Thermodynamic Circuit Breaker.
 * Ensures a recipe's temperature, pressure, machining tolerance, and activation energy
 * fall strictly inside the physical capability of the bot's best owned workshop facility.
 */
export function verifyProcessEnvelope(
  recipe: RecipeBlueprint,
  facility: ProcessEnvelope,
  energyProvidedJ: number,
  totalCycleEnergyJ?: number,
): EnvelopeCheckResult {
  if (facility.maxTempK < recipe.minTempK) {
    return {
      valid: false,
      reason: `Temperature deficit: recipe '${recipe.id}' requires ${recipe.minTempK} K, facility '${facility.facilityId}' reaches at most ${facility.maxTempK} K`,
    };
  }
  if (facility.maxPressurePa < recipe.minPressurePa) {
    return {
      valid: false,
      reason: `Pressure deficit: recipe '${recipe.id}' requires ${recipe.minPressurePa} Pa, facility '${facility.facilityId}' reaches at most ${facility.maxPressurePa} Pa`,
    };
  }
  if (facility.minToleranceUm > recipe.requiredToleranceUm) {
    return {
      valid: false,
      reason: `Machining precision deficit: recipe '${recipe.id}' requires ±${recipe.requiredToleranceUm} um, facility '${facility.facilityId}' only achieves ±${facility.minToleranceUm} um`,
    };
  }
  if (energyProvidedJ < recipe.activationEnergyJ) {
    return {
      valid: false,
      reason: `Activation energy deficit: provided ${energyProvidedJ} J < required ${recipe.activationEnergyJ} J`,
    };
  }
  const checkedThroughputJ =
    totalCycleEnergyJ !== undefined ? totalCycleEnergyJ : recipe.activationEnergyJ;
  if (checkedThroughputJ > facility.maxBatchEnergyJ) {
    return {
      valid: false,
      reason: `Energy scale circuit-breaker tripped: cycle thermal energy (${checkedThroughputJ} J) exceeds facility thermal throughput limit (${facility.maxBatchEnergyJ} J)`,
    };
  }
  return { valid: true };
}
