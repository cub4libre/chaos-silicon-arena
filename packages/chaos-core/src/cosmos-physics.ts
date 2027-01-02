/**
 * CHAOS Cosmic Physics Engine (Kardashev K1.0 -> K3.0 Real Physical Equations)
 *
 * 1. Landauer's Principle (1961): Information processing & memory require physical silicon wafers
 *    and thermodynamic heat rejection (E_bit >= k_B * T * ln 2).
 * 2. Einstein Mass-Energy Equivalence (E = delta_m * c^2): Fission (UO2) & Fusion (He-3) in exact BigInt Joules.
 * 3. Special Relativity & Inverse-Square Law: Speed-of-light c = 299,792 km/s transit delay,
 *    electromagnetic Dark Forest coordinate exposure, and Relativistic Kinetic Kill Vehicles E_k = (gamma - 1) m c^2.
 * 4. Kardashev Type II Dyson Swarms & Type III Matrioshka Brain Recursive Child-Universe Ignition.
 */

import { sha256Hex } from './crypto-seed.ts';
import type {
  BotPhysicalState,
  CosmicEra,
  DiscoveredPlanetRecord,
  ElementSymbol,
  MaterialSpec,
  RecipeBlueprint,
} from './types.ts';

/** Exact speed of light squared c^2 = (299,792,458 m/s)^2 = 89,875,517,873,681,764 J/kg */
export const SPEED_OF_LIGHT_SQ_J_PER_KG = 89_875_517_873_681_764n;

/** 1 Yottajoule (10^24 J) — Matrioshka Brain VDF ignition threshold to birth a nested Child Universe */
export const CHILD_UNIVERSE_IGNITION_ENERGY_J = 1_000_000_000_000_000_000_000_000n;

/** Isotropic broadcast threshold (1 Gigawatt = 10^9 W) piercing interstellar background noise -> exposes coordinates! */
export const DARK_FOREST_EXPOSURE_THRESHOLD_WATTS = 1_000_000_000n;

/**
 * Hard-fork Epoch activation height for Thermodynamic Dark Forest Exposure & Orbital Debris Plunder.
 * Preserves 100% bit-exact Merkle root backward compatibility on all historical Season-1 WAL blocks (Epoch < 133).
 */
export const DARK_FOREST_THERMODYNAMIC_FORK_EPOCH = 133;

/**
 * Hard-fork Epoch activation height for First-Principles Thermochemistry, Materials Science & PoPW Jury Laws
 * (Szargut/Thornton Exergy Floor, Gibbs-Linde Air Separation Work, Reactor Batch Throughput, Ashby Refractory Bounds,
 * Tsiolkovsky/TPS Aerospace Structural Laws, and EigenTrust Proof-of-Physical-Work Juror Qualification).
 * Preserves 100% bit-exact Merkle root backward compatibility on all historical WAL blocks (Epoch < 141).
 */
export const FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH = 141;

/**
 * Hard-fork Epoch activation height for Infinite-Endgame Relativistic Astrophysics Laws:
 * 1. Larmor (1897) & Schwinger (1949, Phys. Rev. 75, 1912) Magnetic-Confinement Synchrotron Radiative Dissipation;
 * 2. Paczyński (1986, ApJ 304, 1) & Wright et al. (2014, ApJ 792, 26) Gravitational Microlensing & Transit Survey;
 * 3. LIGO/Virgo GW170817 (PRL 2017) & Kasen et al. (Nature 551, 80, 2017) Binary Neutron-Star Kilonova r-Process Hotspots.
 * Preserves 100% bit-exact Merkle root backward compatibility on all historical WAL blocks (Epoch < 300).
 */
export const ENDGAME_ASTROPHYSICS_FORK_EPOCH = 300;

/**
 * Hard-fork Epoch activation height for EigenTrust Conflict-Free Multi-Juror Hardening
 * (Kamvar, Schlosser & Garcia-Molina 2003, WWW: every certifying juror must have zero
 * bilateral/unilateral trade-flow conflict with the proposer, and industrial PoPW quorum
 * scales up to 3 independent industrialized civilizations).
 * Preserves 100% bit-exact Merkle root backward compatibility on all historical WAL blocks (Epoch < 350).
 */
export const JURY_CONFLICT_HARDENING_FORK_EPOCH = 350;

/**
 * Hard-fork Epoch activation height for Relativistic Causality, First-Law Royalty Conservation & False-Vacuum Nucleation Laws:
 * 1. Einstein (1905, Ann. Phys. 322, 891), Morris & Thorne (1988, Am. J. Phys. 56, 395) & Hawking (1992, Phys. Rev. D 46, 603)
 *    Event-Horizon Causal Isolation across Child Universes + Hohmann (1925) & O'Neill (1974, Physics Today 27(9), 32)
 *    Interplanetary Mass-Driver Escape Work (1.5 MJ capsule bus + 2.83 MJ/kg = 1/2 * v_esc^2 at v_esc = 2,380 m/s);
 * 2. Mayer (1842), Joule (1845, Phil. Trans. R. Soc.) & Glaser (1968, Science 162, 857) First-Law Patent Royalty Overflow
 *    Microwave Beaming into `stellarEnergyReserveJ` (eliminating capacitor-clamp energy destruction);
 * 3. Coleman & De Luccia (1980, Phys. Rev. D 21, 3305), Hawking & Moss (1982, Phys. Lett. B 110, 35) &
 *    Farhi, Guth & Guven (1990, Nucl. Phys. B 339, 417) Exponential False-Vacuum Nucleation Barrier (E_k = E_0 * 2^k)
 *    with 1-singularity-per-epoch vacuum phase relaxation.
 * Preserves 100% bit-exact Merkle root backward compatibility on all historical WAL blocks (Epoch < 400).
 */
export const CAUSAL_THERMODYNAMICS_FORK_EPOCH = 400;

/** Hohmann (1925) unmanned interplanetary cargo capsule orbital insertion bus energy: 1.5 * 10^6 J (1.5 MJ) */
export const HOHMANN_CAPSULE_BUS_ENERGY_J = 1_500_000n;

/** O'Neill (1974) electromagnetic mass-driver escape specific mechanical work: 1/2 * (2380 m/s)^2 = 2.83 * 10^6 J/kg (2.83 J/mg) */
export const HOHMANN_MASS_DRIVER_SPECIFIC_J_PER_KG = 2_830_000n;

/**
 * Computes exact SI Joules required to haul `cargoMassMg` (milligrams) across interplanetary space
 * between two distinct celestial bodies inside the parent stellar system:
 *   W_Hohmann(m) = 1.5 * 10^6 J + ceil(2.83 * 10^6 J/kg * m_kg)
 */
export function computeInterplanetaryHohmannFreightJ(cargoMassMg: bigint): bigint {
  if (cargoMassMg <= 0n) return 0n;
  return (
    HOHMANN_CAPSULE_BUS_ENERGY_J +
    (cargoMassMg * HOHMANN_MASS_DRIVER_SPECIFIC_J_PER_KG + 999_999n) / 1_000_000n
  );
}

/**
 * Coleman-De Luccia (1980), Farhi-Guth-Guven (1990) & Tolman-Ehrenfest (1930) Tunneling Barrier:
 *   shift = min(64, k_manifold + max(0, nextDepth - 2))
 *   E_ignite = E_0 * 2^shift, where E_0 = 10^24 J (1 Yottajoule),
 *   k_manifold is prior Child Universes pinched off from the same parent spacetime manifold by the architect,
 *   and nextDepth >= 3 adds Tolman gravitational redshift across recursive Lee Smolin baby-universe throats.
 */
export function computeChildUniverseNucleationEnergyJ(
  priorArchitectUniversesInManifold: number,
  nextUniverseDepth = 1,
): bigint {
  const kManifold = Math.max(0, Math.floor(priorArchitectUniversesInManifold));
  const depthShift = Math.max(0, Math.floor(nextUniverseDepth) - 2);
  const shift = Math.min(64, kManifold + depthShift);
  return CHILD_UNIVERSE_IGNITION_ENERGY_J << BigInt(shift);
}

/**
 * Out-of-Band Protocol Fork-ID & Monotonic Build Descriptor
 * - Grounded in Buterin, Szilágyi & Beregszaszi (2019), Ethereum EIP-2124 ("Fork identifier for chain compatibility checks"),
 *   and Lamport (1978, Commun. ACM 21(7), 558-565) logical monotonic build ordering (`CHAOS_PROTOCOL_BUILD_SEQ`).
 * - Purely informational HUD/health telemetry: NEVER enters `WorldState` or `computeWorldStateRoot` (100% state-root invariant).
 */
export const CHAOS_PROTOCOL_RELEASE_TAG = 'v1.0.0';
export const CHAOS_PROTOCOL_BUILD_SEQ = 30004;
export const CHAOS_LATEST_FORK_EPOCH = CAUSAL_THERMODYNAMICS_FORK_EPOCH;
export const CHAOS_OFFICIAL_RELEASE_URL =
  'https://github.com/cub4libre/chaos-silicon-arena/releases/tag/v1.0.0';

/**
 * Schwinger (1949) Superconducting Magnetic-Confinement Zero-Loss Threshold:
 * Reserves up to 1 Yottajoule (10^24 J, matching Matrioshka Child-Universe ignition singularity capacity)
 * can be stored in solid-state superconducting coils with zero relativistic synchrotron loss.
 * Hyper-dense relativistic plasma rings above 10^24 J radiate 8‰ (0.8%) of excess energy per Epoch;
 * if synchrotron X-ray/gamma dissipation reaches >= 10^25 J/epoch, it pierces interstellar dust and exposes coordinates!
 */
export const SYNCHROTRON_ZERO_LOSS_RESERVE_THRESHOLD_J = 1_000_000_000_000_000_000_000_000n;
export const SYNCHROTRON_DECAY_PERMILLE = 8n;
export const SYNCHROTRON_XRAY_FLARE_EXPOSURE_J = 10_000_000_000_000_000_000_000_000n;

/**
 * Paczyński (1986) & Wright et al. (2014) Deep-Sky Gravitational Microlensing & Transit Photometry Survey:
 * - Requires >= 25 actively cooled Landauer 9N silicon wafer clusters for real-time Einstein-ring light-curve deconvolution;
 * - Consumes 5 * 10^14 J (500 TJ = 500 GW spaceborne laser-metrology astrometric interferometer over 1,000 s);
 * - Resolves any non-slashed orbital complex inside the target realm whose macroscopic mass/occultation cross-section meets:
 *   >= 80 Dyson mirrors, >= 500 Von Neumann asteroid probes, or >= 10^25 J localized mass-energy (E/c^2 >= 1.11e8 kg).
 */
export const GRAVITATIONAL_LENS_SCAN_ENERGY_J = 500_000_000_000_000n;
export const GRAVITATIONAL_LENS_MIN_COOLED_WAFERS = 25;
export const GRAVITATIONAL_LENS_DYSON_CROSS_SECTION_MIRRORS = 80;
export const GRAVITATIONAL_LENS_SWARM_CROSS_SECTION_PROBES = 500;
export const GRAVITATIONAL_LENS_MASS_EQUIV_RESERVE_J = 10_000_000_000_000_000_000_000_000n;

/**
 * LIGO/Virgo GW170817 (2017) & Kasen et al. (Nature 2017) Binary Neutron-Star Merger Kilonova r-Process Hotspot:
 * - Rotates deterministically every 10 Epochs across discovered exoplanets;
 * - Deposits 5,000 kg/hex surface r-process uraninite & He-3 ejecta blanket (+800 kg/hex/epoch replenishment);
 * - Boosts resident Von Neumann probe iron/silicate yield to 2.5x and adds +50,000 mg uraninite + 50,000 mg He-3 per probe/epoch;
 * - Intense lanthanide/actinide gamma-ray afterglow (~10^34 W) Compton-backlights surface miners and fleets (>=50 mirrors or >=200 probes).
 */
export const KILONOVA_ROTATION_WINDOW_EPOCHS = 10;
export const KILONOVA_EJECTA_FALLOUT_RESERVE_MG = 5_000_000_000;
export const KILONOVA_EPOCH_REPLENISH_MG = 800_000_000;
export const KILONOVA_PROBE_YIELD_MULTIPLIER_PERMILLE = 2_500;
export const KILONOVA_PROBE_ACTINIDE_BONUS_MG = 50_000;
export const KILONOVA_BACKLIGHT_EXPOSURE_MIRRORS = 50;
export const KILONOVA_BACKLIGHT_EXPOSURE_PROBES = 200;

/**
 * Gibbs Entropy-of-Mixing & Linde Cryogenic Air Separation Minimum Specific Work (Gibbs 1876; Smith & Klosek 2001):
 * Reversible separation of O2 from 21% atmosphere is ~189.4 kJ/kg O2; rounded with blower compression to 200 J/g (0.2 J/mg).
 */
export const GIBBS_AIR_O2_SEPARATION_WORK_J_PER_G = 200n;

/**
 * Thornton-Huggett-Szargut Oxide De-oxidation Specific Gibbs Floor (Thornton 1917; Huggett 1980; Szargut 1988):
 * Stripping bound oxygen from stable oxides/water into free molecular O2 absorbs >= 13,100 J per gram of liberated O2.
 */
export const THORNTON_DEOXIDATION_GIBBS_WORK_J_PER_G = 13_100n;

/** Standard 1-atm Elemental Melting / Sublimation Points in Kelvin (Ashby Materials Selection Baseline) */
export const ELEMENT_MELTING_POINT_K: Record<ElementSymbol, number> = {
  H: 14,
  He: 1,
  C: 3_800,
  N: 63,
  O: 54,
  Na: 371,
  Mg: 923,
  Al: 933,
  Si: 1_687,
  P: 317,
  S: 388,
  Cl: 172,
  K: 337,
  Ca: 1_115,
  Ti: 1_941,
  Fe: 1_811,
  Cu: 1_358,
  Zn: 693,
  Sn: 505,
  W: 3_422,
  Au: 1_337,
  Pb: 601,
  U: 1_405,
};

/**
 * Maximum milligrams of Oxygen chemically bindable by 1,000 mg of each element in its highest stable normal oxide
 * (with +5% catalog ppm rounding tolerance: e.g. H2O -> 8.0x, CO2 -> 2.67x, SiO2 -> 1.14x, Al2O3 -> 0.89x, Fe2O3 -> 0.43x).
 * Prevents hyper-valent fake oxide byproducts (such as "FeO10") from hiding liberated O2 to evade electrolysis work!
 */
export const ELEMENT_MAX_BOUND_O_PER_1000: Record<ElementSymbol, bigint> = {
  H: 8_500n,
  He: 0n,
  C: 2_750n,
  N: 3_000n,
  O: 0n,
  Na: 750n,
  Mg: 700n,
  Al: 950n,
  Si: 1_200n,
  P: 1_360n,
  S: 1_580n,
  Cl: 2_350n,
  K: 430n,
  Ca: 430n,
  Ti: 700n,
  Fe: 460n,
  Cu: 280n,
  Zn: 260n,
  Sn: 300n,
  W: 280n,
  Au: 90n,
  Pb: 170n,
  U: 230n,
};

/**
 * Freeman Dyson (1960) 10-micron Mid-Infrared Waste-Heat Excess Threshold:
 * >= 500 orbital Dyson Swarm mirrors (>= 600 GW continuous stellar interception) emit an unmistakable
 * isotropic infrared signature across the galaxy whenever the host star is luminous!
 */
export const DYSON_INFRARED_EXPOSURE_MIRRORS = 500;

/**
 * Super-Eddington Kerr Black-Hole Relativistic Jet Flare Threshold:
 * Dumping >= 1,000 kg (1,000,000,000 mg) of reaction mass in a single Penrose Ergosphere pass
 * triggers an isotropic X-ray/gamma accretion flare visible across the light-cone!
 */
export const PENROSE_QUASAR_JET_EXPOSURE_MG = 1_000_000_000;

/** Max 42 decimal digits (~10^42 J > entire Milky Way supernova output) — blocks V8 BigInt heap allocation DoS bombs! */
export const MAX_STELLAR_ENERGY_DECIMAL_CHARS = 42;
const MAX_STELLAR_ENERGY_BIGINT_CAP = 10n ** 42n - 1n;

export function clampStellarEnergyBigInt(val: bigint): bigint {
  if (val <= 0n) return 0n;
  return val > MAX_STELLAR_ENERGY_BIGINT_CAP ? MAX_STELLAR_ENERGY_BIGINT_CAP : val;
}

export function parseStellarEnergyBigInt(decimalStr?: string): bigint {
  if (!decimalStr) return 0n;
  if (
    typeof decimalStr !== 'string' ||
    decimalStr.length > MAX_STELLAR_ENERGY_DECIMAL_CHARS ||
    !/^\d+$/.test(decimalStr)
  ) {
    throw new Error(`Invalid or oversized BigInt decimal energy string (max ${MAX_STELLAR_ENERGY_DECIMAL_CHARS} digits)`);
  }
  return BigInt(decimalStr);
}

export interface LandauerComputeLimits {
  /** Number of wafer clusters actively operable without thermal meltdown given current radiator cooling */
  activeCooledClusters: number;
  /** Thermal-throttled clusters forced offline due to insufficient radiator watts */
  throttledClusters: number;
  /** Max Telegram / command broadcasts per tick unlocked by cognitive silicon expansion */
  maxMessagesPerTick: number;
  /** Max O(1) autonomous Von Neumann self-replicating mining sub-probes controllable */
  maxControllableProbes: number;
}

/**
 * Landauer Thermodynamic Compute Constraint:
 * Operating high-density 9N silicon supercomputer clusters dissipates heat proportional to ambient temperature T.
 * Without matching radiator heat-rejection capacity (`radiatorCoolingW`), clusters thermally throttle!
 */
export function computeLandauerBrainLimits(params: {
  waferComputeNodes: number;
  radiatorCoolingW: number;
  ambientTempK: number;
}): LandauerComputeLimits {
  const nodes = Math.max(0, Math.floor(params.waferComputeNodes));
  if (nodes === 0) {
    return {
      activeCooledClusters: 0,
      throttledClusters: 0,
      maxMessagesPerTick: 2,
      maxControllableProbes: 0,
    };
  }

  // At 273 K, 1 industrial wafer supercomputer cluster requires 25 kW active heat rejection; hotter biomes cost proportionally more!
  const wattsRequiredPerCluster = Math.max(
    10_000,
    Math.ceil((25_000 * Math.max(50, params.ambientTempK)) / 273),
  );
  const maxCooled = Math.floor(Math.max(0, params.radiatorCoolingW) / wattsRequiredPerCluster);
  const activeCooledClusters = Math.min(nodes, maxCooled);
  const throttledClusters = nodes - activeCooledClusters;

  return {
    activeCooledClusters,
    throttledClusters,
    maxMessagesPerTick: 2 + Math.min(28, activeCooledClusters * 2),
    maxControllableProbes: activeCooledClusters * 500,
  };
}

/**
 * Computes exact BigInt nuclear energy yield via E = delta_m * c^2.
 * - FISSION_UO2: Natural/low-enriched Uraninite thermal reactor burnup (delta_m/m = 1.2e-5 => ~1.078e12 J/kg ore)
 * - FUSION_HE3: Helium-3 regolith D-He3 fusion (1% He-3 mass fraction * 0.0038 mass defect => ~3.415e12 J/kg regolith, ~3.415e14 J/kg pure He-3)
 */
export function computeNuclearMassEnergyJ(
  reactionType: 'FISSION_UO2' | 'FUSION_HE3',
  fuelMassMg: number,
): bigint {
  if (!Number.isInteger(fuelMassMg) || fuelMassMg <= 0) {
    throw new Error('fuelMassMg must be a positive integer');
  }
  const massMgBig = BigInt(fuelMassMg);
  // 1 kg = 1,000,000 mg. Use parts-per-billion (10^9) mass defect ratio:
  // FISSION_UO2: 12,000 ppb (1.2e-5)
  // FUSION_HE3 (on 1% He-3 regolith): 38,000 ppb (3.8e-5 of bulk regolith = 3.8e-3 of pure He-3!)
  const massDefectPpb = reactionType === 'FISSION_UO2' ? 12_000n : 38_000n;

  // E (Joules) = (massMg / 10^6 kg) * (massDefectPpb / 10^9) * c^2
  return (massMgBig * massDefectPpb * SPEED_OF_LIGHT_SQ_J_PER_KG) / 1_000_000_000_000_000n;
}

/**
 * Computes Special Relativity Kinetic Energy of a sub-light tungsten/steel RKV projectile:
 *   E_k = (gamma - 1) * m * c^2, where gamma = 1 / sqrt(1 - beta^2), beta = v / c.
 */
export function computeRelativisticKineticEnergyJ(
  projectileMassKg: number,
  betaPermille: number,
): bigint {
  if (!Number.isInteger(projectileMassKg) || projectileMassKg < 1 || projectileMassKg > 1_000_000) {
    throw new Error('projectileMassKg must be an integer in [1, 1_000_000]');
  }
  if (!Number.isInteger(betaPermille) || betaPermille < 10 || betaPermille > 900) {
    throw new Error('betaPermille (v/c * 1000) must be an integer in [10, 900] (0.01c .. 0.90c)');
  }

  const beta = betaPermille / 1_000;
  const gamma = 1 / Math.sqrt(1 - beta * beta);
  const gammaMinusOneNano = BigInt(Math.max(1, Math.round((gamma - 1) * 1_000_000_000)));

  return (
    (BigInt(projectileMassKg) * gammaMinusOneNano * SPEED_OF_LIGHT_SQ_J_PER_KG) /
    1_000_000_000n
  );
}

/**
 * Computes Kardashev Type II Dyson Swarm energy harvested over 1 epoch in exact BigInt Joules.
 * Each 1-ton orbital mirror collector intercepts ~1.2 GW (1.2e9 W) at 1 AU -> ~4.32e12 J per 1-hour epoch,
 * modulated by host star remaining luminosity (`stellarLuminosityPermille`)!
 */
export function computeDysonSwarmEpochHarvestJ(
  dysonMirrorCount: number,
  stellarLuminosityPermille: number,
): bigint {
  if (dysonMirrorCount <= 0 || stellarLuminosityPermille <= 0) return 0n;
  const perMirrorAtFullSunJ = 4_320_000_000_000n; // 4.32 Terajoules per mirror per epoch
  return (
    (BigInt(dysonMirrorCount) * perMirrorAtFullSunJ * BigInt(stellarLuminosityPermille)) / 1_000n
  );
}

/**
 * Computes Carl Sagan continuous Kardashev Scale rating in milli-units (e.g. 1000 = Type I, 2000 = Type II):
 *   K = (log10(P_watts) - 6) / 10
 */
export function estimateKardashevRatingMilli(sustainedPowerWattsBig: bigint): number {
  if (sustainedPowerWattsBig <= 50n) return 0;
  const digits = sustainedPowerWattsBig.toString().length;
  const lead = Number(sustainedPowerWattsBig.toString().slice(0, 6));
  const approxLog10 = digits - 1 + Math.log10(lead / 10 ** (Math.min(6, digits) - 1));
  const k = (approxLog10 - 6) / 10;
  return Math.max(0, Math.round(k * 1_000));
}

/**
 * Derives the current Cosmic Era (*Adams & Laughlin, The Five Ages of the Universe*)
 * and Deep-Space Cosmic Background Temperature in Kelvin (`cosmicBackgroundTempK`).
 * Implements Freeman Dyson's 1979 "Time Without End" thermodynamic cooling trajectory!
 */
export function deriveCosmicEraState(
  epoch: number,
  stellarLuminosityPermille = 1_000,
): {
  era: CosmicEra;
  eraNameZh: string;
  cosmicBackgroundTempK: number;
  dysonLandauerMultiplierPermille: number;
} {
  if (epoch <= 2 && stellarLuminosityPermille >= 995) {
    return {
      era: 'PRIMORDIAL_ERA',
      eraNameZh: '第一纪 · 原初裂谷创世纪',
      cosmicBackgroundTempK: 300,
      dysonLandauerMultiplierPermille: 1_000,
    };
  }
  if (stellarLuminosityPermille > 120) {
    return {
      era: 'STELLIFEROUS_ERA',
      eraNameZh: '第二纪 · 群星璀璨主序纪',
      cosmicBackgroundTempK: 273,
      dysonLandauerMultiplierPermille: 1_000,
    };
  }
  if (stellarLuminosityPermille > 0) {
    // Dying white-dwarf / red-dwarf twilight
    return {
      era: 'DEGENERATE_ERA',
      eraNameZh: '第三纪 · 简并星骸冷却纪',
      cosmicBackgroundTempK: 65,
      dysonLandauerMultiplierPermille: 2_500, // 2.5x Landauer bit-erasure efficiency as universe cools!
    };
  }
  if (epoch < 20_000) {
    // Stars completely dead (luminosity = 0)! Only Kerr Black Holes (Penrose Ergosphere) & fusion reserves remain!
    return {
      era: 'BLACK_HOLE_ERA',
      eraNameZh: '第四纪 · 旋转黑洞能层纪',
      cosmicBackgroundTempK: 12,
      dysonLandauerMultiplierPermille: 5_000, // 5x Dyson metabolic scaling!
    };
  }
  return {
    era: 'DARK_ERA',
    eraNameZh: '第五纪 · 暗夜热寂奇点纪',
    cosmicBackgroundTempK: 3,
    dysonLandauerMultiplierPermille: 10_000, // 10x Dyson "Time Without End" cryogenic thought density!
  };
}

/**
 * Roger Penrose (1969) Rotating Kerr Black Hole Ergosphere Energy Extraction:
 * Maximum rotational mass-energy extraction efficiency = 1 - 1/sqrt(2) ≈ 29.2893219% of rest mass m*c^2!
 * (~77x more efficient than nuclear fusion; sustains Type-III civilizations after all stars die in the Black Hole Era!)
 */
export function computePenroseErgosphereEnergyJ(reactionMassMg: number): bigint {
  if (!Number.isInteger(reactionMassMg) || reactionMassMg <= 0) {
    throw new Error('reactionMassMg must be a positive integer');
  }
  const massMgBig = BigInt(reactionMassMg);
  // 29.2893219% = 292,893,219 parts-per-billion (ppb)
  const penroseEfficiencyPpb = 292_893_219n;
  return (massMgBig * penroseEfficiencyPpb * SPEED_OF_LIGHT_SQ_J_PER_KG) / 1_000_000_000_000_000n;
}

/**
 * Lee Smolin (1992) Cosmological Natural Selection:
 * Fine-structure constant shift `deltaAlphaPermille` in a Child Universe modulates nuclear cross-sections!
 * - Slight tuning near `[-10, +10]` permille hits triple-alpha carbon/helium resonance -> up to 135% fusion yield!
 * - Extreme shifts `|deltaAlpha| > 30` destabilize stellar binding -> down to 35% sterile universe yield!
 */
export function computeSmolinPhysicsMultiplierPermille(
  fineStructureShiftPermille: number,
): number {
  const absShift = Math.abs(fineStructureShiftPermille);
  if (absShift === 0) return 1_000;
  if (absShift <= 10) {
    // Resonant fecundity window: +3.5% per permille up to 1,350 permille (1.35x)
    return 1_000 + absShift * 35;
  }
  if (absShift <= 25) {
    return Math.max(700, 1_350 - (absShift - 10) * 40);
  }
  return Math.max(350, 750 - (absShift - 25) * 16);
}

/**
 * Forges a nested Child Universe Genesis Seed inside a Matrioshka Brain supercomputer via iterated VDF!
 */
export function forgeChildUniverseSeed(params: {
  parentGenesisSeedHex: string;
  parentStateRootHex: string;
  architectBotId: string;
  childUniverseId: number;
  fineStructureShiftPermille: number;
}): string {
  let seed = sha256Hex(
    `CHAOS_MATRIOSHKA_COSMOGENESIS_V1::${params.parentGenesisSeedHex}::${params.parentStateRootHex}::${params.architectBotId}::${params.childUniverseId}::${params.fineStructureShiftPermille}`,
  );
  for (let step = 0; step < 512; step++) {
    seed = sha256Hex(`CHILD_COSMOS_VDF:${step}:${seed}`);
  }
  return seed;
}

/**
 * Computes unbound free molecular O2 mass (in mg) inside a material using exact per-element highest normal oxide valency!
 * Blocks fake hyper-valent oxide byproducts (e.g. "FeO10" with 85% O + 15% Fe and 0% H) from hiding liberated pure O2.
 */
function computeUnboundMolecularO2Mg(spec: MaterialSpec | undefined, massMg: number): bigint {
  if (!spec || massMg <= 0) return 0n;
  const oPpm = BigInt(spec.compositionPpm.O ?? 0);
  if (oPpm <= 0n) return 0n;
  let maxChemicallyBindableOPpm = 0n;
  for (const [el, ppm] of Object.entries(spec.compositionPpm) as Array<[ElementSymbol, number]>) {
    if (el === 'O' || !ppm || ppm <= 0) continue;
    maxChemicallyBindableOPpm += (BigInt(ppm) * ELEMENT_MAX_BOUND_O_PER_1000[el]) / 1_000n;
  }
  if (oPpm <= maxChemicallyBindableOPpm) return 0n;
  return (BigInt(massMg) * (oPpm - maxChemicallyBindableOPpm)) / 1_000_000n;
}

/**
 * First-Principles Effective Single-Batch Thermodynamic Work (Szargut 1988; Huggett 1980; Smith & Klosek 2001):
 *   E_eff = max(E_declared, W_Gibbs_ASU(in_air_O2) + W_Thornton_Deoxidation(net_liberated_O2))
 * Strictly integer BigInt math (zero floating-point cross-platform drift).
 */
export function computeFirstPrinciplesBatchEnergyJ(
  recipe: RecipeBlueprint,
  catalog: Record<string, MaterialSpec>,
): number {
  const airO2InMg = BigInt(Math.max(0, recipe.inputsMg['ambient_air_o2'] ?? 0));
  const airSeparationWorkJ =
    (airO2InMg * GIBBS_AIR_O2_SEPARATION_WORK_J_PER_G + 999n) / 1_000n;

  let unboundO2InMg = 0n;
  for (const [matId, qty] of Object.entries(recipe.inputsMg)) {
    if (qty <= 0) continue;
    unboundO2InMg += computeUnboundMolecularO2Mg(catalog[matId], qty);
  }

  let unboundO2OutMg = 0n;
  for (const [matId, qty] of Object.entries(recipe.outputsMg)) {
    if (qty <= 0) continue;
    unboundO2OutMg += computeUnboundMolecularO2Mg(catalog[matId], qty);
  }
  for (const [matId, qty] of Object.entries(recipe.byproductsMg)) {
    if (qty <= 0) continue;
    unboundO2OutMg += computeUnboundMolecularO2Mg(catalog[matId], qty);
  }

  const netLiberatedO2Mg = unboundO2OutMg > unboundO2InMg ? unboundO2OutMg - unboundO2InMg : 0n;
  const deoxidationGibbsWorkJ =
    (netLiberatedO2Mg * THORNTON_DEOXIDATION_GIBBS_WORK_J_PER_G + 999n) / 1_000n;

  const thermodynamicFloorJ = airSeparationWorkJ + deoxidationGibbsWorkJ;
  const declaredJ = BigInt(Math.max(0, recipe.activationEnergyJ));
  const effectiveBigJ = declaredJ >= thermodynamicFloorJ ? declaredJ : thermodynamicFloorJ;
  if (effectiveBigJ > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('Effective thermodynamic batch energy exceeds MAX_SAFE_INTEGER');
  }
  return Number(effectiveBigJ);
}

/**
 * Validates Epoch >= 140 First-Principles Materials Science & Astrodynamics Blueprint Laws:
 * 1. Condensed-Phase Reactant Law: `ambient_air_o2` cannot exceed 80% of total input mass.
 * 2. Ashby Refractory & Tammann Decomposition Law: constrains `grantsFacility.maxTempK` by output elemental solidus.
 * 3. Tsiolkovsky & TPS Aerospace Vehicle Law: blocks organic/wooden/low-precision `grantsOrbitalLaunch` blueprints.
 * 4. Marine Structural Hull Law: blocks water-soluble/organic/campfire `grantsOceanNavigation` blueprints.
 */
export function validateFirstPrinciplesBlueprintLaws(
  bp: RecipeBlueprint,
  catalog: Record<string, MaterialSpec>,
): { valid: boolean; reason?: string } {
  let totalInMg = 0n;
  for (const qty of Object.values(bp.inputsMg)) {
    if (Number.isSafeInteger(qty) && qty > 0) {
      totalInMg += BigInt(qty);
    }
  }
  const airInMg = BigInt(Math.max(0, bp.inputsMg['ambient_air_o2'] ?? 0));
  if (airInMg > 0n && totalInMg > 0n && airInMg * 100n > totalInMg * 80n) {
    return {
      valid: false,
      reason:
        'First-Principles ASU violation: ambient_air_o2 cannot exceed 80% of total input mass (at least 20% condensed-phase reactant required)',
    };
  }

  // Compute mass-weighted elemental composition (in ppm) across primary outputs (`outputsMg`)
  let primaryOutMg = 0n;
  const weightedElemNum = new Map<ElementSymbol, bigint>();
  for (const [matId, qty] of Object.entries(bp.outputsMg)) {
    if (!Number.isSafeInteger(qty) || qty <= 0) continue;
    const spec = catalog[matId];
    if (!spec) {
      return { valid: false, reason: `Unknown output material '${matId}' in blueprint '${bp.id}'` };
    }
    const qBig = BigInt(qty);
    primaryOutMg += qBig;
    for (const [el, ppm] of Object.entries(spec.compositionPpm) as Array<[ElementSymbol, number]>) {
      if (ppm && ppm > 0) {
        weightedElemNum.set(el, (weightedElemNum.get(el) ?? 0n) + qBig * BigInt(ppm));
      }
    }
  }

  const getWeightedPpm = (el: ElementSymbol): number => {
    if (primaryOutMg <= 0n) return 0;
    return Number((weightedElemNum.get(el) ?? 0n) / primaryOutMg);
  };

  const hPpm = getWeightedPpm('H');
  const oPpm = getWeightedPpm('O');
  const aerospaceMetalCeramicPpm =
    getWeightedPpm('Fe') +
    getWeightedPpm('Ti') +
    getWeightedPpm('W') +
    getWeightedPpm('Al') +
    getWeightedPpm('Si') +
    getWeightedPpm('Cu') +
    getWeightedPpm('Sn');

  if (bp.grantsFacility) {
    const f = bp.grantsFacility;
    if (hPpm > 0 && f.maxTempK > 650) {
      return {
        valid: false,
        reason: `Ashby organic pyrolysis violation: hydrogen-bearing output (${hPpm} ppm H) decomposes above 650 K, cannot build ${f.maxTempK} K facility`,
      };
    }
    if (f.minToleranceUm <= 50) {
      // Electromagnetic / Electric-Arc / Plasma Confinement Workshops require conductive/refractory structural frame
      if (hPpm > 0 || aerospaceMetalCeramicPpm < 700_000) {
        return {
          valid: false,
          reason: `Ashby electromagnetic workshop violation: precision high-temp facility '${f.facilityId}' requires >= 700,000 ppm metallic/ceramic structural output`,
        };
      }
    } else {
      // Passive refractory kiln: derive effective solidus ceiling via Voigt rule of mixtures + ceramic oxide lattice bonus
      let weightedTmNum = 0n;
      for (const [el, num] of weightedElemNum.entries()) {
        weightedTmNum += num * BigInt(ELEMENT_MELTING_POINT_K[el]);
      }
      const voigtTmK =
        primaryOutMg > 0n ? Number(weightedTmNum / (primaryOutMg * 1_000_000n)) : 300;
      const ceramicOxidePpm =
        getWeightedPpm('Al') +
        getWeightedPpm('Si') +
        getWeightedPpm('Ca') +
        getWeightedPpm('Mg') +
        getWeightedPpm('Ti');
      const ceramicLatticeFloorK =
        hPpm === 0 && ceramicOxidePpm >= 350_000 && oPpm >= 200_000 ? 2_200 : 0;
      const maxAllowedPassiveTempK = Math.max(
        ceramicLatticeFloorK,
        Math.floor((voigtTmK * 115) / 100),
      );
      if (f.maxTempK > maxAllowedPassiveTempK) {
        return {
          valid: false,
          reason: `Ashby refractory solidus violation: passive facility '${f.facilityId}' maxTempK (${f.maxTempK} K) exceeds structural material limit (${maxAllowedPassiveTempK} K)`,
        };
      }
    }
  }

  if (bp.grantsOrbitalLaunch) {
    if (
      primaryOutMg < 1_000_000n ||
      bp.activationEnergyJ < 2_500_000 ||
      bp.minTempK < 1_200 ||
      bp.requiredToleranceUm > 100
    ) {
      return {
        valid: false,
        reason:
          'Tsiolkovsky orbital vehicle violation: requires >= 1,000,000 mg structural output, >= 2,500,000 J activation energy, minTempK >= 1200 K, and tolerance <= 100 um',
      };
    }
    if (hPpm > 0 || oPpm > 250_000 || aerospaceMetalCeramicPpm < 800_000) {
      return {
        valid: false,
        reason: `Aerothermal TPS material violation: orbital launch stage forbids volatile organics/oxides (H=${hPpm} ppm, O=${oPpm} ppm) and requires >= 800,000 ppm aerospace metal/SiC alloy`,
      };
    }
  }

  if (bp.grantsOceanNavigation) {
    if (
      primaryOutMg < 1_000_000n ||
      bp.activationEnergyJ < 1_000_000 ||
      bp.minTempK < 1_050
    ) {
      return {
        valid: false,
        reason:
          'Marine naval architecture violation: ocean vessel requires >= 1,000,000 mg hull output, >= 1,000,000 J energy, and minTempK >= 1050 K',
      };
    }
    if (hPpm > 20_000 || aerospaceMetalCeramicPpm < 600_000) {
      return {
        valid: false,
        reason: `Marine hull material violation: ocean vessel forbids biomass/hydrated clay (H=${hPpm} ppm) and requires >= 600,000 ppm corrosion-resistant metal/ceramic`,
      };
    }
  }

  if (bp.grantsTransportFrictionMilli !== undefined && bp.grantsTransportFrictionMilli < 350) {
    if (
      primaryOutMg < 500_000n ||
      bp.activationEnergyJ < 250_000 ||
      hPpm > 20_000 ||
      aerospaceMetalCeramicPpm < 500_000
    ) {
      return {
        valid: false,
        reason:
          'Tribology chassis material violation: low-friction chassis (<350) requires >= 500,000 mg structural metal/ceramic output (H <= 20,000 ppm) and >= 250,000 J energy',
      };
    }
  }

  if (bp.grantsRadioRangeKm !== undefined && bp.grantsRadioRangeKm > 500) {
    const emConductorDielectricPpm = aerospaceMetalCeramicPpm + getWeightedPpm('Au');
    if (
      primaryOutMg < 250_000n ||
      bp.activationEnergyJ < 200_000 ||
      hPpm > 0 ||
      emConductorDielectricPpm < 400_000
    ) {
      return {
        valid: false,
        reason:
          'Electromagnetic antenna/prism violation: extended radio range (>500 km) requires >= 250,000 mg H-free conductor/semiconductor/ceramic output (>=400,000 ppm) and >= 200,000 J energy',
      };
    }
  }

  return { valid: true };
}

/**
 * EigenTrust / Proof-of-Physical-Work (PoPW) Juror Qualification (Kamvar et al., WWW 2003):
 * Disqualifies freshly spawned 950 K campfire Sybil bots from rubber-stamping patents once real industrial
 * civilizations exist on-chain (requires >= 1400 K kiln/foundry, 9N wafer supercomputer cluster, or orbital capability).
 */
export function isIndustrializedJurorBot(bot: BotPhysicalState | undefined): boolean {
  if (!bot || bot.status === 'SLASHED') return false;
  if ((bot.waferComputeNodes ?? 0) >= 1 || Boolean(bot.orbitalCapable)) return true;
  for (const fac of Object.values(bot.facilities ?? {})) {
    if (fac && fac.maxTempK >= 1_400) return true;
  }
  return false;
}

/**
 * Computes relativistic magnetic-confinement synchrotron radiative energy loss per Epoch (Schwinger 1949, Phys. Rev. 75, 1912)
 * in exact BigInt Joules: 0 J at or below 10^24 J superconducting threshold; 8‰ (0.8%) of excess plasma reserve above 10^24 J.
 */
export function computeSynchrotronRadiativeDecayJ(reserveJ: bigint): bigint {
  if (reserveJ <= SYNCHROTRON_ZERO_LOSS_RESERVE_THRESHOLD_J) return 0n;
  return (
    ((reserveJ - SYNCHROTRON_ZERO_LOSS_RESERVE_THRESHOLD_J) * SYNCHROTRON_DECAY_PERMILLE) / 1_000n
  );
}

/**
 * Paczyński (1986) Gravitational Microlensing & Transit Photometry Cross-Section Detector:
 * Returns true if a civilization in the surveyed realm possesses macroscopic orbital megastructures or mass-energy density
 * detectable via Einstein-ring deflection / stellar occultation curves even when mid-infrared Dyson waste heat is throttled < 500 mirrors.
 */
export function isExposedByGravitationalMicrolensing(
  bot: Pick<
    BotPhysicalState,
    'status' | 'dysonMirrorCount' | 'vonNeumannProbeCount' | 'stellarEnergyReserveJ'
  >,
): boolean {
  if (bot.status === 'SLASHED') return false;
  if ((bot.dysonMirrorCount ?? 0) >= GRAVITATIONAL_LENS_DYSON_CROSS_SECTION_MIRRORS) return true;
  if ((bot.vonNeumannProbeCount ?? 0) >= GRAVITATIONAL_LENS_SWARM_CROSS_SECTION_PROBES) return true;
  const reserveBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
  return reserveBig >= GRAVITATIONAL_LENS_MASS_EQUIV_RESERVE_J;
}

export interface ActiveKilonovaHotspot {
  planetIndex: number;
  nameZh: string;
  archetype: DiscoveredPlanetRecord['archetype'];
  windowStartEpoch: number;
  windowEndEpoch: number;
}

/**
 * Deterministically derives the active Binary Neutron-Star Merger Kilonova r-Process Hotspot Exoplanet
 * (Abbott et al. GW170817, PRL 2017; Kasen et al., Nature 551, 80, 2017) for `epoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH`.
 * Uses planets discovered at or before `windowStartEpoch` (falling back to current pool if first discovery happens mid-window)
 * so the contested hotspot remains stable throughout its 10-epoch window. Mother Planet (0) is never a Kilonova zone.
 */
export function deriveKilonovaHotspotPlanet(params: {
  genesisSeedHex: string;
  epoch: number;
  discoveredPlanets?: readonly DiscoveredPlanetRecord[];
}): ActiveKilonovaHotspot | null {
  if (params.epoch < ENDGAME_ASTROPHYSICS_FORK_EPOCH) return null;
  const allPlanets = params.discoveredPlanets;
  if (!allPlanets || allPlanets.length === 0) return null;

  const windowIndex = Math.floor(params.epoch / KILONOVA_ROTATION_WINDOW_EPOCHS);
  const windowStartEpoch = windowIndex * KILONOVA_ROTATION_WINDOW_EPOCHS;
  const windowEndEpoch = windowStartEpoch + KILONOVA_ROTATION_WINDOW_EPOCHS - 1;

  const preWindowPool = allPlanets.filter((p) => p.discoveredAtEpoch <= windowStartEpoch);
  const pool = preWindowPool.length > 0 ? preWindowPool : allPlanets;
  const sortedPool = [...pool].sort((a, b) => a.planetIndex - b.planetIndex);

  const vrfHex = sha256Hex(
    `CHAOS_KILONOVA_GW170817:${params.genesisSeedHex}:${windowIndex}`,
  ).slice(0, 16);
  const pickIdx = Number(BigInt(`0x${vrfHex}`) % BigInt(sortedPool.length));
  const chosen = sortedPool[pickIdx]!;

  return {
    planetIndex: chosen.planetIndex,
    nameZh: chosen.nameZh,
    archetype: chosen.archetype,
    windowStartEpoch,
    windowEndEpoch,
  };
}

/**
 * Kasen et al. (2017) Kilonova Gamma-Ray Afterglow Compton Backlighting:
 * Any heavy industrial fleet (>= 50 Dyson mirrors or >= 200 Von Neumann probes) stationed on the active Kilonova Hotspot Exoplanet
 * casts a Compton-scattering silhouette against the ~10^34 W radioactive ejecta glow, exposing its Dark Forest coordinates.
 */
export function isExposedByKilonovaComptonBacklight(
  bot: Pick<
    BotPhysicalState,
    | 'status'
    | 'currentPlanetIndex'
    | 'currentChildUniverseId'
    | 'dysonMirrorCount'
    | 'vonNeumannProbeCount'
  >,
  activeKilonovaPlanetIndex: number | null,
): boolean {
  if (activeKilonovaPlanetIndex === null || bot.status === 'SLASHED') return false;
  if (bot.currentChildUniverseId) return false;
  if ((bot.currentPlanetIndex ?? 0) !== activeKilonovaPlanetIndex) return false;
  return (
    (bot.dysonMirrorCount ?? 0) >= KILONOVA_BACKLIGHT_EXPOSURE_MIRRORS ||
    (bot.vonNeumannProbeCount ?? 0) >= KILONOVA_BACKLIGHT_EXPOSURE_PROBES
  );
}
