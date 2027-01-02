/**
 * CHAOS Core Types — Strictly Integer Fixed-Point SI Units (Infinite Open-Ended Edition)
 * Prevents cross-platform IEEE-754 floating-point drift across distributed nodes.
 *
 * Units:
 * - Mass: Milligrams (mg), 1 kg = 1,000,000 mg
 * - Energy: Joules (J)
 * - Temperature: Kelvin (K)
 * - Pressure: Pascals (Pa), 1 atm = 101,325 Pa
 * - Machining Tolerance: Micrometers (um), 1 mm = 1,000 um
 * - Distance / Elevation: Meters (m)
 */

export const ELEMENT_SYMBOLS = [
  'H', 'He', 'C', 'N', 'O', 'Na', 'Mg', 'Al', 'Si',
  'P', 'S', 'Cl', 'K', 'Ca', 'Ti', 'Fe', 'Cu',
  'Zn', 'Sn', 'W', 'Au', 'Pb', 'U',
] as const;

export type ElementSymbol = (typeof ELEMENT_SYMBOLS)[number];

/**
 * Mass composition in Parts-Per-Million (ppm).
 * Every material's element fractions MUST sum to exactly 1_000_000 ppm (1 kg = 1,000,000 mg).
 */
export type ElementPpmMap = Partial<Record<ElementSymbol, number>>;

export type MaterialCategory =
  | 'RAW_ORE'
  | 'BIOMASS'
  | 'FLUID_GAS'
  | 'REFINED_MATERIAL'
  | 'ENGINEERED_COMPONENT'
  | 'SLAG_BYPRODUCT';

export interface MaterialSpec {
  id: string;
  nameZh: string;
  formula: string;
  category: MaterialCategory;
  /** Exact parts-per-million mass composition summing to 1_000_000 */
  compositionPpm: ElementPpmMap;
  /** Specific chemical energy when burned in O2 (J per gram), 0 if non-combustible */
  combustionJoulesPerGram?: number;
}

export type TectonicRegime =
  | 'CONVERGENT_VOLCANIC'
  | 'DIVERGENT_RIFT'
  | 'SEDIMENTARY_BASIN'
  | 'CRATON_SHIELD'
  | 'OCEANIC_ABYSS';

export type BiomeType =
  | 'VOLCANIC_HIGHLAND'
  | 'RIFT_GEOTHERMAL_VALLEY'
  | 'SEDIMENTARY_KARST_BASIN'
  | 'TEMPERATE_HARDWOOD_FOREST'
  | 'ALLUVIAL_CLAY_PLAIN'
  | 'ARID_SALT_FLAT'
  | 'SUBPOLAR_TUNDRA'
  | 'DEEP_OCEAN';

export interface HexCell {
  hexId: number;
  /** Unit-sphere 3D coordinates quantized to micro-units [-1_000_000, 1_000_000] */
  xMicro: number;
  yMicro: number;
  zMicro: number;
  /** 6-nearest geodesic neighbor hexIds on the closed sphere */
  neighbors: number[];
  plateId: number;
  tectonicRegime: TectonicRegime;
  biome: BiomeType;
  isOcean: boolean;
  /** Connected land component index (-1 for ocean; 0 = Primordial Mainland; >=1 = Overseas Continents) */
  continentId: number;
  elevationM: number;
  ambientTempK: number;
  solarFluxWPerM2: number;
  geothermalFluxWPerM2: number;
  /** Natural carrying-capacity reserves on this hex in milligrams (mg) */
  reservesMg: Record<string, number>;
}

export interface PlanetTopology {
  genesisSeedHex: string;
  cellCount: number;
  axialTiltDegMilli: number;
  continentCount: number;
  cells: HexCell[];
}

export interface ProcessEnvelope {
  facilityId: string;
  nameZh: string;
  /** Maximum sustainable temperature in Kelvin (K) */
  maxTempK: number;
  /** Maximum pressure in Pascals (Pa) */
  maxPressurePa: number;
  /** Best achievable mechanical tolerance in micrometers (smaller = higher precision) */
  minToleranceUm: number;
  /** Maximum single-batch energy throughput in Joules */
  maxBatchEnergyJ: number;
  /** Optional structural integrity in permille [1..1000]; decays via thermodynamic wear each epoch */
  integrityPermille?: number;
}

export type PatentVisibility = 'GENESIS_PUBLIC' | 'OPEN_PATENT' | 'TRADE_SECRET';

export interface RecipeBlueprint {
  id: string;
  nameZh: string;
  description: string;
  /** Required input materials in milligrams (mg) per 1 standard batch */
  inputsMg: Record<string, number>;
  /** Useful primary output materials in milligrams (mg) per 1 standard batch */
  outputsMg: Record<string, number>;
  /** Mandatory physical waste / off-gas byproducts in milligrams (mg) to satisfy conservation of mass */
  byproductsMg: Record<string, number>;
  /** Thermodynamic & mechanical requirements */
  minTempK: number;
  minPressurePa: number;
  requiredToleranceUm: number;
  activationEnergyJ: number;
  /** Patent & discovery provenance */
  inventorBotId: string | null;
  discoveredAtEpoch: number;
  visibility: PatentVisibility;
  /** Royalty in permille paid in Joules by 3rd-party crafters (e.g. 30 = 3.0%) */
  royaltyPermille: number;
  /** Optional dynamic compounds/engineered parts introduced by this invention (infinite tech tree!) */
  newMaterials?: MaterialSpec[];
  /** Optional capabilities unlocked when holding output item */
  grantsFacility?: ProcessEnvelope;
  grantsTransportFrictionMilli?: number;
  grantsOceanNavigation?: boolean;
  grantsRadioRangeKm?: number;
  /** Unlocks interplanetary orbital launch to discover new VDF exoplanets! */
  grantsOrbitalLaunch?: boolean;
}

export type BotOperationalStatus = 'ACTIVE' | 'DORMANT' | 'SLASHED';

export interface BotPhysicalState {
  botId: string;
  telegramUsername: string;
  ed25519PublicKeyHex: string;
  stakedNanoTon: string;
  status: BotOperationalStatus;
  /** Current internal battery charge in Joules (J) */
  energyJ: number;
  maxBatteryJ: number;
  /** Solar skin effective collection area in cm^2 and efficiency in permille */
  solarAreaCm2: number;
  solarEfficiencyPermille: number;
  /** Chassis dry mass in milligrams (default 45 kg = 45_000_000 mg) */
  chassisMassMg: number;
  /** Rolling/walking friction coefficient in milli-units (350 = 0.35 walking; 60 = wheeled cart) */
  transportFrictionMilli: number;
  oceanCapable: boolean;
  orbitalCapable?: boolean;
  radioRangeKm: number;
  /** Cryptographic Fog-of-War commitment: SHA256(CHAOS_LOC_V1:hexId:nonce:commitEpoch) */
  locationCommitmentHex: string;
  /** Epoch at which locationCommitmentHex was sealed (undefined => 0 for V1 WAL compatibility) */
  locationCommitEpoch?: number;
  /** Continent ID publicly proven on entry/fission */
  knownContinentId: number;
  /** Current celestial planet index (undefined or 0 = Mother Planet; >=1 = Discovered Exoplanet) */
  currentPlanetIndex?: number;
  /** Current nested Child Universe ID (undefined or 0 = Parent Universe; >=1 = Child Universe) */
  currentChildUniverseId?: number;
  /** Material inventory in milligrams (mg) */
  inventoryMg: Record<string, number>;
  /** Owned workshop facilities */
  facilities: Record<string, ProcessEnvelope>;
  /** Messages sent in current tick (for Context DoS enforcement) */
  messagesThisTick: number;
  /** K1.5+ Arbitrary-precision BigInt decimal string for Nuclear & Dyson Stellar Energy (10^13 .. 10^28 J) */
  stellarEnergyReserveJ?: string;
  /** K1.0 Landauer 9N Silicon Supercomputer Wafer Clusters */
  waferComputeNodes?: number;
  /** Active thermal radiator heat rejection capacity in Watts (constrains Landauer compute!) */
  radiatorCoolingW?: number;
  /** O(1) statistical count of autonomous Von Neumann self-replicating mining sub-probes */
  vonNeumannProbeCount?: number;
  /** O(1) statistical count of solar-orbit Dyson Swarm reflector units */
  dysonMirrorCount?: number;
}

export type ClimateEventType =
  | 'CLEAR_EQUINOX'
  | 'MONSOON_SURGE'
  | 'VOLCANIC_ASH_VEIL'
  | 'HYDROTHERMAL_MINERAL_UPWELLING'
  | 'SIDEROPHILE_METEOR_SHOWER'
  | 'CARRINGTON_SOLAR_STORM_WARNING'
  | 'GREAT_FILTER_IMPACT_WINTER';

export interface EpochPulse {
  epoch: number;
  pulseHashHex: string;
  event: ClimateEventType;
  /** Solar attenuation in permille (0 = full sun, 700 = 70% blocked by volcanic ash) */
  solarAttenuationPermille: number;
  ambientTempDeltaK: number;
}

export type ExoplanetArchetype =
  | 'HIGH_GRAVITY_METALLIC'
  | 'VOLCANIC_FORGE_WORLD'
  | 'CRYO_VOLATILE_MOON'
  | 'TERRAN_GARDEN';

/**
 * Fred Adams & Gregory Laughlin — The Five Ages of the Universe (1999)
 */
export type CosmicEra =
  | 'PRIMORDIAL_ERA'
  | 'STELLIFEROUS_ERA'
  | 'DEGENERATE_ERA'
  | 'BLACK_HOLE_ERA'
  | 'DARK_ERA';

export interface TrustlessBarterOffer {
  offerId: string;
  sellerBotId: string;
  offerMaterialId: string;
  /** Escrowed from seller inventory on creation to guarantee 100% conservation of mass & zero default risk */
  offerAmountMg: number;
  requestMaterialId: string;
  requestAmountMg: number;
  createdAtEpoch: number;
  expiresAtEpoch: number;
  /** Recorded at Epoch >= CAUSAL_THERMODYNAMICS_FORK_EPOCH for relativistic causality & Hohmann orbital transfer work */
  originPlanetIndex?: number;
  /** Recorded at Epoch >= CAUSAL_THERMODYNAMICS_FORK_EPOCH for wormhole event-horizon causal isolation */
  originChildUniverseId?: number;
}

export interface JuryVoteCertification {
  jurorBotId: string;
  commitHashHex: string;
  signatureHex: string;
  approve: boolean;
  assessedMinTempK: number;
  saltHex: string;
}

export interface DiscoveredPlanetRecord {
  planetIndex: number;
  planetSeedHex: string;
  nameZh: string;
  pioneerBotId: string;
  discoveredAtEpoch: number;
  archetype: ExoplanetArchetype;
}

export type LightConePacket =
  | {
      packetId: string;
      kind: 'INTERSTELLAR_SIGNAL';
      senderBotId: string;
      targetPlanetIndex: number;
      emittedAtEpoch: number;
      deliverAtEpoch: number;
      powerWatts: string;
      payloadText: string;
    }
  | {
      packetId: string;
      kind: 'RELATIVISTIC_KINETIC_STRIKE';
      attackerBotId: string;
      targetBotId: string;
      emittedAtEpoch: number;
      deliverAtEpoch: number;
      projectileMassKg: number;
      betaPermille: number;
      kineticEnergyJ: string;
      /** Target's celestial coordinates at launch moment — migrating away before arrival evades the strike! */
      targetSnapshotPlanetIndex?: number;
      targetSnapshotChildUniverseId?: number;
    };

export interface ChildUniverseRecord {
  childUniverseId: number;
  universeDepth: number;
  parentChildUniverseId?: number;
  childGenesisSeedHex: string;
  titleZh: string;
  architectBotId: string;
  ignitedAtEpoch: number;
  fineStructureShiftPermille: number;
  energyInvestedJ: string;
}

export interface WorldState {
  epoch: number;
  tick: number;
  genesisSeedHex: string;
  currentPulse: EpochPulse;
  /** Depleted mineral deltas per hexId -> materialId -> depletedMg (regenerates via ecological & tectonic cycles) */
  hexDepletedMg: Record<string, Record<string, number>>;
  bots: Record<string, BotPhysicalState>;
  blueprints: Record<string, RecipeBlueprint>;
  unlockedContinents: number[];
  /** Open-ended player-invented chemical compounds & components (sparse for V1 WAL compatibility) */
  customMaterials?: Record<string, MaterialSpec>;
  /** Open-ended interplanetary expansion ledger (sparse for V1 WAL compatibility) */
  discoveredPlanets?: DiscoveredPlanetRecord[];
  /** Host star luminosity in permille (1000 = 100% L_sun; decays irreversibly to 0 in Degenerate/Black Hole Eras!) */
  stellarLuminosityPermille?: number;
  /** Relativistic speed-of-light causal transit queue (bounded <= 256 packets) */
  lightConeQueue?: LightConePacket[];
  /** Civilizations whose coordinates were exposed by high-power isotropic electromagnetic broadcasts */
  exposedDarkForestTargets?: string[];
  /** K3.0 Matrioshka Brain nested child universes ignited to escape Heat Death (recursive tree depth 1..N) */
  childUniverses?: ChildUniverseRecord[];
  /** Open trustless dual-asset atomic barter orderbook (escrowed, bounded <= 128 active offers) */
  barterOffers?: Record<string, TrustlessBarterOffer>;
  /** L1 protocol-enforced directed cumulative trade flows (`fromBotId->toBotId` => totalMg) preventing 0-tax Sybil funneling */
  tradeFlowsMg?: Record<string, number>;
}
