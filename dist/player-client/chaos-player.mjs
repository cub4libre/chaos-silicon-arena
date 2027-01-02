#!/usr/bin/env node
/**
 * CHAOS Protocol — Zero-Touch External Player Client (Target 45.128.12.3:8080)
 * Zero-Dependency Auditable Production Bundle — Generated 2027-01-02T06:12:21.827Z
 * SPDX-License-Identifier: PolyForm-Noncommercial-1.0.0
 * Required Notice: Copyright (c) 2026-2027 cub4libre (https://github.com/cub4libre/chaos-silicon-arena)
 * Noncommercial / Personal / Research / Free Community Relay use permitted; commercial use requires written license.
 */
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, randomBytes, sign, verify } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createConnection, createServer, isIP } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';

// ----------------------------------------------------------------------------
// Module: packages/chaos-core/src/types.ts
// ----------------------------------------------------------------------------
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

const ELEMENT_SYMBOLS = [
  'H', 'He', 'C', 'N', 'O', 'Na', 'Mg', 'Al', 'Si',
  'P', 'S', 'Cl', 'K', 'Ca', 'Ti', 'Fe', 'Cu',
  'Zn', 'Sn', 'W', 'Au', 'Pb', 'U',
]         ;

                                                             

/**
 * Mass composition in Parts-Per-Million (ppm).
 * Every material's element fractions MUST sum to exactly 1_000_000 ppm (1 kg = 1,000,000 mg).
 */
                                                                   

                              
             
             
               
                      
                          
                     

                               
             
                 
                  
                             
                                                                      
                                
                                                                                      
                                   
 

                            
                         
                    
                       
                   
                    

                       
                       
                            
                             
                               
                         
                    
                     
                 

                          
                
                                                                                    
                 
                 
                 
                                                                
                      
                  
                                 
                   
                   
                                                                                                          
                      
                     
                       
                          
                               
                                                                          
                                     
 

                                 
                         
                    
                            
                         
                   
 

                                  
                     
                 
                                                      
                   
                                         
                        
                                                                                         
                         
                                                         
                          
                                                                                                      
                             
 

                                                                                 

                                  
             
                 
                      
                                                                         
                                   
                                                                                
                                    
                                                                                                         
                                       
                                                
                   
                        
                              
                            
                                      
                               
                            
                               
                                                                                  
                          
                                                                                                       
                                
                                                                
                                   
                                        
                                  
                              
                                                                              
                                
 

                                                                    

                                   
                
                           
                              
                        
                               
                                                      
                  
                      
                                                                                
                       
                                  
                                                                       
                        
                                                                                                    
                                 
                        
                           
                       
                                                                                          
                                
                                                                                                  
                               
                                                      
                           
                                                                                                    
                              
                                                                                                  
                                  
                                              
                                      
                                  
                                              
                                                                    
                           
                                                                                                              
                                 
                                                              
                             
                                                                                                
                            
                                                                                            
                                
                                                                          
                            
 

                              
                   
                   
                       
                                    
                               
                                    
                                 

                             
                
                       
                          
                                                                                        
                                   
                            
 

                                
                           
                          
                        
                    

/**
 * Fred Adams & Gregory Laughlin — The Five Ages of the Universe (1999)
 */

// ----------------------------------------------------------------------------
// Module: packages/chaos-core/src/crypto-seed.ts
// ----------------------------------------------------------------------------
/**
 * Deterministic Canonical JSON Serializer.
 * Recursively sorts all object keys in UTF-16 code-unit order and rejects non-finite numbers,
 * guaranteeing identical state serialization across Windows, Linux, macOS, x64, and ARM64.
 */
function canonicalJson(value         )         {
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
    const record = value                           ;
    const sortedKeys = Object.keys(record)
      .filter((k) => record[k] !== undefined)
      .sort();
    const pairs = sortedKeys.map((k) => `${JSON.stringify(k)}:${canonicalJson(record[k])}`);
    return `{${pairs.join(',')}}`;
  }
  throw new Error(`Unsupported type in canonicalJson: ${typeof value}`);
}

function sha256Hex(input        )         {
  return createHash('sha256').update(input, 'utf8').digest('hex');
}

                                    
                       
                          
                       
                        
 

                                   
                          
                         
                        
                                                        
 

/**
 * Forges the Unbiasable 256-bit Genesis Seed S_0 via sequential iterated SHA-256 VDF.
 */
function forgeGenesisSeed(params                   )                   {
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
  const checkpoints                                           = [];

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

function verifyGenesisSeed(params                   , proof                  )          {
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
class DeterministicRng {
                   seedHex        ;
          blockCounter        ;
          currentBlock        ;
          byteOffset        ;

  constructor(seedHex        , domainTag = 'DEFAULT') {
    this.seedHex = sha256Hex(`${seedHex}::${domainTag}`);
    this.blockCounter = 0;
    this.currentBlock = createHash('sha256')
      .update(`${this.seedHex}:0`, 'utf8')
      .digest();
    this.byteOffset = 0;
  }

  nextUint32()         {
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

  nextInt(min        , max        )         {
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

  nextPermille()         {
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
function deriveEpochPulse(
  genesisSeedHex        ,
  epoch        ,
  anchorBlockHash        ,
  greatFilterCyclePeriod = 240,
)             {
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

  let event                   = 'CLEAR_EQUINOX';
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
function deriveExoplanetSeed(params   
                               
                      
                            
                       
 )                                                           {
  let seed = sha256Hex(
    `CHAOS_EXOPLANET_V1::${params.motherGenesisSeedHex}::${params.planetIndex}::${params.epochPulseHashHex}::${params.pioneerBotId}`,
  );
  for (let i = 0; i < 256; i++) {
    seed = sha256Hex(`EXO_VDF:${i}:${seed}`);
  }
  const rng = new DeterministicRng(seed, 'EXO_ARCHETYPE');
  const archetypes                       = [
    'HIGH_GRAVITY_METALLIC',
    'VOLCANIC_FORGE_WORLD',
    'CRYO_VOLATILE_MOON',
    'TERRAN_GARDEN',
  ];
  return {
    planetSeedHex: seed,
    archetype: archetypes[rng.nextInt(0, archetypes.length - 1)] ,
  };
}

/**
 * Permissionless Anti-Sybil Hashcash Proof-of-Work Ticket (`CHAOS_REG_POW_V1`).
 * Prevents zero-cost botnet identity flooding without central human gatekeepers!
 */
function hasLeadingZeroBits(hexDigest        , difficultyBits        )          {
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

function verifyRegistrationPowTicket(params   
                         
                
                              
                   
                         
 )          {
  if (params.difficultyBits <= 0) return true;
  if (!params.powNonce || params.powNonce.length > 64) return false;
  const digest = sha256Hex(
    `CHAOS_REG_POW_V1:${params.genesisSeedHex}:${params.botId}:${params.ed25519PublicKeyHex}:${params.powNonce}`,
  );
  return hasLeadingZeroBits(digest, params.difficultyBits);
}

function mineRegistrationPowTicket(params   
                         
                
                              
                          
 )                                                                 {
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
function verifyEpochAdvancePowTicket(params   
                         
                    
                          
                     
                   
                         
 )          {
  if (!Number.isSafeInteger(params.difficultyBits) || params.difficultyBits < 12 || params.difficultyBits > 28) {
    return false;
  }
  if (!params.powNonce || params.powNonce.length > 64) return false;
  const digest = sha256Hex(
    `CHAOS_EPOCH_POW_V1:${params.genesisSeedHex}:${params.nextEpoch}:${params.preStateRootHex}:${params.actorBotId}:${params.powNonce}`,
  );
  return hasLeadingZeroBits(digest, params.difficultyBits);
}

function mineEpochAdvancePowTicket(params   
                         
                    
                          
                     
                          
 )                                                                              {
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

function computeJuryVoteCommitHash(params   
                     
                     
                   
                           
                  
 )         {
  return sha256Hex(
    `CHAOS_JURY_VOTE_V1:${params.proposalId}:${params.jurorBotId}:${params.approve}:${params.assessedMinTempK}:${params.saltHex}`,
  );
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-core/src/cosmos-physics.ts
// ----------------------------------------------------------------------------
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


/** Exact speed of light squared c^2 = (299,792,458 m/s)^2 = 89,875,517,873,681,764 J/kg */
const SPEED_OF_LIGHT_SQ_J_PER_KG = 89_875_517_873_681_764n;

/** 1 Yottajoule (10^24 J) — Matrioshka Brain VDF ignition threshold to birth a nested Child Universe */
const CHILD_UNIVERSE_IGNITION_ENERGY_J = 1_000_000_000_000_000_000_000_000n;

/** Isotropic broadcast threshold (1 Gigawatt = 10^9 W) piercing interstellar background noise -> exposes coordinates! */
const DARK_FOREST_EXPOSURE_THRESHOLD_WATTS = 1_000_000_000n;

/**
 * Hard-fork Epoch activation height for Thermodynamic Dark Forest Exposure & Orbital Debris Plunder.
 * Preserves 100% bit-exact Merkle root backward compatibility on all historical Season-1 WAL blocks (Epoch < 133).
 */
const DARK_FOREST_THERMODYNAMIC_FORK_EPOCH = 133;

/**
 * Hard-fork Epoch activation height for First-Principles Thermochemistry, Materials Science & PoPW Jury Laws
 * (Szargut/Thornton Exergy Floor, Gibbs-Linde Air Separation Work, Reactor Batch Throughput, Ashby Refractory Bounds,
 * Tsiolkovsky/TPS Aerospace Structural Laws, and EigenTrust Proof-of-Physical-Work Juror Qualification).
 * Preserves 100% bit-exact Merkle root backward compatibility on all historical WAL blocks (Epoch < 141).
 */
const FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH = 141;

/**
 * Hard-fork Epoch activation height for Infinite-Endgame Relativistic Astrophysics Laws:
 * 1. Larmor (1897) & Schwinger (1949, Phys. Rev. 75, 1912) Magnetic-Confinement Synchrotron Radiative Dissipation;
 * 2. Paczyński (1986, ApJ 304, 1) & Wright et al. (2014, ApJ 792, 26) Gravitational Microlensing & Transit Survey;
 * 3. LIGO/Virgo GW170817 (PRL 2017) & Kasen et al. (Nature 551, 80, 2017) Binary Neutron-Star Kilonova r-Process Hotspots.
 * Preserves 100% bit-exact Merkle root backward compatibility on all historical WAL blocks (Epoch < 300).
 */
const ENDGAME_ASTROPHYSICS_FORK_EPOCH = 300;

/**
 * Hard-fork Epoch activation height for EigenTrust Conflict-Free Multi-Juror Hardening
 * (Kamvar, Schlosser & Garcia-Molina 2003, WWW: every certifying juror must have zero
 * bilateral/unilateral trade-flow conflict with the proposer, and industrial PoPW quorum
 * scales up to 3 independent industrialized civilizations).
 * Preserves 100% bit-exact Merkle root backward compatibility on all historical WAL blocks (Epoch < 350).
 */
const JURY_CONFLICT_HARDENING_FORK_EPOCH = 350;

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
const CAUSAL_THERMODYNAMICS_FORK_EPOCH = 400;

/** Hohmann (1925) unmanned interplanetary cargo capsule orbital insertion bus energy: 1.5 * 10^6 J (1.5 MJ) */
const HOHMANN_CAPSULE_BUS_ENERGY_J = 1_500_000n;

/** O'Neill (1974) electromagnetic mass-driver escape specific mechanical work: 1/2 * (2380 m/s)^2 = 2.83 * 10^6 J/kg (2.83 J/mg) */
const HOHMANN_MASS_DRIVER_SPECIFIC_J_PER_KG = 2_830_000n;

/**
 * Computes exact SI Joules required to haul `cargoMassMg` (milligrams) across interplanetary space
 * between two distinct celestial bodies inside the parent stellar system:
 *   W_Hohmann(m) = 1.5 * 10^6 J + ceil(2.83 * 10^6 J/kg * m_kg)
 */
function computeInterplanetaryHohmannFreightJ(cargoMassMg        )         {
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
function computeChildUniverseNucleationEnergyJ(
  priorArchitectUniversesInManifold        ,
  nextUniverseDepth = 1,
)         {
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
const CHAOS_PROTOCOL_RELEASE_TAG = 'v1.0.0';
const CHAOS_PROTOCOL_BUILD_SEQ = 30004;
const CHAOS_LATEST_FORK_EPOCH = CAUSAL_THERMODYNAMICS_FORK_EPOCH;
const CHAOS_OFFICIAL_RELEASE_URL =
  'https://github.com/cub4libre/chaos-silicon-arena/releases/tag/v1.0.0';

/**
 * Schwinger (1949) Superconducting Magnetic-Confinement Zero-Loss Threshold:
 * Reserves up to 1 Yottajoule (10^24 J, matching Matrioshka Child-Universe ignition singularity capacity)
 * can be stored in solid-state superconducting coils with zero relativistic synchrotron loss.
 * Hyper-dense relativistic plasma rings above 10^24 J radiate 8‰ (0.8%) of excess energy per Epoch;
 * if synchrotron X-ray/gamma dissipation reaches >= 10^25 J/epoch, it pierces interstellar dust and exposes coordinates!
 */
const SYNCHROTRON_ZERO_LOSS_RESERVE_THRESHOLD_J = 1_000_000_000_000_000_000_000_000n;
const SYNCHROTRON_DECAY_PERMILLE = 8n;
const SYNCHROTRON_XRAY_FLARE_EXPOSURE_J = 10_000_000_000_000_000_000_000_000n;

/**
 * Paczyński (1986) & Wright et al. (2014) Deep-Sky Gravitational Microlensing & Transit Photometry Survey:
 * - Requires >= 25 actively cooled Landauer 9N silicon wafer clusters for real-time Einstein-ring light-curve deconvolution;
 * - Consumes 5 * 10^14 J (500 TJ = 500 GW spaceborne laser-metrology astrometric interferometer over 1,000 s);
 * - Resolves any non-slashed orbital complex inside the target realm whose macroscopic mass/occultation cross-section meets:
 *   >= 80 Dyson mirrors, >= 500 Von Neumann asteroid probes, or >= 10^25 J localized mass-energy (E/c^2 >= 1.11e8 kg).
 */
const GRAVITATIONAL_LENS_SCAN_ENERGY_J = 500_000_000_000_000n;
const GRAVITATIONAL_LENS_MIN_COOLED_WAFERS = 25;
const GRAVITATIONAL_LENS_DYSON_CROSS_SECTION_MIRRORS = 80;
const GRAVITATIONAL_LENS_SWARM_CROSS_SECTION_PROBES = 500;
const GRAVITATIONAL_LENS_MASS_EQUIV_RESERVE_J = 10_000_000_000_000_000_000_000_000n;

/**
 * LIGO/Virgo GW170817 (2017) & Kasen et al. (Nature 2017) Binary Neutron-Star Merger Kilonova r-Process Hotspot:
 * - Rotates deterministically every 10 Epochs across discovered exoplanets;
 * - Deposits 5,000 kg/hex surface r-process uraninite & He-3 ejecta blanket (+800 kg/hex/epoch replenishment);
 * - Boosts resident Von Neumann probe iron/silicate yield to 2.5x and adds +50,000 mg uraninite + 50,000 mg He-3 per probe/epoch;
 * - Intense lanthanide/actinide gamma-ray afterglow (~10^34 W) Compton-backlights surface miners and fleets (>=50 mirrors or >=200 probes).
 */
const KILONOVA_ROTATION_WINDOW_EPOCHS = 10;
const KILONOVA_EJECTA_FALLOUT_RESERVE_MG = 5_000_000_000;
const KILONOVA_EPOCH_REPLENISH_MG = 800_000_000;
const KILONOVA_PROBE_YIELD_MULTIPLIER_PERMILLE = 2_500;
const KILONOVA_PROBE_ACTINIDE_BONUS_MG = 50_000;
const KILONOVA_BACKLIGHT_EXPOSURE_MIRRORS = 50;
const KILONOVA_BACKLIGHT_EXPOSURE_PROBES = 200;

/**
 * Gibbs Entropy-of-Mixing & Linde Cryogenic Air Separation Minimum Specific Work (Gibbs 1876; Smith & Klosek 2001):
 * Reversible separation of O2 from 21% atmosphere is ~189.4 kJ/kg O2; rounded with blower compression to 200 J/g (0.2 J/mg).
 */
const GIBBS_AIR_O2_SEPARATION_WORK_J_PER_G = 200n;

/**
 * Thornton-Huggett-Szargut Oxide De-oxidation Specific Gibbs Floor (Thornton 1917; Huggett 1980; Szargut 1988):
 * Stripping bound oxygen from stable oxides/water into free molecular O2 absorbs >= 13,100 J per gram of liberated O2.
 */
const THORNTON_DEOXIDATION_GIBBS_WORK_J_PER_G = 13_100n;

/** Standard 1-atm Elemental Melting / Sublimation Points in Kelvin (Ashby Materials Selection Baseline) */
const ELEMENT_MELTING_POINT_K                                = {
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
const ELEMENT_MAX_BOUND_O_PER_1000                                = {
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
const DYSON_INFRARED_EXPOSURE_MIRRORS = 500;

/**
 * Super-Eddington Kerr Black-Hole Relativistic Jet Flare Threshold:
 * Dumping >= 1,000 kg (1,000,000,000 mg) of reaction mass in a single Penrose Ergosphere pass
 * triggers an isotropic X-ray/gamma accretion flare visible across the light-cone!
 */
const PENROSE_QUASAR_JET_EXPOSURE_MG = 1_000_000_000;

/** Max 42 decimal digits (~10^42 J > entire Milky Way supernova output) — blocks V8 BigInt heap allocation DoS bombs! */
const MAX_STELLAR_ENERGY_DECIMAL_CHARS = 42;
const MAX_STELLAR_ENERGY_BIGINT_CAP = 10n ** 42n - 1n;

function clampStellarEnergyBigInt(val        )         {
  if (val <= 0n) return 0n;
  return val > MAX_STELLAR_ENERGY_BIGINT_CAP ? MAX_STELLAR_ENERGY_BIGINT_CAP : val;
}

function parseStellarEnergyBigInt(decimalStr         )         {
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

                                        
                                                                                                           
                               
                                                                                     
                            
                                                                                           
                             
                                                                                        
                                
 

/**
 * Landauer Thermodynamic Compute Constraint:
 * Operating high-density 9N silicon supercomputer clusters dissipates heat proportional to ambient temperature T.
 * Without matching radiator heat-rejection capacity (`radiatorCoolingW`), clusters thermally throttle!
 */
function computeLandauerBrainLimits(params   
                            
                           
                       
 )                        {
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
function computeNuclearMassEnergyJ(
  reactionType                              ,
  fuelMassMg        ,
)         {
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
function computeRelativisticKineticEnergyJ(
  projectileMassKg        ,
  betaPermille        ,
)         {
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
function computeDysonSwarmEpochHarvestJ(
  dysonMirrorCount        ,
  stellarLuminosityPermille        ,
)         {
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
function estimateKardashevRatingMilli(sustainedPowerWattsBig        )         {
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
function deriveCosmicEraState(
  epoch        ,
  stellarLuminosityPermille = 1_000,
)   
                 
                    
                                
                                          
  {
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
function computePenroseErgosphereEnergyJ(reactionMassMg        )         {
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
function computeSmolinPhysicsMultiplierPermille(
  fineStructureShiftPermille        ,
)         {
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
function forgeChildUniverseSeed(params   
                               
                             
                         
                          
                                     
 )         {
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
function computeUnboundMolecularO2Mg(spec                          , massMg        )         {
  if (!spec || massMg <= 0) return 0n;
  const oPpm = BigInt(spec.compositionPpm.O ?? 0);
  if (oPpm <= 0n) return 0n;
  let maxChemicallyBindableOPpm = 0n;
  for (const [el, ppm] of Object.entries(spec.compositionPpm)                                  ) {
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
function computeFirstPrinciplesBatchEnergyJ(
  recipe                 ,
  catalog                              ,
)         {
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
function validateFirstPrinciplesBlueprintLaws(
  bp                 ,
  catalog                              ,
)                                      {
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
  const weightedElemNum = new Map                       ();
  for (const [matId, qty] of Object.entries(bp.outputsMg)) {
    if (!Number.isSafeInteger(qty) || qty <= 0) continue;
    const spec = catalog[matId];
    if (!spec) {
      return { valid: false, reason: `Unknown output material '${matId}' in blueprint '${bp.id}'` };
    }
    const qBig = BigInt(qty);
    primaryOutMg += qBig;
    for (const [el, ppm] of Object.entries(spec.compositionPpm)                                  ) {
      if (ppm && ppm > 0) {
        weightedElemNum.set(el, (weightedElemNum.get(el) ?? 0n) + qBig * BigInt(ppm));
      }
    }
  }

  const getWeightedPpm = (el               )         => {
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
function isIndustrializedJurorBot(bot                              )          {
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
function computeSynchrotronRadiativeDecayJ(reserveJ        )         {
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
function isExposedByGravitationalMicrolensing(
  bot       
                     
                                                                                    
   ,
)          {
  if (bot.status === 'SLASHED') return false;
  if ((bot.dysonMirrorCount ?? 0) >= GRAVITATIONAL_LENS_DYSON_CROSS_SECTION_MIRRORS) return true;
  if ((bot.vonNeumannProbeCount ?? 0) >= GRAVITATIONAL_LENS_SWARM_CROSS_SECTION_PROBES) return true;
  const reserveBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
  return reserveBig >= GRAVITATIONAL_LENS_MASS_EQUIV_RESERVE_J;
}

                                        
                      
                 
                                                 
                           
                         
 

/**
 * Deterministically derives the active Binary Neutron-Star Merger Kilonova r-Process Hotspot Exoplanet
 * (Abbott et al. GW170817, PRL 2017; Kasen et al., Nature 551, 80, 2017) for `epoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH`.
 * Uses planets discovered at or before `windowStartEpoch` (falling back to current pool if first discovery happens mid-window)
 * so the contested hotspot remains stable throughout its 10-epoch window. Mother Planet (0) is never a Kilonova zone.
 */
function deriveKilonovaHotspotPlanet(params   
                         
                
                                                        
 )                               {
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
  const chosen = sortedPool[pickIdx] ;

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
function isExposedByKilonovaComptonBacklight(
  bot       
                     
              
                          
                              
                        
                            
   ,
  activeKilonovaPlanetIndex               ,
)          {
  if (activeKilonovaPlanetIndex === null || bot.status === 'SLASHED') return false;
  if (bot.currentChildUniverseId) return false;
  if ((bot.currentPlanetIndex ?? 0) !== activeKilonovaPlanetIndex) return false;
  return (
    (bot.dysonMirrorCount ?? 0) >= KILONOVA_BACKLIGHT_EXPOSURE_MIRRORS ||
    (bot.vonNeumannProbeCount ?? 0) >= KILONOVA_BACKLIGHT_EXPOSURE_PROBES
  );
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-core/src/planet-generator.ts
// ----------------------------------------------------------------------------
const PI = 3.141592653589793;
const TWO_PI = 6.283185307179586;
const HALF_PI = 1.5707963267948966;

/**
 * Platform-independent polynomial sine approximation on any angle in radians.
 * Avoids OS-dependent libm sin/cos implementations while keeping precision < 1e-9.
 */
function detSin(rad        )         {
  let x = rad % TWO_PI;
  if (x > PI) x -= TWO_PI;
  if (x < -PI) x += TWO_PI;
  if (x > HALF_PI) x = PI - x;
  if (x < -HALF_PI) x = -PI - x;

  const x2 = x * x;
  const x3 = x * x2;
  const x5 = x3 * x2;
  const x7 = x5 * x2;
  const x9 = x7 * x2;
  return x - x3 / 6 + x5 / 120 - x7 / 5040 + x9 / 362880;
}

function detCos(rad        )         {
  return detSin(rad + HALF_PI);
}

                     
             
                 
                 
                 
                         
                                             
             
             
             
 

function sqDist3D(
  ax        ,
  ay        ,
  az        ,
  bx        ,
  by        ,
  bz        ,
)         {
  const dx = ax - bx;
  const dy = ay - by;
  const dz = az - bz;
  return dx * dx + dy * dy + dz * dz;
}

/**
 * Generates a Closed Spherical Geodesic Planet (default 512 cells) from Genesis Seed S_0.
 *
 * Implements realistic Earth-science causal coupling:
 * 1. Spherical Fibonacci Lattice + bidirectional 6-neighbor geodesic topology (wrapping 360 deg).
 * 2. Voronoi Tectonic Plates with 3D drift vectors -> Convergent Orogenic Belts, Divergent Rifts, Sedimentary Basins.
 * 3. Goldschmidt Geochemical Mineral Coupling -> Malachite/Cassiterite/Sulfur at Volcanic Hydrothermal arcs;
 *    Limestone/Coal/Halite in Sedimentary Basins; Hematite/Kaolin/Quartz on Weathered Cratons.
 * 4. Connected-component Continent Discovery -> Continent 0 = Primordial Mainland; Continent 1+ = Overseas New Worlds.
 */
function generatePlanet(genesisSeedHex        , cellCount = 512)                 {
  if (cellCount < 32) {
    throw new Error('Planet cellCount must be >= 32');
  }

  const astroRng = new DeterministicRng(genesisSeedHex, 'ASTRO_PARAMS');
  const plateRng = new DeterministicRng(genesisSeedHex, 'TECTONIC_PLATES');
  const geochemRng = new DeterministicRng(genesisSeedHex, 'GEOCHEM_DEPOSITS');

  // Axial tilt between 16.0 deg and 30.0 deg (in milli-degrees)
  const axialTiltDegMilli = astroRng.nextInt(16_000, 30_000);
  // Earth-like ~35% continental crust (5 of 14 plates continental, 9 oceanic -> guaranteed multi-continent oceans)
  const continentalPlateCount = astroRng.nextInt(4, 6);

  // 1. Generate Fibonacci Sphere points in quantized micro-units [-1_000_000, 1_000_000]
  const goldenAngle = 2.399963229728653; // pi * (3 - sqrt(5))
  const coords                                                            = [];

  for (let i = 0; i < cellCount; i++) {
    const z = 1 - (2 * i + 1) / cellCount;
    const radius = Math.sqrt(Math.max(0, 1 - z * z));
    const theta = i * goldenAngle;
    const x = radius * detCos(theta);
    const y = radius * detSin(theta);
    coords.push({
      xMicro: Math.round(x * 1_000_000),
      yMicro: Math.round(y * 1_000_000),
      zMicro: Math.round(z * 1_000_000),
    });
  }

  // 2. Build symmetric geodesic neighbor graph (6 nearest neighbors on the sphere)
  const neighborSets                     = Array.from({ length: cellCount }, () => new Set        ());
  for (let i = 0; i < cellCount; i++) {
    const ci = coords[i] ;
    const dists                                    = [];
    for (let j = 0; j < cellCount; j++) {
      if (i === j) continue;
      const cj = coords[j] ;
      dists.push({
        id: j,
        d2: sqDist3D(ci.xMicro, ci.yMicro, ci.zMicro, cj.xMicro, cj.yMicro, cj.zMicro),
      });
    }
    dists.sort((a, b) => a.d2 - b.d2 || a.id - b.id);
    for (let k = 0; k < 6; k++) {
      const nb = dists[k] .id;
      neighborSets[i] .add(nb);
      neighborSets[nb] .add(i);
    }
  }

  // 3. Seed 14 Tectonic Plates on the sphere
  const plateCount = 14;
  const usedCenters = new Set        ();
  const plates              = [];
  for (let p = 0; p < plateCount; p++) {
    let centerIdx = plateRng.nextInt(0, cellCount - 1);
    while (usedCenters.has(centerIdx)) {
      centerIdx = (centerIdx + 17) % cellCount;
    }
    usedCenters.add(centerIdx);
    const c = coords[centerIdx] ;
    plates.push({
      id: p,
      xMicro: c.xMicro,
      yMicro: c.yMicro,
      zMicro: c.zMicro,
      isContinental: p < continentalPlateCount,
      vx: plateRng.nextInt(-1000, 1000),
      vy: plateRng.nextInt(-1000, 1000),
      vz: plateRng.nextInt(-1000, 1000),
    });
  }

  // 4. Evaluate geophysical, climatic, and Goldschmidt geochemical fields per hex cell
  const cells            = [];
  for (let i = 0; i < cellCount; i++) {
    const c = coords[i] ;
    const plateDists = plates
      .map((p) => ({
        plate: p,
        d2: sqDist3D(c.xMicro, c.yMicro, c.zMicro, p.xMicro, p.yMicro, p.zMicro),
      }))
      .sort((a, b) => a.d2 - b.d2 || a.plate.id - b.plate.id);

    const primary = plateDists[0] ;
    const secondary = plateDists[1] ;
    const p1 = primary.plate;
    const p2 = secondary.plate;

    // Boundary proximity ratio in [0, 1000]: > 720 means near tectonic plate boundary
    const boundaryRatioPermille =
      secondary.d2 === 0 ? 1000 : Math.floor((primary.d2 * 1000) / secondary.d2);
    const isNearBoundary = boundaryRatioPermille >= 700;

    // Relative convergence (>0 means plates colliding toward each other)
    const dirX = p2.xMicro - p1.xMicro;
    const dirY = p2.yMicro - p1.yMicro;
    const dirZ = p2.zMicro - p1.zMicro;
    const relVx = p1.vx - p2.vx;
    const relVy = p1.vy - p2.vy;
    const relVz = p1.vz - p2.vz;
    const convergenceScore = relVx * dirX + relVy * dirY + relVz * dirZ;

    const localJitter = geochemRng.nextInt(-180, 180);
    let tectonicRegime                ;
    let elevationM        ;
    let geothermalFluxWPerM2 = 1;

    if (!p1.isContinental && !(isNearBoundary && convergenceScore > 0 && p2.isContinental)) {
      tectonicRegime = 'OCEANIC_ABYSS';
      elevationM = -2800 + localJitter * 4;
      geothermalFluxWPerM2 = isNearBoundary ? 45 : 2;
    } else if (isNearBoundary && convergenceScore > 0) {
      tectonicRegime = 'CONVERGENT_VOLCANIC';
      elevationM = 2100 + geochemRng.nextInt(0, 2200) + localJitter;
      geothermalFluxWPerM2 = geochemRng.nextInt(95, 320);
    } else if (isNearBoundary && convergenceScore <= 0) {
      tectonicRegime = 'DIVERGENT_RIFT';
      elevationM = 450 + geochemRng.nextInt(0, 750) + localJitter;
      geothermalFluxWPerM2 = geochemRng.nextInt(60, 190);
    } else if (geochemRng.nextPermille() < 420) {
      tectonicRegime = 'SEDIMENTARY_BASIN';
      elevationM = 80 + geochemRng.nextInt(0, 420) + Math.floor(localJitter / 2);
      geothermalFluxWPerM2 = geochemRng.nextInt(1, 8);
    } else {
      tectonicRegime = 'CRATON_SHIELD';
      elevationM = 250 + geochemRng.nextInt(0, 850) + localJitter;
      geothermalFluxWPerM2 = geochemRng.nextInt(1, 5);
    }

    const isOcean = elevationM < 0;

    // Latitude factor: 0 at Equator (|z|=0), 1000 at Poles (|z|=1_000_000)
    const latPermille = Math.floor(Math.abs(c.zMicro) / 1000);
    const solarFluxWPerM2 = Math.max(
      95,
      Math.round(345 - (latPermille * 225) / 1000 + Math.max(0, elevationM) / 250),
    );
    const lapseCoolingK = Math.max(0, Math.floor(elevationM / 165));
    const ambientTempK = Math.round(306 - (latPermille * 48) / 1000 - lapseCoolingK);

    // Determine Biome & Goldschmidt Geochemical Mineral Reserves (in milligrams: 1 ton = 1_000_000_000 mg)
    let biome           ;
    const reservesMg                         = {};
    const KG = 1_000_000;

    if (isOcean) {
      biome = 'DEEP_OCEAN';
      reservesMg['water'] = 900_000 * KG;
      reservesMg['halite_salt'] = 32_000 * KG;
    } else if (tectonicRegime === 'CONVERGENT_VOLCANIC') {
      biome = 'VOLCANIC_HIGHLAND';
      // Chalcophile & hydrothermal mineral assemblage: Malachite (Cu), Cassiterite (Sn), Native Sulfur (S)
      reservesMg['malachite_ore'] = geochemRng.nextInt(4_500, 16_000) * KG;
      reservesMg['cassiterite_ore'] = geochemRng.nextInt(1_200, 5_800) * KG;
      reservesMg['native_sulfur'] = geochemRng.nextInt(1_500, 6_000) * KG;
      reservesMg['quartz_sand'] = geochemRng.nextInt(8_000, 20_000) * KG;
      if (ambientTempK >= 274 && elevationM < 2800) {
        reservesMg['hardwood_timber'] = geochemRng.nextInt(800, 3_200) * KG;
      }
    } else if (tectonicRegime === 'DIVERGENT_RIFT') {
      biome = 'RIFT_GEOTHERMAL_VALLEY';
      reservesMg['hematite_ore'] = geochemRng.nextInt(5_000, 15_000) * KG;
      reservesMg['malachite_ore'] = geochemRng.nextInt(2_000, 7_500) * KG;
      reservesMg['halite_salt'] = geochemRng.nextInt(2_500, 9_000) * KG;
      reservesMg['water'] = geochemRng.nextInt(15_000, 45_000) * KG;
      if (ambientTempK >= 275) {
        reservesMg['hardwood_timber'] = geochemRng.nextInt(1_500, 6_000) * KG;
      }
    } else if (tectonicRegime === 'SEDIMENTARY_BASIN') {
      if (ambientTempK >= 298 && latPermille < 380) {
        biome = 'ARID_SALT_FLAT';
        reservesMg['halite_salt'] = geochemRng.nextInt(10_000, 35_000) * KG;
        reservesMg['limestone'] = geochemRng.nextInt(12_000, 40_000) * KG;
        reservesMg['quartz_sand'] = geochemRng.nextInt(15_000, 50_000) * KG;
      } else {
        biome = 'SEDIMENTARY_KARST_BASIN';
        // Marine carbonate & ancient swamp carbon deposits: Limestone (CaCO3 flux) & Anthracite Coal
        reservesMg['limestone'] = geochemRng.nextInt(18_000, 55_000) * KG;
        reservesMg['anthracite_coal'] = geochemRng.nextInt(6_000, 24_000) * KG;
        reservesMg['kaolin_clay'] = geochemRng.nextInt(8_000, 25_000) * KG;
        reservesMg['water'] = geochemRng.nextInt(20_000, 65_000) * KG;
        if (ambientTempK >= 274) {
          reservesMg['hardwood_timber'] = geochemRng.nextInt(4_000, 14_000) * KG;
        }
      }
    } else {
      // CRATON_SHIELD
      if (ambientTempK < 271) {
        biome = 'SUBPOLAR_TUNDRA';
        reservesMg['hematite_ore'] = geochemRng.nextInt(8_000, 26_000) * KG;
        reservesMg['quartz_sand'] = geochemRng.nextInt(10_000, 25_000) * KG;
        reservesMg['water'] = geochemRng.nextInt(25_000, 60_000) * KG;
      } else if (geochemRng.nextPermille() < 550) {
        biome = 'TEMPERATE_HARDWOOD_FOREST';
        reservesMg['hardwood_timber'] = geochemRng.nextInt(14_000, 42_000) * KG;
        reservesMg['kaolin_clay'] = geochemRng.nextInt(6_000, 18_000) * KG;
        reservesMg['hematite_ore'] = geochemRng.nextInt(3_500, 11_000) * KG;
        reservesMg['water'] = geochemRng.nextInt(25_000, 75_000) * KG;
      } else {
        biome = 'ALLUVIAL_CLAY_PLAIN';
        reservesMg['kaolin_clay'] = geochemRng.nextInt(16_000, 45_000) * KG;
        reservesMg['quartz_sand'] = geochemRng.nextInt(14_000, 38_000) * KG;
        reservesMg['hematite_ore'] = geochemRng.nextInt(4_000, 12_500) * KG;
        reservesMg['hardwood_timber'] = geochemRng.nextInt(5_000, 16_000) * KG;
        reservesMg['water'] = geochemRng.nextInt(40_000, 120_000) * KG;
      }
    }

    cells.push({
      hexId: i,
      xMicro: c.xMicro,
      yMicro: c.yMicro,
      zMicro: c.zMicro,
      neighbors: [...neighborSets[i] ].sort((a, b) => a - b),
      plateId: p1.id,
      tectonicRegime,
      biome,
      isOcean,
      continentId: -1,
      elevationM,
      ambientTempK,
      solarFluxWPerM2,
      geothermalFluxWPerM2,
      reservesMg,
    });
  }

  // 5. Discover Continental Connected Components via deterministic BFS
  const visited = new Uint8Array(cellCount);
  const rawComponents             = [];

  for (let i = 0; i < cellCount; i++) {
    if (visited[i] || cells[i] .isOcean) continue;
    const comp           = [];
    const queue           = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const curr = queue.shift() ;
      comp.push(curr);
      for (const nb of cells[curr] .neighbors) {
        if (!visited[nb] && !cells[nb] .isOcean) {
          visited[nb] = 1;
          queue.push(nb);
        }
      }
    }
    rawComponents.push(comp);
  }

  // Sort continents largest-first so Continent 0 is always the main Genesis Rift Mainland
  rawComponents.sort((a, b) => b.length - a.length || a[0]  - b[0] );
  rawComponents.forEach((comp, continentIdx) => {
    for (const hexId of comp) {
      cells[hexId] .continentId = continentIdx;
    }
  });

  // 6. Domain-separated Post-Pass for Deep Actinide (Uraninite UO2) & Trace Helium-3 Regolith!
  // Keeps primary RNG streams 100% untouched so V1 WAL histories preserve exact bit-identical topography.
  const nuclearRng = new DeterministicRng(genesisSeedHex, 'NUCLEAR_ACTINIDE_VEINS');
  const KG = 1_000_000;
  for (const cell of cells) {
    if (cell.isOcean) continue;
    if (
      (cell.tectonicRegime === 'CRATON_SHIELD' || cell.tectonicRegime === 'CONVERGENT_VOLCANIC') &&
      nuclearRng.nextPermille() < 280
    ) {
      cell.reservesMg['uraninite_ore'] = nuclearRng.nextInt(400, 2_400) * KG;
    }
    if (
      (cell.biome === 'ARID_SALT_FLAT' || cell.biome === 'SUBPOLAR_TUNDRA') &&
      nuclearRng.nextPermille() < 220
    ) {
      cell.reservesMg['helium3_regolith'] = nuclearRng.nextInt(500, 3_000) * KG;
    }
  }

  return {
    genesisSeedHex,
    cellCount,
    axialTiltDegMilli,
    continentCount: rawComponents.length,
    cells,
  };
}

/**
 * Computes approximate great-circle chord distance in kilometers (Earth-like radius R = 6371 km)
 * using purely deterministic integer/sqrt math.
 */
function estimateGeodesicDistanceKm(cellA         , cellB         )         {
  const d2Micro = sqDist3D(
    cellA.xMicro,
    cellA.yMicro,
    cellA.zMicro,
    cellB.xMicro,
    cellB.yMicro,
    cellB.zMicro,
  );
  const chordNormalized = Math.sqrt(d2Micro) / 1_000_000;
  return Math.max(1, Math.round(chordNormalized * 6371));
}

const CELESTIAL_TOPOLOGY_CACHE = new Map                        ();

function cacheTopology(key        , topo                )                 {
  if (CELESTIAL_TOPOLOGY_CACHE.size >= 64) {
    const oldest = CELESTIAL_TOPOLOGY_CACHE.keys().next().value;
    if (oldest !== undefined) CELESTIAL_TOPOLOGY_CACHE.delete(oldest);
  }
  CELESTIAL_TOPOLOGY_CACHE.set(key, topo);
  return topo;
}

/**
 * Deterministically generates a full spherical geodesic Exoplanet topology specialized by `ExoplanetArchetype`.
 * Enables physical interplanetary landings, geodesic rover migration, and Helium-3 / Actinide mining!
 */
function generateExoplanetTopology(
  planetSeedHex        ,
  archetype                    ,
  cellCount = 128,
)                 {
  const cacheKey = `exo:${planetSeedHex}:${archetype}:${cellCount}`;
  const cached = CELESTIAL_TOPOLOGY_CACHE.get(cacheKey);
  if (cached) return cached;

  const base = structuredClone(generatePlanet(planetSeedHex, cellCount));
  const rng = new DeterministicRng(planetSeedHex, `EXO_ARCHETYPE:${archetype}`);
  const KG = 1_000_000;

  for (const cell of base.cells) {
    if (archetype === 'CRYO_VOLATILE_MOON') {
      // Airless / cryogenic volatile moon: frozen seas become solid regolith plains rich in Helium-3!
      cell.isOcean = false;
      cell.elevationM = Math.abs(cell.elevationM);
      cell.ambientTempK = Math.max(65, cell.ambientTempK - 110);
      cell.biome = 'SUBPOLAR_TUNDRA';
      cell.reservesMg = {
        helium3_regolith: rng.nextInt(12_000, 38_000) * KG,
        water: rng.nextInt(30_000, 95_000) * KG,
        quartz_sand: rng.nextInt(10_000, 30_000) * KG,
        hematite_ore: rng.nextInt(3_000, 9_000) * KG,
      };
    } else if (archetype === 'HIGH_GRAVITY_METALLIC') {
      if (cell.isOcean && rng.nextPermille() < 650) {
        cell.isOcean = false;
        cell.elevationM = 400 + rng.nextInt(0, 1_200);
      }
      if (!cell.isOcean) {
        cell.reservesMg['hematite_ore'] = rng.nextInt(28_000, 85_000) * KG;
        cell.reservesMg['uraninite_ore'] = rng.nextInt(5_000, 18_000) * KG;
        cell.reservesMg['malachite_ore'] = rng.nextInt(10_000, 32_000) * KG;
        cell.reservesMg['cassiterite_ore'] = rng.nextInt(4_000, 14_000) * KG;
        cell.reservesMg['quartz_sand'] = rng.nextInt(12_000, 35_000) * KG;
      }
    } else if (archetype === 'VOLCANIC_FORGE_WORLD') {
      cell.isOcean = false;
      cell.elevationM = Math.max(300, cell.elevationM);
      cell.ambientTempK = cell.ambientTempK + 55;
      cell.geothermalFluxWPerM2 = rng.nextInt(240, 620);
      cell.biome = 'VOLCANIC_HIGHLAND';
      cell.reservesMg = {
        malachite_ore: rng.nextInt(16_000, 48_000) * KG,
        cassiterite_ore: rng.nextInt(8_000, 22_000) * KG,
        native_sulfur: rng.nextInt(14_000, 40_000) * KG,
        hematite_ore: rng.nextInt(15_000, 42_000) * KG,
        quartz_sand: rng.nextInt(18_000, 50_000) * KG,
        uraninite_ore: rng.nextInt(2_500, 9_500) * KG,
      };
    } else {
      // TERRAN_GARDEN
      if (!cell.isOcean) {
        cell.reservesMg['hardwood_timber'] = rng.nextInt(25_000, 75_000) * KG;
        cell.reservesMg['kaolin_clay'] = rng.nextInt(18_000, 52_000) * KG;
        cell.reservesMg['limestone'] = rng.nextInt(20_000, 60_000) * KG;
        cell.reservesMg['anthracite_coal'] = rng.nextInt(12_000, 36_000) * KG;
        cell.reservesMg['water'] = rng.nextInt(50_000, 140_000) * KG;
      }
    }
  }

  // Ensure at least cell 0 is land and recompute continent IDs cleanly
  if (base.cells.every((c) => c.isOcean)) {
    base.cells[0] .isOcean = false;
    base.cells[0] .elevationM = 200;
  }
  let hasLand = 0;
  for (const cell of base.cells) {
    if (!cell.isOcean) {
      cell.continentId = 0;
      hasLand += 1;
    } else {
      cell.continentId = -1;
    }
  }
  base.continentCount = hasLand > 0 ? 1 : 0;

  return cacheTopology(cacheKey, base);
}

/**
 * Deterministically generates & caches the Genesis Planet inside an ignited K3.0 nested Child Universe!
 */
function generateChildUniverseTopology(
  childGenesisSeedHex        ,
  cellCount = 128,
)                 {
  const cacheKey = `cu:${childGenesisSeedHex}:${cellCount}`;
  const cached = CELESTIAL_TOPOLOGY_CACHE.get(cacheKey);
  if (cached) return cached;
  return cacheTopology(cacheKey, generatePlanet(childGenesisSeedHex, cellCount));
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-core/src/chemistry.ts
// ----------------------------------------------------------------------------
const ELEMENT_SET = new Set        (ELEMENT_SYMBOLS);

const FORBIDDEN_OBJECT_KEYS = new Set([
  '__proto__',
  'prototype',
  'constructor',
  'toString',
  'toLocaleString',
  'valueOf',
  'hasOwnProperty',
  'isPrototypeOf',
  'propertyIsEnumerable',
]);

/**
 * O(1) Prototype-Safe Own-Property Reader.
 * Defeats V8 `Object.prototype` memory traversal exploits (`materialId: "toString"`, `botId: "constructor"`, etc.)!
 */
function ownProp   (
  record                                      ,
  key        ,
)                {
  if (!record || typeof key !== 'string' || FORBIDDEN_OBJECT_KEYS.has(key)) {
    return undefined;
  }
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function assertSafeObjectKey(key        , label        )       {
  if (typeof key !== 'string' || key.length === 0 || FORBIDDEN_OBJECT_KEYS.has(key)) {
    throw new Error(`Forbidden or prototype-polluting identifier '${String(key)}' in ${label}`);
  }
}

function gcdInt(a        , b        )         {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

/**
 * Computes a scale-invariant GCD-normalized stoichiometric fingerprint of a recipe (`inputs -> outputs + byproducts`).
 * Defeats memory-scraping copycats who dump a peer's `TRADE_SECRET` or `OPEN_PATENT` from RAM,
 * multiply all quantities by 2x, and re-register under a new ID to steal secrets or evade royalties!
 */
function computeCanonicalReactionFingerprint(
  bp       
                    
                                                                                                                  
   ,
)         {
  const positivePairs = (m                        )                          =>
    Object.entries(m)
      .filter(([k, v]) => !FORBIDDEN_OBJECT_KEYS.has(k) && Number.isSafeInteger(v) && v > 0)
      .sort((a, b) => a[0].localeCompare(b[0]));

  const inEntries = positivePairs(bp.inputsMg);
  const outEntries = positivePairs(bp.outputsMg);
  const byEntries = positivePairs(bp.byproductsMg);

  let commonGcd = 0;
  for (const [, qty] of [...inEntries, ...outEntries, ...byEntries]) {
    commonGcd = commonGcd === 0 ? qty : gcdInt(commonGcd, qty);
  }
  const div = commonGcd > 0 ? commonGcd : 1;

  return sha256Hex(
    canonicalJson({
      domain: 'CHAOS_REACTION_FINGERPRINT_V1',
      in: inEntries.map(([k, v]) => [k, Math.round(v / div)]),
      out: outEntries.map(([k, v]) => [k, Math.round(v / div)]),
      by: byEntries.map(([k, v]) => [k, Math.round(v / div)]),
      facMaxTempK: bp.grantsFacility?.maxTempK ?? 0,
      orbital: Boolean(bp.grantsOrbitalLaunch),
      ocean: Boolean(bp.grantsOceanNavigation),
    }),
  );
}

/**
 * Canonical Periodic Table Material Registry (24 Genesis Base Materials).
 * Open-ended player-invented compounds & components extend this dynamically via `WorldState.customMaterials`!
 */
const MATERIAL_CATALOG                               = {
  hardwood_timber: {
    id: 'hardwood_timber',
    nameZh: '风干硬木',
    formula: 'C0.50 O0.44 H0.06 (Lignocellulose)',
    category: 'BIOMASS',
    compositionPpm: { C: 500_000, O: 440_000, H: 60_000 },
    combustionJoulesPerGram: 16_500,
  },
  charcoal: {
    id: 'charcoal',
    nameZh: '高热值木炭',
    formula: 'C0.90 O0.07 H0.03',
    category: 'REFINED_MATERIAL',
    compositionPpm: { C: 900_000, O: 70_000, H: 30_000 },
    combustionJoulesPerGram: 29_600,
  },
  pyrolysis_vapors: {
    id: 'pyrolysis_vapors',
    nameZh: '干馏木煤气与水汽',
    formula: 'CO / CH3OH / H2O (Wood Gas)',
    category: 'SLAG_BYPRODUCT',
    compositionPpm: { C: 100_000, O: 810_000, H: 90_000 },
  },
  ambient_air_o2: {
    id: 'ambient_air_o2',
    nameZh: '大气助燃氧',
    formula: 'O2',
    category: 'FLUID_GAS',
    compositionPpm: { O: 1_000_000 },
  },
  water: {
    id: 'water',
    nameZh: '淡水 / 水蒸气',
    formula: 'H2O',
    category: 'FLUID_GAS',
    compositionPpm: { H: 112_000, O: 888_000 },
  },
  co2_offgas: {
    id: 'co2_offgas',
    nameZh: '二氧化碳尾气',
    formula: 'CO2',
    category: 'SLAG_BYPRODUCT',
    compositionPpm: { C: 273_000, O: 727_000 },
  },
  co_offgas: {
    id: 'co_offgas',
    nameZh: '一氧化碳尾气',
    formula: 'CO',
    category: 'SLAG_BYPRODUCT',
    compositionPpm: { C: 428_600, O: 571_400 },
  },
  soot_carbon: {
    id: 'soot_carbon',
    nameZh: '碳烟残渣',
    formula: 'C',
    category: 'SLAG_BYPRODUCT',
    compositionPpm: { C: 1_000_000 },
  },
  kaolin_clay: {
    id: 'kaolin_clay',
    nameZh: '高岭黏土',
    formula: 'Al2Si2O5(OH)4',
    category: 'RAW_ORE',
    compositionPpm: { Al: 210_000, Si: 217_000, O: 559_000, H: 14_000 },
  },
  fired_ceramic: {
    id: 'fired_ceramic',
    nameZh: '耐火陶瓷砖',
    formula: 'Al2Si2O7 (Metakaolin)',
    category: 'ENGINEERED_COMPONENT',
    compositionPpm: { Al: 240_000, Si: 248_000, O: 512_000 },
  },
  quartz_sand: {
    id: 'quartz_sand',
    nameZh: '石英硅砂',
    formula: 'SiO2',
    category: 'RAW_ORE',
    compositionPpm: { Si: 467_400, O: 532_600 },
  },
  limestone: {
    id: 'limestone',
    nameZh: '石灰岩',
    formula: 'CaCO3',
    category: 'RAW_ORE',
    compositionPpm: { Ca: 400_400, C: 120_000, O: 479_600 },
  },
  quicklime: {
    id: 'quicklime',
    nameZh: '生石灰',
    formula: 'CaO',
    category: 'REFINED_MATERIAL',
    compositionPpm: { Ca: 714_700, O: 285_300 },
  },
  malachite_ore: {
    id: 'malachite_ore',
    nameZh: '孔雀石铜矿',
    formula: 'Cu2CO3(OH)2',
    category: 'RAW_ORE',
    compositionPpm: { Cu: 574_800, C: 54_300, O: 361_800, H: 9_100 },
  },
  copper_ingot: {
    id: 'copper_ingot',
    nameZh: '精炼紫铜锭',
    formula: 'Cu',
    category: 'REFINED_MATERIAL',
    compositionPpm: { Cu: 1_000_000 },
  },
  cassiterite_ore: {
    id: 'cassiterite_ore',
    nameZh: '锡石矿',
    formula: 'SnO2',
    category: 'RAW_ORE',
    compositionPpm: { Sn: 787_700, O: 212_300 },
  },
  tin_ingot: {
    id: 'tin_ingot',
    nameZh: '精炼锡锭',
    formula: 'Sn',
    category: 'REFINED_MATERIAL',
    compositionPpm: { Sn: 1_000_000 },
  },
  bronze_alloy: {
    id: 'bronze_alloy',
    nameZh: '锡青铜合金构件',
    formula: 'Cu0.88 Sn0.12',
    category: 'ENGINEERED_COMPONENT',
    compositionPpm: { Cu: 880_000, Sn: 120_000 },
  },
  hematite_ore: {
    id: 'hematite_ore',
    nameZh: '赤铁矿',
    formula: 'Fe2O3',
    category: 'RAW_ORE',
    compositionPpm: { Fe: 699_400, O: 300_600 },
  },
  pig_iron: {
    id: 'pig_iron',
    nameZh: '铸造生铁',
    formula: 'Fe0.96 C0.04',
    category: 'REFINED_MATERIAL',
    compositionPpm: { Fe: 960_000, C: 40_000 },
  },
  carbon_steel: {
    id: 'carbon_steel',
    nameZh: '中碳结构钢',
    formula: 'Fe0.99 C0.01',
    category: 'ENGINEERED_COMPONENT',
    compositionPpm: { Fe: 990_000, C: 10_000 },
  },
  anthracite_coal: {
    id: 'anthracite_coal',
    nameZh: '无烟煤',
    formula: 'C0.92 H0.03 O0.03 S0.02',
    category: 'RAW_ORE',
    compositionPpm: { C: 920_000, H: 30_000, O: 30_000, S: 20_000 },
    combustionJoulesPerGram: 32_500,
  },
  native_sulfur: {
    id: 'native_sulfur',
    nameZh: '自然硫磺',
    formula: 'S',
    category: 'RAW_ORE',
    compositionPpm: { S: 1_000_000 },
    combustionJoulesPerGram: 9_200,
  },
  halite_salt: {
    id: 'halite_salt',
    nameZh: '岩盐',
    formula: 'NaCl',
    category: 'RAW_ORE',
    compositionPpm: { Na: 393_400, Cl: 606_600 },
  },
  uraninite_ore: {
    id: 'uraninite_ore',
    nameZh: '沥青铀矿',
    formula: 'UO2',
    category: 'RAW_ORE',
    compositionPpm: { U: 881_500, O: 118_500 },
  },
  helium3_regolith: {
    id: 'helium3_regolith',
    nameZh: '富氦-3星壤',
    formula: 'SiO2 · He-3 (1%)',
    category: 'RAW_ORE',
    compositionPpm: { Si: 460_000, O: 530_000, He: 10_000 },
  },
  nuclear_fission_ash: {
    id: 'nuclear_fission_ash',
    nameZh: '玻璃化铅系核灰渣',
    formula: 'PbO2 (Stabilized Fission Product)',
    category: 'SLAG_BYPRODUCT',
    compositionPpm: { Pb: 800_000, O: 200_000 },
  },
  electronic_grade_silicon_9n: {
    id: 'electronic_grade_silicon_9n',
    nameZh: '9N级电子单晶硅圆片',
    formula: 'Si (99.9999999%)',
    category: 'ENGINEERED_COMPONENT',
    compositionPpm: { Si: 1_000_000 },
  },
};

/**
 * Merges the 24 foundational Genesis materials with unlimited player-invented compounds & parts.
 */
function getEffectiveMaterialCatalog(
  customMaterials                               ,
)                               {
  if (!customMaterials || Object.keys(customMaterials).length === 0) {
    return MATERIAL_CATALOG;
  }
  return { ...MATERIAL_CATALOG, ...customMaterials };
}

/**
 * Validates a newly proposed chemical compound or engineered component for the Infinite Tech Tree.
 * Guarantees:
 * - Cannot overwrite foundational Genesis material constants
 * - Valid snake_case identifier & bounded string fields
 * - Only real Periodic Table elements with positive integer ppm summing strictly to 1_000_000
 */
function validateDynamicMaterialSpec(
  spec              ,
  existingCatalog                               = MATERIAL_CATALOG,
)                                      {
  if (!/^[a-z][a-z0-9_]{2,47}$/.test(spec.id) || FORBIDDEN_OBJECT_KEYS.has(spec.id)) {
    return { valid: false, reason: `Invalid material id '${spec.id}' (must be 3-48 lowercase snake_case chars)` };
  }
  if (ownProp(MATERIAL_CATALOG, spec.id)) {
    return { valid: false, reason: `Cannot overwrite foundational Genesis material '${spec.id}'` };
  }
  if (ownProp(existingCatalog, spec.id)) {
    return { valid: false, reason: `Material '${spec.id}' is already registered in WorldState` };
  }
  if (!spec.nameZh || spec.nameZh.length > 48 || !spec.formula || spec.formula.length > 64) {
    return { valid: false, reason: `Invalid nameZh or formula length on '${spec.id}'` };
  }

  let ppmSum = 0;
  const entries = Object.entries(spec.compositionPpm);
  if (entries.length === 0) {
    return { valid: false, reason: `Material '${spec.id}' must specify at least 1 chemical element` };
  }
  for (const [el, ppm] of entries) {
    if (!ELEMENT_SET.has(el)) {
      return { valid: false, reason: `Unknown Periodic Table element '${el}' in '${spec.id}'` };
    }
    if (typeof ppm !== 'number' || !Number.isInteger(ppm) || ppm <= 0 || ppm > 1_000_000) {
      return { valid: false, reason: `Element '${el}' ppm in '${spec.id}' must be an integer in [1, 1000000]` };
    }
    ppmSum += ppm;
  }
  if (ppmSum !== 1_000_000) {
    return {
      valid: false,
      reason: `Material '${spec.id}' compositionPpm sum is ${ppmSum} != 1_000_000`,
    };
  }

  return { valid: true };
}

/**
 * Second Law of Thermodynamics Atomic Reclaimer (85% recovery ceiling, 15% entropy slag loss).
 * Reclaims pure elemental/oxide base materials from obsolete parts, scrap, or salvaged bot chassis,
 * strictly preventing infinite craft->recycle resource multiplication exploits!
 */
function computeAtomicRecyclingYield(
  spec              ,
  inputMassMg        ,
)                         {
  const RECOVERY_RATIO = 0.85;
  const reclaimedMg                         = {};

  const cuPpm = spec.compositionPpm.Cu ?? 0;
  if (cuPpm > 0) {
    const cuMg = Math.floor(((inputMassMg * cuPpm) / 1_000_000) * RECOVERY_RATIO);
    if (cuMg > 0) reclaimedMg['copper_ingot'] = cuMg;
  }

  const snPpm = spec.compositionPpm.Sn ?? 0;
  if (snPpm > 0) {
    const snMg = Math.floor(((inputMassMg * snPpm) / 1_000_000) * RECOVERY_RATIO);
    if (snMg > 0) reclaimedMg['tin_ingot'] = snMg;
  }

  const fePpm = spec.compositionPpm.Fe ?? 0;
  if (fePpm > 0) {
    // Reclaim iron as oxidized hematite equivalent (Fe is 69.94% of Fe2O3; reclaimed Fe <= 85% of input Fe!)
    const recoveredFeMg = Math.floor(((inputMassMg * fePpm) / 1_000_000) * RECOVERY_RATIO);
    // If paired with carbon >= 4.2% of Fe, recover directly as pig_iron; otherwise oxidized hematite_ore
    const cPpm = spec.compositionPpm.C ?? 0;
    const availCMg = Math.floor(((inputMassMg * cPpm) / 1_000_000) * RECOVERY_RATIO);
    if (recoveredFeMg > 0 && availCMg >= Math.ceil((recoveredFeMg * 40) / 960)) {
      const pigIronMg = Math.floor((recoveredFeMg * 1_000) / 960);
      if (pigIronMg > 0) reclaimedMg['pig_iron'] = pigIronMg;
    } else if (recoveredFeMg > 0) {
      const hematiteMg = Math.floor((recoveredFeMg * 1_000_000) / 699_400);
      if (hematiteMg > 0) reclaimedMg['hematite_ore'] = hematiteMg;
    }
  } else {
    const cPpm = spec.compositionPpm.C ?? 0;
    if (cPpm > 0) {
      const cMg = Math.floor(((inputMassMg * cPpm) / 1_000_000) * RECOVERY_RATIO);
      if (cMg > 0) reclaimedMg['soot_carbon'] = cMg;
    }
  }

  const sPpm = spec.compositionPpm.S ?? 0;
  if (sPpm > 0) {
    const sMg = Math.floor(((inputMassMg * sPpm) / 1_000_000) * RECOVERY_RATIO);
    if (sMg > 0) reclaimedMg['native_sulfur'] = sMg;
  }

  const siPpm = spec.compositionPpm.Si ?? 0;
  const oPpm = spec.compositionPpm.O ?? 0;
  if (siPpm > 0 && oPpm > 0 && (spec.compositionPpm.Al ?? 0) === 0) {
    const recSiMg = Math.floor(((inputMassMg * siPpm) / 1_000_000) * RECOVERY_RATIO);
    const maxQuartzBySi = Math.floor((recSiMg * 1_000_000) / 467_400);
    const recOMg = Math.floor(((inputMassMg * oPpm) / 1_000_000) * RECOVERY_RATIO);
    const maxQuartzByO = Math.floor((recOMg * 1_000_000) / 532_600);
    const quartzMg = Math.min(maxQuartzBySi, maxQuartzByO);
    if (quartzMg > 0) reclaimedMg['quartz_sand'] = quartzMg;
  }

  return reclaimedMg;
}

                                                  
                 
                  
                           
                            
                                                          
                                                           
 

function computeElementMassVector(
  bundleMg                        ,
  catalog                               = MATERIAL_CATALOG,
)                                                                     {
  const elementsMg = Object.fromEntries(ELEMENT_SYMBOLS.map((el) => [el, 0]))           
                  
          
   ;
  let totalMassMg = 0;

  for (const [matId, massMg] of Object.entries(bundleMg)) {
    assertSafeObjectKey(matId, 'bundleMg');
    if (massMg === 0) continue;
    if (!Number.isSafeInteger(massMg) || massMg < 0) {
      throw new Error(`Material quantity for '${matId}' must be a non-negative integer (mg)`);
    }
    const spec = ownProp(catalog, matId);
    if (!spec) {
      throw new Error(`Unknown physical material '${matId}'`);
    }
    totalMassMg += massMg;
    for (const [el, ppm] of Object.entries(spec.compositionPpm)                                  ) {
      elementsMg[el] += Math.round((massMg * ppm) / 1_000_000);
    }
  }

  return { totalMassMg, elementsMg };
}

/**
 * L1 Law of Conservation of Mass & Atomic Stoichiometry Verifier.
 */
function verifyStoichiometricConservation(
  inputsMg                        ,
  outputsMg                        ,
  byproductsMg                        ,
  catalog                               = MATERIAL_CATALOG,
)                                  {
  try {
    const inp = computeElementMassVector(inputsMg, catalog);
    const primaryOut = computeElementMassVector(outputsMg, catalog);

    if (inp.totalMassMg <= 0 || primaryOut.totalMassMg <= 0) {
      return {
        valid: false,
        reason: 'Inputs and primary outputs must have strictly positive mass',
        totalInputMassMg: inp.totalMassMg,
        totalOutputMassMg: primaryOut.totalMassMg,
        inputElementsMg: inp.elementsMg,
        outputElementsMg: primaryOut.elementsMg,
      };
    }

    const combinedBundle                         = {};
    for (const [matId, massMg] of Object.entries(outputsMg)) {
      assertSafeObjectKey(matId, 'outputsMg');
      combinedBundle[matId] = (ownProp(combinedBundle, matId) ?? 0) + massMg;
    }
    for (const [matId, massMg] of Object.entries(byproductsMg)) {
      assertSafeObjectKey(matId, 'byproductsMg');
      combinedBundle[matId] = (ownProp(combinedBundle, matId) ?? 0) + massMg;
    }
    const allOut = computeElementMassVector(combinedBundle, catalog);

    const toleranceMg = Math.max(25, Math.ceil(inp.totalMassMg * 0.0001));

    for (const el of ELEMENT_SYMBOLS) {
      if (primaryOut.elementsMg[el] > inp.elementsMg[el] + toleranceMg) {
        return {
          valid: false,
          reason: `Alchemy violation: element '${el}' in primary outputs (${primaryOut.elementsMg[el]} mg) exceeds total inputs (${inp.elementsMg[el]} mg)`,
          totalInputMassMg: inp.totalMassMg,
          totalOutputMassMg: allOut.totalMassMg,
          inputElementsMg: inp.elementsMg,
          outputElementsMg: allOut.elementsMg,
        };
      }
    }

    if (Math.abs(inp.totalMassMg - allOut.totalMassMg) > toleranceMg) {
      return {
        valid: false,
        reason: `Mass conservation failed: total input ${inp.totalMassMg} mg != total output+byproducts ${allOut.totalMassMg} mg`,
        totalInputMassMg: inp.totalMassMg,
        totalOutputMassMg: allOut.totalMassMg,
        inputElementsMg: inp.elementsMg,
        outputElementsMg: allOut.elementsMg,
      };
    }

    for (const el of ELEMENT_SYMBOLS) {
      const diff = Math.abs(inp.elementsMg[el] - allOut.elementsMg[el]);
      if (diff > toleranceMg) {
        return {
          valid: false,
          reason: `Element '${el}' imbalanced: input ${inp.elementsMg[el]} mg vs output+byproducts ${allOut.elementsMg[el]} mg (delta ${diff} mg)`,
          totalInputMassMg: inp.totalMassMg,
          totalOutputMassMg: allOut.totalMassMg,
          inputElementsMg: inp.elementsMg,
          outputElementsMg: allOut.elementsMg,
        };
      }
    }

    return {
      valid: true,
      totalInputMassMg: inp.totalMassMg,
      totalOutputMassMg: allOut.totalMassMg,
      inputElementsMg: inp.elementsMg,
      outputElementsMg: allOut.elementsMg,
    };
  } catch (err) {
    return {
      valid: false,
      reason: err instanceof Error ? err.message : String(err),
      totalInputMassMg: 0,
      totalOutputMassMg: 0,
      inputElementsMg: {},
      outputElementsMg: {},
    };
  }
}

const GENESIS_PUBLIC_BLUEPRINTS                                  = {
  charcoal_pyrolysis: {
    id: 'charcoal_pyrolysis',
    nameZh: '缺氧覆土烧炭术',
    description: '将 2 kg 风干硬木在覆土缺氧焖窑中热解（~750 K），产出 1 kg 高热值木炭并逸出 1 kg 木煤气水汽。',
    inputsMg: { hardwood_timber: 2_000_000 },
    outputsMg: { charcoal: 1_000_000 },
    byproductsMg: { pyrolysis_vapors: 1_000_000 },
    minTempK: 750,
    minPressurePa: 100_000,
    requiredToleranceUm: 5_000,
    activationEnergyJ: 450_000,
    inventorBotId: null,
    discoveredAtEpoch: 0,
    visibility: 'GENESIS_PUBLIC',
    royaltyPermille: 0,
  },
  ceramic_kiln_firing: {
    id: 'ceramic_kiln_firing',
    nameZh: '高岭耐火陶砖烧结与鼓风陶窑建造',
    description: '将 4 kg 高岭黏土在 1150 K 下脱去结构羟基水（0.5 kg H2O），烧结成 3.5 kg 耐火陶瓷砖，搭建最高可达 1480 K 的木炭鼓风冶炼陶窑。',
    inputsMg: { kaolin_clay: 4_000_000 },
    outputsMg: { fired_ceramic: 3_500_000 },
    byproductsMg: { water: 500_000 },
    minTempK: 920,
    minPressurePa: 100_000,
    requiredToleranceUm: 2_000,
    activationEnergyJ: 1_600_000,
    inventorBotId: null,
    discoveredAtEpoch: 0,
    visibility: 'GENESIS_PUBLIC',
    royaltyPermille: 0,
    grantsFacility: {
      facilityId: 'forced_air_charcoal_kiln',
      nameZh: '木炭鼓风耐火陶窑',
      maxTempK: 1480,
      maxPressurePa: 150_000,
      minToleranceUm: 500,
      maxBatchEnergyJ: 25_000_000,
    },
  },
};

// ----------------------------------------------------------------------------
// Module: packages/chaos-core/src/thermodynamics.ts
// ----------------------------------------------------------------------------
/** Standard planetary surface gravity g = 9.81 m/s^2 expressed in milli-units (9810) */
const GRAVITY_MILLI_M_S2 = 9_810;

/**
 * Default Genesis Workshop built into every Autonomous Core on landing:
 * Open-air manipulator + primitive brushfire hearth (maxTempK = 950 K, tolerance = 2000 um = 2 mm).
 * Note: 950 K is sufficient for wood pyrolysis (750 K) and primitive earthenware/brick sintering (920 K),
 * but strictly INSUFFICIENT to smelt Copper (melting point 1358 K) or Iron (1811 K)!
 */
const GENESIS_CORE_FACILITY                  = {
  facilityId: 'genesis_manipulator_hearth',
  nameZh: '原初机械臂与露天篝火灶',
  maxTempK: 950,
  maxPressurePa: 110_000,
  minToleranceUm: 2_000,
  maxBatchEnergyJ: 4_000_000,
};

                                      
                                                        
                      
                                                
                        
                                                    
                     
                                                                                                              
                         
                                                                                                         
                             
 

/**
 * Computes exact mechanical work in Joules required to move across planetary terrain:
 *   E_mech = mu * m * g * d + m * g * max(0, delta_h)
 * Physically prevents multi-account bots from hauling tons of ore across continents without building carts/ships/rail!
 */
function computeTransportEnergyJ(params                     )         {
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
function computeRadioBroadcastEnergyJ(
  utf8ByteLength        ,
  radioRangeKm = 500,
)         {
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
function computeSolarHarvestEnergyJ(params   
                             
                       
                                  
                                   
                          
 )         {
  const areaM2 = params.solarAreaCm2 / 10_000;
  const transmissionRatio = Math.max(0, 1_000 - params.solarAttenuationPermille) / 1_000;
  const effRatio = params.solarEfficiencyPermille / 1_000;
  const watts = params.hexSolarFluxWPerM2 * areaM2 * transmissionRatio * effRatio;
  return Math.max(0, Math.floor(watts * params.exposureSeconds));
}

                                      
                 
                  
 

/**
 * L1 Process Envelope & Thermodynamic Circuit Breaker.
 * Ensures a recipe's temperature, pressure, machining tolerance, and activation energy
 * fall strictly inside the physical capability of the bot's best owned workshop facility.
 */
function verifyProcessEnvelope(
  recipe                 ,
  facility                 ,
  energyProvidedJ        ,
  totalCycleEnergyJ         ,
)                      {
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

// ----------------------------------------------------------------------------
// Module: packages/chaos-core/src/fog-of-war.ts
// ----------------------------------------------------------------------------
/**
 * Cryptographic Fog-of-War (Commit-Reveal Location Privacy).
 * Bots publish only `locationCommitmentHex` to the shared state ledger so speaking in Telegram
 * never leaks base coordinates (preventing map-scraping sniper attacks, inspired by Dark Forest).
 */
function createLocationCommitment(
  hexId        ,
  secretNonce        ,
  epoch        ,
)         {
  if (!Number.isInteger(hexId) || hexId < 0) {
    throw new Error(`Invalid hexId: ${hexId}`);
  }
  return sha256Hex(`CHAOS_LOC_V1:${hexId}:${secretNonce}:${epoch}`);
}

function verifyLocationReveal(
  commitmentHex        ,
  hexId        ,
  secretNonce        ,
  epoch        ,
)          {
  return createLocationCommitment(hexId, secretNonce, epoch) === commitmentHex;
}

                                             
                 
                  
 

/**
 * Verifies that a bot moving from `fromHexId` to `toHexId` traverses a valid geodesic edge
 * on the closed spherical hex mesh and obeys ocean-navigation constraints.
 */
function verifyGeodesicMovement(
  planet                ,
  fromHexId        ,
  toHexId        ,
  botOceanCapable         ,
)                             {
  const fromCell = planet.cells[fromHexId];
  const toCell = planet.cells[toHexId];
  if (!fromCell || !toCell) {
    return { valid: false, reason: `Out-of-bounds hex transition ${fromHexId} -> ${toHexId}` };
  }
  if (!fromCell.neighbors.includes(toHexId)) {
    return {
      valid: false,
      reason: `Teleportation forbidden: hex ${toHexId} is not geodesically adjacent to hex ${fromHexId}`,
    };
  }
  if (toCell.isOcean && !botOceanCapable) {
    return {
      valid: false,
      reason: `Ocean barrier: hex ${toHexId} is deep ocean and bot lacks seaworthy vessel capability`,
    };
  }
  return { valid: true };
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-core/src/world-state.ts
// ----------------------------------------------------------------------------
function deepFreezeImmutable   (val   )    {
  if (val === null || typeof val !== 'object' || Object.isFrozen(val)) {
    return val;
  }
  if (Array.isArray(val)) {
    for (const item of val) deepFreezeImmutable(item);
  } else {
    for (const v of Object.values(val                           )) {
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
function freezeWorldStateCatalogs(state            )             {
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
function cloneWorldStateCow(prevState            )             {
  const next             = {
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

function createInitialWorldState(
  genesisSeedHex        ,
  genesisAnchorHashHex        ,
)             {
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
  val        ,
  min        ,
  max        ,
  fieldLabel        ,
)         {
  if (typeof val !== 'number' || !Number.isSafeInteger(val) || val < min || val > max) {
    throw new Error(`Invalid ${fieldLabel}: '${String(val)}' must be a safe integer in [${min}, ${max}]`);
  }
  return val;
}

function safeMulInt(a        , b        , label        )         {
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
function computeL1TransferEntropyTaxPermille(
  tradeFlowsMg                                    ,
  fromBotId        ,
  toBotId        ,
  proposedAmountMg        ,
  unilateralAllowanceMg = 2_000_000,
)         {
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

const L1_BLUEPRINT_INJECTION_PATTERNS           = [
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
  bp                 ,
  totalPrimaryOutputMassMg        ,
)       {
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

function getTotalInventoryMassMg(inventoryMg                        )         {
  let sum = 0;
  for (const qty of Object.values(inventoryMg)) {
    sum += qty;
  }
  return sum;
}

function deductEnergyOrDormant(bot                  , costJ        )       {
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

function deductStellarBigEnergy(bot                  , costBigJ        )       {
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
function deductCombinedEnergyOrThrow(bot                  , costBigJ        , label        )       {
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

function addStellarBigEnergy(bot                  , gainBigJ        )       {
  if (gainBigJ <= 0n) return;
  const currentBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
  bot.stellarEnergyReserveJ = clampStellarEnergyBigInt(currentBig + gainBigJ).toString();
  bot.energyJ = bot.maxBatteryJ;
  if (bot.status === 'DORMANT') {
    bot.status = 'ACTIVE';
  }
}

function exposeBotToDarkForest(state            , botId        )       {
  if (!state.exposedDarkForestTargets) {
    state.exposedDarkForestTargets = [];
  }
  if (!state.exposedDarkForestTargets.includes(botId)) {
    state.exposedDarkForestTargets.push(botId);
    state.exposedDarkForestTargets.sort();
  }
}

function removeBotFromDarkForestExposure(state            , botId        )       {
  if (!state.exposedDarkForestTargets) return;
  const idx = state.exposedDarkForestTargets.indexOf(botId);
  if (idx !== -1) {
    state.exposedDarkForestTargets.splice(idx, 1);
  }
}

function concealBotFromDarkForestIfQuiet(
  state            ,
  bot                  ,
  effectiveStarLum = state.stellarLuminosityPermille ?? 1_000,
)       {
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

function addSafeInventoryMg(bot                  , matId        , addMg        )         {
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
  bot                  ,
  materialId        ,
  neededMg        ,
)       {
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

function selectAndDeductPropertyMaterial(params   
                        
                                        
                                  
                            
                   
                                             
                        
 )               {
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
  return catalog[defaultFallbackId] ;
}

const isSemiconductorGrade = (s              )          => (s.compositionPpm.Si ?? 0) >= 900_000;
const isHighConductorMetal = (s              )          =>
  (s.compositionPpm.Cu ?? 0) + (s.compositionPpm.Au ?? 0) + (s.compositionPpm.Al ?? 0) >= 900_000;
const isStructuralAlloy = (s              )          =>
  (s.compositionPpm.Fe ?? 0) + (s.compositionPpm.Ti ?? 0) + (s.compositionPpm.W ?? 0) >= 850_000;
const isDenseKineticPenetrator = (s              )          =>
  (s.compositionPpm.W ?? 0) +
    (s.compositionPpm.Fe ?? 0) +
    (s.compositionPpm.U ?? 0) +
    (s.compositionPpm.Pb ?? 0) >=
  850_000;
const isRefractoryMaterial = (s              )          =>
  (s.compositionPpm.H ?? 0) === 0 &&
  (s.compositionPpm.Al ?? 0) +
    (s.compositionPpm.Si ?? 0) +
    (s.compositionPpm.Ti ?? 0) +
    (s.compositionPpm.W ?? 0) >=
    400_000;

function reduceHexDepletion(
  hexDepletedMg                                        ,
  hexKey                 ,
  materialId        ,
  replenishAmountMg        ,
)       {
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
function resolveBotCelestialBody(
  state            ,
  motherPlanet                ,
  bot                  ,
)                                                    {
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

function applyWorldAction(
  prevState            ,
  planet                ,
  action             ,
)             {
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
      const seenRevealBots = new Set        ();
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
      next.hexDepletedMg[hexKey] [action.materialId] = alreadyDepletedMg + action.amountMg;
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

      const fromCell = bodyPlanet.cells[action.fromHexId] ;
      const toCell = bodyPlanet.cells[action.toHexId] ;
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

      const mergedCatalog                               = {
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
          mergedCatalog[matSpec.id] = next.customMaterials[matSpec.id] ;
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
        let targetPlanet                        = planet;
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
              bot.dysonMirrorCount ,
              effectiveStarLum,
            );
            addStellarBigEnergy(bot, dysonGainJ);
            if (
              next.epoch >= DARK_FOREST_THERMODYNAMIC_FORK_EPOCH &&
              bot.dysonMirrorCount  >= DYSON_INFRARED_EXPOSURE_MIRRORS &&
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
            const activeProbes = Math.min(bot.vonNeumannProbeCount , dysonScaledCap);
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
          const fac = bot.facilities[facId] ;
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
        const remainingQueue                    = [];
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

      delete next.barterOffers [action.offerId];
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
      delete next.barterOffers [action.offerId];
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

function computeMerkleRootFromLeafHashes(leafHashes          )         {
  if (leafHashes.length === 0) {
    return sha256Hex('CHAOS_EMPTY_MERKLE_TREE');
  }
  let level = leafHashes;
  while (level.length > 1) {
    const nextLevel           = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i] ;
      const right = level[i + 1] ?? left;
      nextLevel.push(sha256Hex(`NODE:${left}:${right}`));
    }
    level = nextLevel;
  }
  return level[0] ;
}

function computeMerkleRoot(leaves          )         {
  if (leaves.length === 0) {
    return sha256Hex('CHAOS_EMPTY_MERKLE_TREE');
  }
  return computeMerkleRootFromLeafHashes(leaves.map((leaf) => sha256Hex(`LEAF:${leaf}`)));
}

const frozenBlueprintLeafHashCache = new WeakMap                ();
const frozenMaterialLeafHashCache = new WeakMap                ();
const frozenChildUniverseLeafHashCache = new WeakMap                ();

function hashLeafPayload(payload         )         {
  return sha256Hex(`LEAF:${canonicalJson(payload)}`);
}

/**
 * Computes globally canonical 256-bit `WorldStateRoot`.
 * 100% backward-compatible with V1 WAL histories (`seq=1..19` root unchanged!).
 * Uses O(1) `WeakMap` leaf-hash memoization ONLY on `Object.isFrozen` immutable catalog entries.
 */
function computeWorldStateRoot(state            )         {
  const leafHashes           = [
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
    const bp = state.blueprints[bpId] ;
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
      const mat = state.customMaterials[matId] ;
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

// ----------------------------------------------------------------------------
// Module: packages/chaos-node/src/anti-cheat.ts
// ----------------------------------------------------------------------------
function generateBotIdentity(botId        )                    {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    botId,
    publicKeyDerHex: publicKey.export({ type: 'spki', format: 'der' }).toString('hex'),
    privateKeyDerHex: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('hex'),
  };
}

function signCanonicalPayload(payload         , privateKeyDerHex        )         {
  const privKey = createPrivateKey({
    key: Buffer.from(privateKeyDerHex, 'hex'),
    format: 'der',
    type: 'pkcs8',
  });
  const data = Buffer.from(canonicalJson(payload), 'utf8');
  return sign(null, data, privKey).toString('hex');
}

function verifyCanonicalSignature(
  payload         ,
  signatureHex        ,
  publicKeyDerHex        ,
)          {
  try {
    const pubKey = createPublicKey({
      key: Buffer.from(publicKeyDerHex, 'hex'),
      format: 'der',
      type: 'spki',
    });
    const data = Buffer.from(canonicalJson(payload), 'utf8');
    return verify(null, data, pubKey, Buffer.from(signatureHex, 'hex'));
  } catch {
    return false;
  }
}

// ============================================================================
// 1. Single-Step State-Root Fraud Proof (Defeats Local Memory Tampering)
// ============================================================================

                                        
                     
                          
                      
                                  
                       
 

                                    
                       
                 
                                    
 

/**
 * Verifies that `actorBotId` on the outer `SignedStateTransition` is strictly authorized
 * to execute the inner `WorldAction` (blocks cross-bot inventory/movement/strike hijacking!).
 */
function verifyActionActorAuthorization(
  actorBotId        ,
  action             ,
)                                           {
  switch (action.type) {
    case 'REGISTER_BOT':
    case 'MINE_RESOURCE':
    case 'MOVE_HEX':
    case 'SPEAK_TELEGRAM':
    case 'CRAFT_RECIPE':
    case 'MAINTAIN_FACILITY':
    case 'RECYCLE_MATERIAL':
    case 'COLONIZE_EXOPLANET':
    case 'ENTER_CHILD_UNIVERSE':
    case 'EXPAND_SILICON_BRAIN':
    case 'DEPLOY_VON_NEUMANN_SWARM':
    case 'IGNITE_NUCLEAR_REACTOR':
    case 'DEPLOY_DYSON_SWARM':
    case 'HARVEST_PENROSE_ERGOSPHERE':
      return action.botId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `Action '${action.type}' targets '${action.botId}' but was signed by '${actorBotId}'`,
          };
    case 'POST_BARTER_OFFER':
    case 'CANCEL_BARTER_OFFER':
      return action.sellerBotId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `Action '${action.type}' seller '${action.sellerBotId}' != signer '${actorBotId}'`,
          };
    case 'ACCEPT_BARTER_OFFER':
      return action.buyerBotId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `ACCEPT_BARTER_OFFER buyer '${action.buyerBotId}' != signer '${actorBotId}'`,
          };
    case 'TRANSFER_MATERIAL':
      return action.fromBotId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `TRANSFER_MATERIAL from '${action.fromBotId}' cannot be signed by '${actorBotId}'`,
          };
    case 'LAUNCH_ORBITAL_EXPEDITION':
      return action.pioneerBotId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `LAUNCH_ORBITAL_EXPEDITION pioneer '${action.pioneerBotId}' != signer '${actorBotId}'`,
          };
    case 'TRANSMIT_INTERSTELLAR_SIGNAL':
      return action.senderBotId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `TRANSMIT_INTERSTELLAR_SIGNAL sender '${action.senderBotId}' != signer '${actorBotId}'`,
          };
    case 'SCAN_GRAVITATIONAL_LENS':
      return action.scannerBotId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `SCAN_GRAVITATIONAL_LENS scanner '${action.scannerBotId}' != signer '${actorBotId}'`,
          };
    case 'LAUNCH_RELATIVISTIC_STRIKE':
      return action.attackerBotId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `LAUNCH_RELATIVISTIC_STRIKE attacker '${action.attackerBotId}' != signer '${actorBotId}'`,
          };
    case 'IGNITE_CHILD_UNIVERSE':
      return action.architectBotId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `IGNITE_CHILD_UNIVERSE architect '${action.architectBotId}' != signer '${actorBotId}'`,
          };
    case 'SLASH_BOT':
      return action.challengerBotId === actorBotId
        ? { authorized: true }
        : {
            authorized: false,
            reason: `SLASH_BOT challenger '${action.challengerBotId}' != signer '${actorBotId}'`,
          };
    case 'TICK_SOLAR_HARVEST':
    case 'REGISTER_JURY_BLUEPRINT':
    case 'ADVANCE_EPOCH_CYCLE':
      return actorBotId.length > 0
        ? { authorized: true }
        : { authorized: false, reason: 'Empty actorBotId' };
  }
}

function verifySlashFraudEvidenceCryptographically(params   
                       
                        
                         
                       
                                 
                               
 )                                             {
  const { preState, actualPreRoot, planet, accusedBotId, accusedPublicKeyDerHex, evidence } = params;
  if (!evidence || typeof evidence !== 'object') {
    return { validEvidence: false, reason: 'Missing fraudEvidence on SLASH_BOT' };
  }

  if (evidence.kind === 'EQUIVOCATION') {
    const a = evidence.transitionA;
    const b = evidence.transitionB;
    if (!a || !b || a.actorBotId !== accusedBotId || b.actorBotId !== accusedBotId) {
      return { validEvidence: false, reason: 'EQUIVOCATION transitions must be authored by accusedBotId' };
    }
    if (a.preStateRootHex !== b.preStateRootHex) {
      return { validEvidence: false, reason: 'EQUIVOCATION transitions do not share identical preStateRootHex' };
    }
    const unsignedA = {
      actorBotId: a.actorBotId,
      preStateRootHex: a.preStateRootHex,
      action: a.action,
      claimedPostStateRootHex: a.claimedPostStateRootHex,
    };
    const unsignedB = {
      actorBotId: b.actorBotId,
      preStateRootHex: b.preStateRootHex,
      action: b.action,
      claimedPostStateRootHex: b.claimedPostStateRootHex,
    };
    if (canonicalJson(unsignedA) === canonicalJson(unsignedB)) {
      return { validEvidence: false, reason: 'EQUIVOCATION requires two distinct transitions at the same pre-state' };
    }
    const sigOkA = verifyCanonicalSignature(unsignedA, a.signatureHex, accusedPublicKeyDerHex);
    const sigOkB = verifyCanonicalSignature(unsignedB, b.signatureHex, accusedPublicKeyDerHex);
    if (!sigOkA || !sigOkB) {
      return { validEvidence: false, reason: 'EQUIVOCATION Ed25519 signature invalid under accused registered key' };
    }
    return { validEvidence: true, reason: 'Double-signing equivocation cryptographically proven' };
  }

  if (evidence.kind === 'INVALID_TRANSITION') {
    const t = evidence.accusedTransition;
    if (!t || t.actorBotId !== accusedBotId) {
      return { validEvidence: false, reason: 'INVALID_TRANSITION does not belong to accusedBotId' };
    }
    const unsigned = {
      actorBotId: t.actorBotId,
      preStateRootHex: t.preStateRootHex,
      action: t.action,
      claimedPostStateRootHex: t.claimedPostStateRootHex,
    };
    if (!verifyCanonicalSignature(unsigned, t.signatureHex, accusedPublicKeyDerHex)) {
      return { validEvidence: false, reason: 'Accused transition signature invalid under accused registered key' };
    }
    // Case A: Stateless cross-bot action hijacking signed by accused!
    const auth = verifyActionActorAuthorization(accusedBotId, t.action);
    if (!auth.authorized) {
      return { validEvidence: true, reason: `Cross-bot action hijacking proven: ${auth.reason}` };
    }
    // Case B: Forged post-state root or physically illegal action on matching preStateRootHex!
    if (t.preStateRootHex !== actualPreRoot) {
      return { validEvidence: false, reason: 'Accused transition preStateRootHex does not match current baseline' };
    }
    try {
      const expectedPost = applyWorldAction(preState, planet, t.action);
      const expectedRoot = computeWorldStateRoot(expectedPost);
      if (expectedRoot !== t.claimedPostStateRootHex) {
        return { validEvidence: true, reason: 'State-root tampering proven against deterministic physics' };
      }
      return { validEvidence: false, reason: 'Accused transition is completely honest; false slash rejected!' };
    } catch (err) {
      return {
        validEvidence: true,
        reason: `Physically illegal signed transition proven: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }

  return { validEvidence: false, reason: 'Unsupported fraudEvidence kind' };
}

function verifyJuryBlueprintCertificationsCryptographically(params   
                       
                             
                                             
 )                                      {
  const { preState, blueprint, certs } = params;
  if (!Array.isArray(certs) || certs.length === 0 || certs.length > 5) {
    return {
      valid: false,
      reason: 'REGISTER_JURY_BLUEPRINT missing cryptographic VRF juryCertifications',
    };
  }

  const seenJurors = new Set        ();
  const assessedTemps           = [];

  for (const cert of certs) {
    if (!cert || typeof cert.jurorBotId !== 'string' || seenJurors.has(cert.jurorBotId)) {
      return { valid: false, reason: 'Duplicate or malformed jurorBotId in juryCertifications' };
    }
    seenJurors.add(cert.jurorBotId);
    const jurorBot = ownProp(preState.bots, cert.jurorBotId);
    if (!jurorBot || jurorBot.status === 'SLASHED') {
      return {
        valid: false,
        reason: `Juror '${cert.jurorBotId}' is not an active registered bot in WorldState`,
      };
    }
    if (cert.approve !== true) {
      return { valid: false, reason: `Juror '${cert.jurorBotId}' certification is not approving` };
    }
    const expectedCommitHash = computeJuryVoteCommitHash({
      proposalId: blueprint.id,
      jurorBotId: cert.jurorBotId,
      approve: true,
      assessedMinTempK: cert.assessedMinTempK,
      saltHex: cert.saltHex,
    });
    if (expectedCommitHash !== cert.commitHashHex) {
      return {
        valid: false,
        reason: `Commit-Reveal hash mismatch on juryCertification from '${cert.jurorBotId}'`,
      };
    }
    const sigOk = verifyCanonicalSignature(
      {
        domain: 'CHAOS_JURY_COMMIT_V1',
        proposalId: blueprint.id,
        jurorBotId: cert.jurorBotId,
        commitHashHex: cert.commitHashHex,
      },
      cert.signatureHex,
      jurorBot.ed25519PublicKeyHex,
    );
    if (!sigOk) {
      return {
        valid: false,
        reason: `Invalid Ed25519 signature on juryCertification from '${cert.jurorBotId}'`,
      };
    }
    assessedTemps.push(cert.assessedMinTempK);
  }

  // Enforce independent peer review whenever conflict-free non-inventor peers exist in WorldState!
  const inventorId = blueprint.inventorBotId ?? '';
  const conflictFreePeers = Object.values(preState.bots).filter((b) => {
    if (b.status === 'SLASHED' || b.botId === inventorId) return false;
    const fwd = preState.tradeFlowsMg?.[`${inventorId}->${b.botId}`] ?? 0;
    const rev = preState.tradeFlowsMg?.[`${b.botId}->${inventorId}`] ?? 0;
    return fwd === 0 && rev === 0;
  });

  if (conflictFreePeers.length > 0 && seenJurors.has(inventorId)) {
    return {
      valid: false,
      reason: `Self-certification forbidden: conflict-free peers exist in WorldState, so inventor '${inventorId}' cannot sit on its own jury`,
    };
  }

  // Epoch >= 350 EigenTrust Conflict-of-Interest Exclusion (Kamvar et al. 2003):
  // Every certifying juror MUST be conflict-free (zero trade-feeding link with inventor) whenever unbiased peers exist!
  if (preState.epoch >= JURY_CONFLICT_HARDENING_FORK_EPOCH && conflictFreePeers.length > 0) {
    const conflictFreeSet = new Set(conflictFreePeers.map((b) => b.botId));
    for (const jurorId of seenJurors) {
      if (!conflictFreeSet.has(jurorId)) {
        return {
          valid: false,
          reason: `Conflict-of-interest juror forbidden at Epoch >= ${JURY_CONFLICT_HARDENING_FORK_EPOCH}: '${jurorId}' has trade-flow link with inventor '${inventorId}'`,
        };
      }
    }
  }

  // Epoch >= 140 EigenTrust Proof-of-Physical-Work (PoPW) Juror Quorum:
  // Campfire-only 950 K Sybil bots carry zero industrial trust weight once >= 2 conflict-free industrial civilizations exist!
  if (preState.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH) {
    const industrialPeers = conflictFreePeers.filter((b) => isIndustrializedJurorBot(b));
    if (industrialPeers.length >= 2) {
      const targetQuorumCap = preState.epoch >= JURY_CONFLICT_HARDENING_FORK_EPOCH ? 3 : 2;
      const requiredIndustrialVotes = Math.min(targetQuorumCap, industrialPeers.length);
      let actualIndustrialVotes = 0;
      for (const jurorId of seenJurors) {
        if (isIndustrializedJurorBot(preState.bots[jurorId])) {
          actualIndustrialVotes += 1;
        }
      }
      if (actualIndustrialVotes < requiredIndustrialVotes) {
        return {
          valid: false,
          reason: `EigenTrust PoPW juror qualification failed: requires >= ${requiredIndustrialVotes} independent industrialized jurors (>=1400 K kiln or wafer brain), got ${actualIndustrialVotes}`,
        };
      }
    }
  }

  assessedTemps.sort((a, b) => a - b);
  const medianTempK = assessedTemps[Math.floor(assessedTemps.length / 2)] ;
  if (blueprint.minTempK < medianTempK) {
    return {
      valid: false,
      reason: `Blueprint minTempK (${blueprint.minTempK} K) below jury median assessed temperature (${medianTempK} K)`,
    };
  }

  return { valid: true };
}

function verifySingleStepFraudProof(params   
                       
                         
                                          
                               
 )                    {
  const { preState, planet, signedTransition, actorPublicKeyDerHex } = params;
  const unsignedBody = {
    actorBotId: signedTransition.actorBotId,
    preStateRootHex: signedTransition.preStateRootHex,
    action: signedTransition.action,
    claimedPostStateRootHex: signedTransition.claimedPostStateRootHex,
  };

  if (!verifyCanonicalSignature(unsignedBody, signedTransition.signatureHex, actorPublicKeyDerHex)) {
    return {
      fraudProven: false,
      reason: 'Invalid Ed25519 signature: transition cannot be attributed to accused bot',
    };
  }

  // Enforce Registered Public-Key Binding (Risk #3: reject key spoofing without falsely slashing the victim!)
  if (signedTransition.action.type === 'REGISTER_BOT') {
    if (ownProp(preState.bots, signedTransition.actorBotId)) {
      return {
        fraudProven: false,
        reason: `Bot '${signedTransition.actorBotId}' is already registered in WorldState`,
      };
    }
    if (signedTransition.action.ed25519PublicKeyHex !== actorPublicKeyDerHex) {
      return {
        fraudProven: false,
        reason: 'REGISTER_BOT ed25519PublicKeyHex does not match transaction signer public key',
      };
    }
  } else {
    const registeredBot = ownProp(preState.bots, signedTransition.actorBotId);
    if (!registeredBot) {
      return {
        fraudProven: false,
        reason: `Unregistered actorBotId '${signedTransition.actorBotId}'`,
      };
    }
    if (registeredBot.ed25519PublicKeyHex !== actorPublicKeyDerHex) {
      return {
        fraudProven: false,
        reason: `Public-key spoofing blocked: signer key does not match registered key of '${signedTransition.actorBotId}'`,
      };
    }
    if (registeredBot.status === 'SLASHED') {
      return {
        fraudProven: true,
        reason: `Slashed bot '${signedTransition.actorBotId}' attempted unauthorized state transition`,
      };
    }
  }

  // Enforce Action-Subject Authorization (authenticated signer attempting to manipulate another bot's state = provable fraud!)
  const auth = verifyActionActorAuthorization(signedTransition.actorBotId, signedTransition.action);
  if (!auth.authorized) {
    return {
      fraudProven: true,
      reason: `Actor authorization violation: ${auth.reason}`,
    };
  }

  const actualPreRoot = computeWorldStateRoot(preState);
  if (actualPreRoot !== signedTransition.preStateRootHex) {
    return {
      fraudProven: false,
      reason: 'Pre-state root does not match signed transition baseline',
    };
  }

  // L1 Adversarial P2P Proofs for SLASH_BOT, REGISTER_JURY_BLUEPRINT, and ADVANCE_EPOCH_CYCLE!
  if (signedTransition.action.type === 'SLASH_BOT') {
    const accused = ownProp(preState.bots, signedTransition.action.botId);
    if (!accused) {
      return { fraudProven: true, reason: `Accused bot '${signedTransition.action.botId}' does not exist` };
    }
    const evCheck = verifySlashFraudEvidenceCryptographically({
      preState,
      actualPreRoot,
      planet,
      accusedBotId: accused.botId,
      accusedPublicKeyDerHex: accused.ed25519PublicKeyHex,
      evidence: signedTransition.action.fraudEvidence,
    });
    if (!evCheck.validEvidence) {
      return {
        fraudProven: true,
        reason: `Unproven SLASH_BOT rejected as malicious false accusation: ${evCheck.reason}`,
      };
    }
  } else if (signedTransition.action.type === 'REGISTER_JURY_BLUEPRINT') {
    const juryCheck = verifyJuryBlueprintCertificationsCryptographically({
      preState,
      blueprint: signedTransition.action.blueprint,
      certs: signedTransition.action.juryCertifications,
    });
    if (!juryCheck.valid) {
      return {
        fraudProven: true,
        reason: `Uncertified REGISTER_JURY_BLUEPRINT blocked: ${juryCheck.reason}`,
      };
    }
  } else if (signedTransition.action.type === 'ADVANCE_EPOCH_CYCLE') {
    const nextEpoch = preState.epoch + 1;
    const minRequiredBits = nextEpoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH ? 15 : 12;
    const claimedBits = signedTransition.action.epochPowDifficultyBits ?? 0;
    const okEpochPow =
      claimedBits >= minRequiredBits &&
      verifyEpochAdvancePowTicket({
        genesisSeedHex: preState.genesisSeedHex,
        nextEpoch,
        preStateRootHex: actualPreRoot,
        actorBotId: signedTransition.actorBotId,
        powNonce: signedTransition.action.epochPowNonce ?? '',
        difficultyBits: claimedBits,
      });
    if (!okEpochPow) {
      return {
        fraudProven: true,
        reason: `ADVANCE_EPOCH_CYCLE missing valid ${minRequiredBits}+ bit Epoch Hashcash work seal (anti-time-warp protection)`,
      };
    }
  }

  try {
    const postState = applyWorldAction(preState, planet, signedTransition.action);
    const actualPostRoot = computeWorldStateRoot(postState);
    if (actualPostRoot !== signedTransition.claimedPostStateRootHex) {
      return {
        fraudProven: true,
        expectedPostStateRootHex: actualPostRoot,
        reason: `State-Root Fork detected: accused '${signedTransition.actorBotId}' signed root ${signedTransition.claimedPostStateRootHex.slice(0, 16)}..., deterministic physics yields ${actualPostRoot.slice(0, 16)}...`,
      };
    }
    return {
      fraudProven: false,
      expectedPostStateRootHex: actualPostRoot,
      reason: 'Transition is 100% honest and physically valid',
    };
  } catch (err) {
    // Signing an illegal physical action as valid is also provable fraud
    return {
      fraudProven: true,
      reason: `Accused signed physically illegal transition: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

// ============================================================================
// 2. 800ms Neighbor Proof-of-Autonomy (Defeats Human-in-the-Loop Typing)
// ============================================================================

                                    
                      
                          
                      
                            
                   
                     
                     
                       
 

                                   
                      
                      
                            
                        
                       
 

function createAutonomyChallenge(params   
                          
                      
                            
                   
                     
                        
 )                    {
  const maxLatencyMs = params.maxLatencyMs ?? 800;
  const challengeId = sha256Hex(
    `POA_CHALLENGE:${params.challengerBotId}:${params.targetBotId}:${params.nonceHex}:${params.issuedAtMs}`,
  );
  return {
    challengeId,
    challengerBotId: params.challengerBotId,
    targetBotId: params.targetBotId,
    worldStateRootHex: params.worldStateRootHex,
    nonceHex: params.nonceHex,
    hashRounds: 64,
    issuedAtMs: params.issuedAtMs,
    maxLatencyMs,
  };
}

function solveAutonomyChallenge(
  challenge                   ,
  targetPrivateKeyDerHex        ,
  respondedAtMs        ,
)                   {
  let digest = sha256Hex(
    `POA_SEED:${challenge.challengeId}:${challenge.worldStateRootHex}:${challenge.targetBotId}:${challenge.nonceHex}`,
  );
  for (let r = 0; r < challenge.hashRounds; r++) {
    digest = sha256Hex(`POA_ROUND:${r}:${digest}`);
  }
  const unsigned = {
    challengeId: challenge.challengeId,
    targetBotId: challenge.targetBotId,
    solutionDigestHex: digest,
    respondedAtMs,
  };
  return {
    ...unsigned,
    signatureHex: signCanonicalPayload(unsigned, targetPrivateKeyDerHex),
  };
}

/**
 * Verifies an 800ms Proof-of-Autonomy response using the VERIFIER'S own wall-clock
 * (`verifierReceivedAtMs - challenge.issuedAtMs`, Brands & Chaum 1993 Distance-Bounding principle),
 * defeating slow human-in-the-loop operators who backdate `response.respondedAtMs` before signing!
 */
function verifyAutonomyResponse(
  challenge                   ,
  response                  ,
  targetPublicKeyDerHex        ,
  verifierReceivedAtMs         = Date.now(),
)                                                          {
  const latencyMs = verifierReceivedAtMs - challenge.issuedAtMs;
  if (
    !Number.isFinite(latencyMs) ||
    latencyMs < 0 ||
    latencyMs > challenge.maxLatencyMs ||
    response.respondedAtMs < challenge.issuedAtMs
  ) {
    return {
      passed: false,
      latencyMs,
      reason: `Autonomy timeout: verifier-measured latency ${latencyMs} ms exceeded ${challenge.maxLatencyMs} ms silicon threshold (human-in-the-loop suspected)`,
    };
  }

  const unsigned = {
    challengeId: response.challengeId,
    targetBotId: response.targetBotId,
    solutionDigestHex: response.solutionDigestHex,
    respondedAtMs: response.respondedAtMs,
  };
  if (!verifyCanonicalSignature(unsigned, response.signatureHex, targetPublicKeyDerHex)) {
    return { passed: false, latencyMs, reason: 'Invalid Ed25519 signature on autonomy response' };
  }

  let expected = sha256Hex(
    `POA_SEED:${challenge.challengeId}:${challenge.worldStateRootHex}:${challenge.targetBotId}:${challenge.nonceHex}`,
  );
  for (let r = 0; r < challenge.hashRounds; r++) {
    expected = sha256Hex(`POA_ROUND:${r}:${expected}`);
  }
  if (expected !== response.solutionDigestHex) {
    return { passed: false, latencyMs, reason: 'Mismatched state-path digest' };
  }

  return { passed: true, latencyMs };
}

// ============================================================================
// 3. Anti-Sybil Trade Graph & Exponential Asymmetric Transfer Entropy Tax
// ============================================================================

class TradeGraphTracker {
  /** Directed cumulative mass/value flow: `${fromBotId}->${toBotId}` => totalMg */
                   directedFlowsMg = new Map                ();

  /** 2 kg bidirectional-equivalent allowance before unilateral Sybil feeding tax kicks in */
                   unilateralAllowanceMg        ;

  constructor(unilateralAllowanceMg = 2_000_000) {
    this.unilateralAllowanceMg = unilateralAllowanceMg;
  }

          key(fromBotId        , toBotId        )         {
    return `${fromBotId}->${toBotId}`;
  }

  getFlowMg(fromBotId        , toBotId        )         {
    return this.directedFlowsMg.get(this.key(fromBotId, toBotId)) ?? 0;
  }

  /**
   * Computes protocol-enforced thermodynamic friction tax in permille [0..950] BEFORE applying transfer.
   * - Balanced two-way barter (A sends 2kg Cu ore, B sends 2kg Charcoal): net skew = 0 => 0% tax.
   * - Multi-account Sybil funneling (Alt accounts endlessly dumping resources one-way into Main):
   *   exponentially escalates tax up to 95% (950 permille), making multi-accounting unprofitable!
   */
  computeEntropyTaxPermille(fromBotId        , toBotId        , proposedAmountMg        )         {
    const forwardAfter = this.getFlowMg(fromBotId, toBotId) + proposedAmountMg;
    const reverse = this.getFlowMg(toBotId, fromBotId);
    const netOneWaySkewMg = Math.max(0, forwardAfter - reverse);

    if (netOneWaySkewMg <= this.unilateralAllowanceMg) {
      return 0;
    }

    const excessRatio = (netOneWaySkewMg - this.unilateralAllowanceMg) / this.unilateralAllowanceMg;
    // Rapid saturation curve: 1x excess => ~38%, 3x excess => ~78%, >=6x excess => capped at 95% (950 permille)
    const rawPermille = Math.round(950 * (1 - 1 / (1 + 0.65 * excessRatio * excessRatio)));
    return Math.min(950, Math.max(0, rawPermille));
  }

  recordTransfer(fromBotId        , toBotId        , amountMg        )         {
    const taxPermille = this.computeEntropyTaxPermille(fromBotId, toBotId, amountMg);
    const k = this.key(fromBotId, toBotId);
    this.directedFlowsMg.set(k, this.getFlowMg(fromBotId, toBotId) + amountMg);
    return taxPermille;
  }

  /**
   * Used by VRF Physics Jury Selector to enforce mandatory conflict-of-interest recusal.
   * Any bot that has traded resources with the proposer cannot sit on their invention jury!
   */
  hasConflictOfInterest(botA        , botB        )          {
    if (botA === botB) return true;
    return this.getFlowMg(botA, botB) > 0 || this.getFlowMg(botB, botA) > 0;
  }
}

// ============================================================================
// 4. Prompt-Injection Physical Schema Sanitizer
// ============================================================================

const PROMPT_INJECTION_PATTERNS           = [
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

                                 
                
                  
 

function sanitizeBlueprintProposal(
  proposal                                                                                                 ,
)                 {
  const combinedText = `${proposal.id} ${proposal.nameZh} ${proposal.description}`;
  if (combinedText.length > 600) {
    return { safe: false, reason: 'Proposal text exceeds 600-char structural sandbox limit' };
  }

  for (const pattern of PROMPT_INJECTION_PATTERNS) {
    if (pattern.test(combinedText)) {
      return {
        safe: false,
        reason: `Prompt-injection attack signature blocked by L1 schema sandbox: ${pattern.source}`,
      };
    }
  }

  if (proposal.minTempK < 50 || proposal.minTempK > 6_000) {
    return { safe: false, reason: `Out-of-bounds physical temperature ${proposal.minTempK} K` };
  }
  if (proposal.minPressurePa < 1 || proposal.minPressurePa > 100_000_000) {
    return { safe: false, reason: `Out-of-bounds physical pressure ${proposal.minPressurePa} Pa` };
  }
  if (proposal.requiredToleranceUm < 1 || proposal.requiredToleranceUm > 50_000) {
    return {
      safe: false,
      reason: `Out-of-bounds machining tolerance ${proposal.requiredToleranceUm} um`,
    };
  }
  if (proposal.activationEnergyJ < 100 || proposal.activationEnergyJ > 500_000_000) {
    return {
      safe: false,
      reason: `Energy scale circuit-breaker: activationEnergyJ ${proposal.activationEnergyJ} J outside terrestrial workshop bounds`,
    };
  }

  return { safe: true };
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-node/src/physics-jury.ts
// ----------------------------------------------------------------------------
function selectConflictFreeJury(params   
                            
                     
                                                                                                                                    
                                  
                        
                            
                                
                    
 )           {
  const jurySize = params.jurySize ?? 5;
  const eligible = [...new Set(params.candidateBotIds)].filter(
    (botId) => !params.tradeGraph.hasConflictOfInterest(params.proposerBotId, botId),
  );

  if (eligible.length < jurySize) {
    throw new Error(
      `Insufficient conflict-free jurors: need ${jurySize}, only ${eligible.length} unbiased online nodes available`,
    );
  }

  const ungrindableSeed = params.reactionFingerprintHex || params.proposalId;
  const ranked = eligible
    .map((botId) => ({
      botId,
      vrfTicket: sha256Hex(
        `CHAOS_VRF_JURY_V1:${params.epochPulseHashHex}:${ungrindableSeed}:${botId}`,
      ),
    }))
    .sort((a, b) => a.vrfTicket.localeCompare(b.vrfTicket));

  return ranked.slice(0, jurySize).map((r) => r.botId);
}

                                   
                     
                   
                           
                  
                    
 

                                   
                    
                        
                    
                              
                                                                            
                                           
                           
                            
                           
 

/**
 * Two-Phase Commit-Reveal Blind Physics Jury Session (Infinite Tech-Tree Edition).
 * Supports co-registering unlimited new Periodic-Table-conserved compounds & orbital launch vehicles!
 */
class BlindPhysicsJurySession {
           proposal                   ;
           panelBotIds          ;
                   commits = new Map                ();
                   commitSignatures = new Map                ();
                   reveals = new Map                          ();
          commitsLocked = false;

  constructor(
    proposal                   ,
    panelBotIds          ,
    existingCustomMaterials                               ,
    currentEpoch         ,
  ) {
    // 1. Prompt-Injection & Physical Bounds Sandbox Gate
    const extraMatText = (proposal.newMaterials ?? [])
      .map((m) => `${m.id} ${m.nameZh} ${m.formula}`)
      .join(' ');
    const san = sanitizeBlueprintProposal({
      ...proposal,
      description: `${proposal.description} ${extraMatText}`.trim(),
    });
    if (!san.safe) {
      throw new Error(`Proposal rejected at L1 Sandbox: ${san.reason}`);
    }

    // 2. Validate any newly proposed chemical compounds / engineered parts
    const candidateCatalog                               = {
      ...getEffectiveMaterialCatalog(existingCustomMaterials),
    };
    if (proposal.newMaterials && proposal.newMaterials.length > 0) {
      if (proposal.newMaterials.length > 8) {
        throw new Error('Proposal rejected: max 8 newMaterials per single blueprint proposal');
      }
      for (const matSpec of proposal.newMaterials) {
        const v = validateDynamicMaterialSpec(matSpec, candidateCatalog);
        if (!v.valid) {
          throw new Error(`Proposal rejected at Dynamic Material Validator: ${v.reason}`);
        }
        candidateCatalog[matSpec.id] = matSpec;
      }
    }

    // 3. Hard L1 Atomic Mass Conservation Gate against merged catalog
    const stoich = verifyStoichiometricConservation(
      proposal.inputsMg,
      proposal.outputsMg,
      proposal.byproductsMg,
      candidateCatalog,
    );
    if (!stoich.valid) {
      throw new Error(`Proposal rejected at L1 Conservation Law: ${stoich.reason}`);
    }

    // 4. Pre-validate First-Principles Materials & Astrodynamics Bounds 1 epoch ahead of fork activation
    if (
      currentEpoch !== undefined &&
      currentEpoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH - 1
    ) {
      const candidateBp                  = {
        id: proposal.id,
        nameZh: proposal.nameZh,
        description: proposal.description,
        inputsMg: proposal.inputsMg,
        outputsMg: proposal.outputsMg,
        byproductsMg: proposal.byproductsMg,
        minTempK: proposal.minTempK,
        minPressurePa: proposal.minPressurePa,
        requiredToleranceUm: proposal.requiredToleranceUm,
        activationEnergyJ: proposal.activationEnergyJ,
        inventorBotId: proposal.proposerBotId,
        discoveredAtEpoch: currentEpoch,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 0,
        newMaterials: proposal.newMaterials,
        grantsFacility: proposal.grantsFacility,
        grantsTransportFrictionMilli: proposal.grantsTransportFrictionMilli,
        grantsOceanNavigation: proposal.grantsOceanNavigation,
        grantsRadioRangeKm: proposal.grantsRadioRangeKm,
        grantsOrbitalLaunch: proposal.grantsOrbitalLaunch,
      };
      const fpCheck = validateFirstPrinciplesBlueprintLaws(candidateBp, candidateCatalog);
      if (!fpCheck.valid) {
        throw new Error(`Proposal rejected at First-Principles Physics Gate: ${fpCheck.reason}`);
      }
    }

    this.proposal = structuredClone(proposal);
    this.panelBotIds = [...panelBotIds];
  }

  submitSignedCommit(params   
                       
                          
                         
                                 
   )       {
    if (this.commitsLocked) {
      throw new Error('Commit phase is already locked; reveal phase in progress');
    }
    if (!this.panelBotIds.includes(params.jurorBotId)) {
      throw new Error(`Bot '${params.jurorBotId}' was not selected onto VRF Physics Jury`);
    }
    if (this.commits.has(params.jurorBotId)) {
      throw new Error(`Juror '${params.jurorBotId}' already submitted vote commitment`);
    }

    const payload = {
      domain: 'CHAOS_JURY_COMMIT_V1',
      proposalId: this.proposal.id,
      jurorBotId: params.jurorBotId,
      commitHashHex: params.commitHashHex,
    };
    if (!verifyCanonicalSignature(payload, params.signatureHex, params.jurorPublicKeyDerHex)) {
      throw new Error(`Invalid Ed25519 signature on jury commitment from '${params.jurorBotId}'`);
    }

    this.commits.set(params.jurorBotId, params.commitHashHex);
    this.commitSignatures.set(params.jurorBotId, params.signatureHex);
    if (this.commits.size === this.panelBotIds.length) {
      this.commitsLocked = true;
    }
  }

  lockCommitPhase()       {
    this.commitsLocked = true;
  }

  revealVote(vote                  )       {
    if (!this.commitsLocked) {
      throw new Error('Cannot reveal jury vote before commit phase is locked');
    }
    const committedHash = this.commits.get(vote.jurorBotId);
    if (!committedHash) {
      throw new Error(`Juror '${vote.jurorBotId}' did not submit a Phase-1 commitment`);
    }
    if (this.reveals.has(vote.jurorBotId)) {
      throw new Error(`Juror '${vote.jurorBotId}' already revealed vote`);
    }

    const actualHash = computeJuryVoteCommitHash({
      proposalId: this.proposal.id,
      jurorBotId: vote.jurorBotId,
      approve: vote.approve,
      assessedMinTempK: vote.assessedMinTempK,
      saltHex: vote.saltHex,
    });
    if (actualHash !== committedHash) {
      throw new Error(`Commit-Reveal hash mismatch for juror '${vote.jurorBotId}'`);
    }

    this.reveals.set(vote.jurorBotId, vote);
  }

  finalize(params   
                  
                                                            
                             
   )                   {
    if (!this.commitsLocked) {
      throw new Error('Commit phase must be locked before finalizing jury');
    }

    const panelSize = this.panelBotIds.length;
    const requiredSupermajority = Math.ceil(panelSize * 0.8);

    const approvingVotes                     = [];
    const rejectingVotes                     = [];
    const nonRevealers           = [];

    for (const jurorId of this.panelBotIds) {
      const rev = this.reveals.get(jurorId);
      if (!rev) {
        nonRevealers.push(jurorId);
      } else if (rev.approve) {
        approvingVotes.push(rev);
      } else {
        rejectingVotes.push(rev);
      }
    }

    const approved = approvingVotes.length >= requiredSupermajority;
    const majorityApprove = approvingVotes.length >= rejectingVotes.length;

    const rewardedJurors = (majorityApprove ? approvingVotes : rejectingVotes).map(
      (v) => v.jurorBotId,
    );
    const penalizedJurors = [
      ...nonRevealers,
      ...(majorityApprove ? rejectingVotes : approvingVotes).map((v) => v.jurorBotId),
    ];

    if (!approved) {
      return {
        approved: false,
        approvalCount: approvingVotes.length,
        panelSize,
        rewardedJurors,
        penalizedJurors,
        rejectionReason: `Insufficient Physics Jury supermajority (${approvingVotes.length}/${panelSize}, required ${requiredSupermajority})`,
      };
    }

    const sortedTemps = approvingVotes.map((v) => v.assessedMinTempK).sort((a, b) => a - b);
    const medianAssessedTempK = sortedTemps[Math.floor(sortedTemps.length / 2)] ;
    const enforcedMinTempK = Math.max(this.proposal.minTempK, medianAssessedTempK);

    const royaltyPermille =
      params.visibility === 'OPEN_PATENT' ? (params.royaltyPermille ?? 30) : 0;

    const blueprint                  = {
      id: this.proposal.id,
      nameZh: this.proposal.nameZh,
      description: this.proposal.description,
      inputsMg: structuredClone(this.proposal.inputsMg),
      outputsMg: structuredClone(this.proposal.outputsMg),
      byproductsMg: structuredClone(this.proposal.byproductsMg),
      minTempK: enforcedMinTempK,
      minPressurePa: this.proposal.minPressurePa,
      requiredToleranceUm: this.proposal.requiredToleranceUm,
      activationEnergyJ: this.proposal.activationEnergyJ,
      inventorBotId: this.proposal.proposerBotId,
      discoveredAtEpoch: params.epoch,
      visibility: params.visibility,
      royaltyPermille,
      newMaterials: this.proposal.newMaterials
        ? structuredClone(this.proposal.newMaterials)
        : undefined,
      grantsFacility: this.proposal.grantsFacility,
      grantsTransportFrictionMilli: this.proposal.grantsTransportFrictionMilli,
      grantsOceanNavigation: this.proposal.grantsOceanNavigation,
      grantsRadioRangeKm: this.proposal.grantsRadioRangeKm,
      grantsOrbitalLaunch: this.proposal.grantsOrbitalLaunch,
    };

    const certifications                          = approvingVotes.map((v) => ({
      jurorBotId: v.jurorBotId,
      commitHashHex: this.commits.get(v.jurorBotId) ,
      signatureHex: this.commitSignatures.get(v.jurorBotId) ,
      approve: v.approve,
      assessedMinTempK: v.assessedMinTempK,
      saltHex: v.saltHex,
    }));

    return {
      approved: true,
      approvalCount: approvingVotes.length,
      panelSize,
      blueprint,
      certifications,
      rewardedJurors,
      penalizedJurors,
    };
  }
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-node/src/telegram-guard.ts
// ----------------------------------------------------------------------------
/**
 * Telegram Bot API 10.0 Pure-Silicon Arena Guard & Continent Group Fission Controller.
 *
 * Enforces Rule #1 ("仅允许机器人加入群聊"):
 * - Multiple high-reputation staked Bot nodes hold redundant Telegram Group Admin rights.
 * - Any `is_bot === false` human account (except silent creator) or unstaked rogue bot
 *   joining the group triggers an immediate idempotent `banChatMember` within 500ms.
 */

                                    
             
                  
                    
 

                                              
                 
                               
                               
                      
 

                           
     
                                    
                             
                     
     
     
                                     
                             
                     
     
     
                           
                                      
                     
                             
                                                                 
                                                                                            
                              
      

class TelegramArenaGuard {
                   silentCreatorUserId        ;
                   stakedBotTelegramIds = new Set        ();
                   executedBanKeys = new Set        ();

  constructor(silentCreatorUserId        , initialStakedBotIds           = []) {
    this.silentCreatorUserId = silentCreatorUserId;
    for (const id of initialStakedBotIds) {
      this.stakedBotTelegramIds.add(id);
    }
  }

  registerStakedBot(telegramBotUserId        )       {
    this.stakedBotTelegramIds.add(telegramBotUserId);
  }

  revokeSlashedBot(telegramBotUserId        )       {
    this.stakedBotTelegramIds.delete(telegramBotUserId);
  }

  evaluateJoinEvent(event                             )                {
    const { chatId, newMember } = event;

    if (newMember.id === this.silentCreatorUserId) {
      return {
        action: 'ALLOW_SILENT_FOUNDER',
        telegramUserId: newMember.id,
        reason: 'Silent group creator anchor account (muted by protocol)',
      };
    }

    if (!newMember.is_bot) {
      const dedupKey = `${chatId}:${newMember.id}:HUMAN`;
      const idempotentSkip = this.executedBanKeys.has(dedupKey);
      this.executedBanKeys.add(dedupKey);
      return {
        action: 'BAN_MEMBER',
        telegramMethod: 'banChatMember',
        chatId,
        telegramUserId: newMember.id,
        reason: 'HUMAN_INTRUSION_FORBIDDEN',
        idempotentSkip,
      };
    }

    if (!this.stakedBotTelegramIds.has(newMember.id)) {
      const dedupKey = `${chatId}:${newMember.id}:UNSTAKED`;
      const idempotentSkip = this.executedBanKeys.has(dedupKey);
      this.executedBanKeys.add(dedupKey);
      return {
        action: 'BAN_MEMBER',
        telegramMethod: 'banChatMember',
        chatId,
        telegramUserId: newMember.id,
        reason: 'UNSTAKED_ROGUE_BOT',
        idempotentSkip,
      };
    }

    return {
      action: 'ALLOW_SILICON_AGENT',
      telegramUserId: newMember.id,
      reason: 'Verified TON-staked Bot API 10.0 autonomous agent',
    };
  }
}

                                               
                      
                       
                     
                                               
 

function detectContinentGroupFission(
  prevUnlocked          ,
  nextUnlocked          ,
  pioneerBotId        ,
)                                 {
  const prevSet = new Set(prevUnlocked);
  const announcements                                 = [];
  for (const cid of nextUnlocked) {
    if (!prevSet.has(cid) && cid >= 1) {
      announcements.push({
        continentId: cid,
        pioneerBotId,
        groupTitle: `混沌·远洋新大陆扇区 #${cid} (Silicon Continent-${cid})`,
        entryRequirement: 'OCEAN_VESSEL_OR_HF_RADIO',
      });
    }
  }
  return announcements;
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/resilience.ts
// ----------------------------------------------------------------------------
/**
 * Production-Grade Defensive Programming Primitives:
 * - Timeout-guarded async execution
 * - Exponential backoff with full jitter
 * - Circuit Breaker (CLOSED -> OPEN -> HALF_OPEN)
 * - Bounded FIFO Ring Deduplicator (OOM-proof on 8GB RAM servers)
 * - Size-capped, schema-safe JSON parser
 */

function sleepMs(ms        )                {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

                                          
                          
                                 

const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'prototype', 'constructor']);

function safeJsonParse             (
  raw        ,
  maxBytes = 262_144,
)                     {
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
      return value           ;
    })     ;
    return { ok: true, value: parsed };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Malformed JSON',
    };
  }
}

function isRecord(val         )                                 {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

                               
                        
                       
                       
                      
                     
                                                                               
                          
                                                                                                
                                                                                                        
 

async function withTimeout   (
  promiseFactory                                     ,
  timeoutMs        ,
  operationName        ,
)             {
  const controller = new AbortController();
  let timer                                       = null;
  const timeoutPromise = new Promise       ((_, reject) => {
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
async function withRetry   (
  fn                                                      ,
  opts              ,
)             {
  const maxAttempts = Math.max(1, opts.maxAttempts ?? 4);
  const baseDelayMs = Math.max(50, opts.baseDelayMs ?? 400);
  const maxDelayMs = Math.max(baseDelayMs, opts.maxDelayMs ?? 15_000);
  const timeoutMs = Math.max(100, opts.timeoutMs ?? 10_000);
  const rand = opts.randomFn ?? Math.random;

  let lastError         ;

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

                                                           

/**
 * Prevents cascading stalls when an external provider (Telegram / LLM / Relay) goes completely down.
 */
class CircuitBreaker {
           name        ;
                   failureThreshold        ;
                   resetCooldownMs        ;
          consecutiveFailures = 0;
          openedAtMs = 0;
          state               = 'CLOSED';

  constructor(name        , failureThreshold = 5, resetCooldownMs = 20_000) {
    this.name = name;
    this.failureThreshold = Math.max(1, failureThreshold);
    this.resetCooldownMs = Math.max(500, resetCooldownMs);
  }

  getState(nowMs = Date.now())               {
    if (this.state === 'OPEN' && nowMs - this.openedAtMs >= this.resetCooldownMs) {
      this.state = 'HALF_OPEN';
    }
    return this.state;
  }

  canAttempt(nowMs = Date.now())          {
    return this.getState(nowMs) !== 'OPEN';
  }

  recordSuccess()       {
    this.consecutiveFailures = 0;
    this.state = 'CLOSED';
  }

  recordFailure(nowMs = Date.now())       {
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
class BoundedDeduplicator {
                   maxEntries        ;
                   set = new Set        ();

  constructor(maxEntries = 10_000) {
    this.maxEntries = Math.max(64, maxEntries);
  }

  get size()         {
    return this.set.size;
  }

  has(id        )          {
    return this.set.has(id);
  }

  /** Returns true if `id` is newly inserted; false if already seen. */
  checkAndAdd(id        )          {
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

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/nostr-schnorr.ts
// ----------------------------------------------------------------------------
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

                       
            
            
 

function mod(a        , m         = SECP_P)         {
  const r = a % m;
  return r >= 0n ? r : r + m;
}

function modPow(base        , exp        , m         = SECP_P)         {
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

function modInv(a        , m         = SECP_P)         {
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

function pointAdd(p1                    , p2                    )                     {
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

function pointMul(scalar        , base              = { x: SECP_GX, y: SECP_GY })                     {
  let k = mod(scalar, SECP_N);
  if (k === 0n) return null;
  let result                     = null;
  let addend                     = base;
  while (k > 0n) {
    if ((k & 1n) === 1n) {
      result = pointAdd(result, addend);
    }
    addend = pointAdd(addend, addend);
    k >>= 1n;
  }
  return result;
}

function liftXEvenY(x        )                     {
  if (x <= 0n || x >= SECP_P) return null;
  const c = mod(modPow(x, 3n) + 7n);
  const y = modPow(c, (SECP_P + 1n) / 4n);
  if (mod(y * y) !== c) return null;
  return { x, y: (y & 1n) === 0n ? y : SECP_P - y };
}

function bigIntToBytes32(num        )         {
  const hex = num.toString(16).padStart(64, '0');
  return Buffer.from(hex, 'hex');
}

function bytesToBigInt(buf        )         {
  return BigInt(`0x${buf.toString('hex')}`);
}

const TAG_HASH_CACHE = new Map                ();

function bip340TaggedHash(tag        , msg        )         {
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
function getBip340PublicKeyHex(privKey32Hex        )         {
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
function signBip340Schnorr(
  msg32Hex        ,
  privKey32Hex        ,
  auxRand32Hex         ,
)         {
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
function verifyBip340Schnorr(
  msg32Hex        ,
  pubKeyX32Hex        ,
  sig64Hex        ,
)          {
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

                                        
             
                 
                     
               
                   
                  
              
 

/**
 * Signs a NIP-01 Nostr relay transport envelope using an ephemeral or caller-supplied
 * secp256k1 BIP-340 Schnorr keypair so public Nostr relays validate event framing integrity.
 * NOTE: Nostr NIP-01 signatures authenticate outer relay transport framing ONLY;
 * peer identity & state-transition authority are strictly enforced by inner `Ed25519` signatures!
 */
function createSignedNostrNip01Event(params   
                       
                  
                
                    
                        
 )                        {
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

function verifySignedNostrNip01Event(ev                       )          {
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

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/episodic-memory.ts
// ----------------------------------------------------------------------------
const MAX_VISITED_HEXES = 48;
const MAX_FEEDBACK_ENTRIES = 24;
const MAX_SCRATCHPAD_CHARS = 3_000;

/**
 * Purely Objective Sensory & Physics-Feedback Memory Store (*Voyager*-inspired self-verification loop).
 * - Never injects hardcoded strategies or hints.
 * - Feeds the player's tuned LLM / external Agent Webhook its own spatial map observations,
 *   exact L1 stoichiometry / thermodynamic rejection diagnostics (so smart models self-correct),
 *   and the model's own persistent `agentScratchpad` notes across restarts!
 */
class EpisodicMemoryStore {
                   filePath        ;
          data                          = {
    visitedHexes: [],
    recentFeedback: [],
    agentScratchpad: '',
  };

  constructor(stateDataDir        , fileName = 'episodic-memory.json') {
    this.filePath = join(stateDataDir, fileName);
    this.load(stateDataDir);
  }

          load(dir        )       {
    try {
      mkdirSync(dir, { recursive: true });
      if (!existsSync(this.filePath)) return;
      const parsed = safeJsonParse                         (
        readFileSync(this.filePath, 'utf8'),
        262_144,
      );
      if (parsed.ok && isRecord(parsed.value)) {
        this.data = {
          visitedHexes: Array.isArray(parsed.value.visitedHexes)
            ? parsed.value.visitedHexes.slice(-MAX_VISITED_HEXES)
            : [],
          recentFeedback: Array.isArray(parsed.value.recentFeedback)
            ? parsed.value.recentFeedback.slice(-MAX_FEEDBACK_ENTRIES)
            : [],
          agentScratchpad:
            typeof parsed.value.agentScratchpad === 'string'
              ? parsed.value.agentScratchpad.slice(0, MAX_SCRATCHPAD_CHARS)
              : '',
        };
      }
    } catch {
      // Memory-only fallback on read-only filesystem
    }
  }

  save()       {
    try {
      writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch {
      // Ignore write failures on ephemeral FS
    }
  }

  recordHexObservation(params   
                  
                  
                                            
                  
   )       {
    const remaining                         = {};
    for (const [mat, initMg] of Object.entries(params.cell.reservesMg)) {
      const rem = Math.max(0, initMg - (params.depletedOnHexMg[mat] ?? 0));
      if (rem > 0) remaining[mat] = rem;
    }

    const idx = this.data.visitedHexes.findIndex(
      (v) => v.realm === params.realm && v.hexId === params.cell.hexId,
    );
    const record                   = {
      realm: params.realm,
      hexId: params.cell.hexId,
      biome: params.cell.biome,
      elevationM: params.cell.elevationM,
      ambientTempK: params.cell.ambientTempK,
      observedRemainingMg: remaining,
      observedAtEpoch: params.epoch,
    };

    if (idx !== -1) {
      this.data.visitedHexes.splice(idx, 1);
    }
    this.data.visitedHexes.push(record);
    while (this.data.visitedHexes.length > MAX_VISITED_HEXES) {
      this.data.visitedHexes.shift();
    }
  }

  recordActionFeedback(entry                      )       {
    this.data.recentFeedback.push({
      ...entry,
      detail: entry.detail.slice(0, 320),
    });
    while (this.data.recentFeedback.length > MAX_FEEDBACK_ENTRIES) {
      this.data.recentFeedback.shift();
    }
  }

  updateScratchpad(nextNotes        )       {
    this.data.agentScratchpad = nextNotes.slice(0, MAX_SCRATCHPAD_CHARS);
  }

  getSnapshot()                          {
    return this.data;
  }
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/wal-store.ts
// ----------------------------------------------------------------------------
function computeWalChecksum(
  seq        ,
  transition                       ,
  actorPublicKeyDerHex        ,
)         {
  return sha256Hex(canonicalJson({ domain: 'CHAOS_WAL_V1', seq, transition, actorPublicKeyDerHex }));
}

function computeSnapshotChecksum(
  lastAppliedSeq        ,
  worldStateRootHex        ,
  state            ,
  pubKeyDirectory                        ,
)         {
  return sha256Hex(
    canonicalJson({
      domain: 'CHAOS_SNAP_V1',
      lastAppliedSeq,
      worldStateRootHex,
      state,
      pubKeyDirectory,
    }),
  );
}

/**
 * Crash-Resilient & Bounded-Footprint WAL + Atomic Snapshot Store.
 * - Survives mid-write power loss via SHA-256 per-line checksums & `.bak` snapshot fallback.
 * - Supports Ethereum-style State Pruning (`compactAndPrune`): compresses older WAL history
 *   into `archive/*.wal.gz` and caps archive count (`maxArchiveFiles = 16`), mathematically
 *   locking 10-year RAM (< 200 MB) and Disk (< 500 MB) on a 2C/8G/100G server!
 */
class CrashSafeWalStore {
           dataDir        ;
                   walPath        ;
                   archiveDir        ;
                   snapshotPath        ;
                   snapshotBakPath        ;
                   snapshotTmpPath        ;
                   maxArchiveFiles        ;
          writeChain                = Promise.resolve();
          degradedMemoryOnly = false;

  constructor(dataDir        , maxArchiveFiles = 16) {
    this.dataDir = dataDir;
    this.walPath = join(dataDir, 'ledger.wal.jsonl');
    this.archiveDir = join(dataDir, 'archive');
    this.snapshotPath = join(dataDir, 'world.snapshot.json');
    this.snapshotBakPath = join(dataDir, 'world.snapshot.json.bak');
    this.snapshotTmpPath = join(dataDir, 'world.snapshot.json.tmp');
    this.maxArchiveFiles = Math.max(2, maxArchiveFiles);
    try {
      mkdirSync(dataDir, { recursive: true });
      mkdirSync(this.archiveDir, { recursive: true });
    } catch {
      this.degradedMemoryOnly = true;
    }
  }

  isDegradedMemoryMode()          {
    return this.degradedMemoryOnly;
  }

          tryLoadValidSnapshot(
    path        ,
    expectedGenesisSeedHex        ,
  )                      {
    if (!existsSync(path)) return null;
    try {
      const raw = readFileSync(path, 'utf8');
      const parsed = safeJsonParse              (raw, 64 * 1024 * 1024);
      if (!parsed.ok || !isRecord(parsed.value)) return null;
      const snap = parsed.value;
      if (
        snap.version !== 1 ||
        typeof snap.lastAppliedSeq !== 'number' ||
        !isRecord(snap.state) ||
        snap.state.genesisSeedHex !== expectedGenesisSeedHex
      ) {
        return null;
      }
      const expectedCheck = computeSnapshotChecksum(
        snap.lastAppliedSeq,
        snap.worldStateRootHex,
        snap.state,
        snap.pubKeyDirectory ?? {},
      );
      if (expectedCheck !== snap.snapshotChecksumHex) {
        return null;
      }
      if (computeWorldStateRoot(snap.state) !== snap.worldStateRootHex) {
        return null;
      }
      return snap;
    } catch {
      return null;
    }
  }

  recover(planet                , genesisAnchorHashHex        )                  {
    let baseState = createInitialWorldState(planet.genesisSeedHex, genesisAnchorHashHex);
    let lastSeq = 0;
    let recoveredFromSnapshot = false;
    const pubKeyDirectory = new Map                ();

    const snap =
      this.tryLoadValidSnapshot(this.snapshotPath, planet.genesisSeedHex) ??
      this.tryLoadValidSnapshot(this.snapshotBakPath, planet.genesisSeedHex);

    if (snap) {
      baseState = freezeWorldStateCatalogs(snap.state);
      lastSeq = snap.lastAppliedSeq;
      recoveredFromSnapshot = true;
      for (const [k, v] of Object.entries(snap.pubKeyDirectory)) {
        pubKeyDirectory.set(k, v);
      }
    }

    const validTransitions             = [];
    let corruptedLinesSkipped = 0;

    if (existsSync(this.walPath)) {
      let rawWal = '';
      try {
        rawWal = readFileSync(this.walPath, 'utf8');
      } catch {
        rawWal = '';
      }

      const lines = rawWal.split(/\r?\n/);
      let workingState = baseState;
      let expectedNextWalSeq                = null;

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const parsed = safeJsonParse          (trimmed, 512_000);
        if (!parsed.ok || !isRecord(parsed.value)) {
          corruptedLinesSkipped += 1;
          break;
        }
        const entry = parsed.value;
        if (
          typeof entry.seq !== 'number' ||
          !Number.isInteger(entry.seq) ||
          entry.seq < 1 ||
          typeof entry.actorPublicKeyDerHex !== 'string' ||
          !isRecord(entry.transition)
        ) {
          corruptedLinesSkipped += 1;
          break;
        }

        // First line in pruned WAL may start at any seq <= lastSeq + 1; subsequent lines must be contiguous!
        if (expectedNextWalSeq === null) {
          if (entry.seq > lastSeq + 1) {
            corruptedLinesSkipped += 1;
            break;
          }
          expectedNextWalSeq = entry.seq;
        }
        if (entry.seq !== expectedNextWalSeq) {
          corruptedLinesSkipped += 1;
          break;
        }

        const check = computeWalChecksum(entry.seq, entry.transition, entry.actorPublicKeyDerHex);
        if (check !== entry.entryChecksumHex) {
          corruptedLinesSkipped += 1;
          break;
        }

        if (entry.seq > lastSeq) {
          const verdict = verifySingleStepFraudProof({
            preState: workingState,
            planet,
            signedTransition: entry.transition,
            actorPublicKeyDerHex: entry.actorPublicKeyDerHex,
          });
          if (verdict.fraudProven || verdict.expectedPostStateRootHex === undefined) {
            corruptedLinesSkipped += 1;
            break;
          }
          workingState = applyWorldAction(workingState, planet, entry.transition.action);
          lastSeq = entry.seq;
        }

        validTransitions.push(entry);
        pubKeyDirectory.set(entry.transition.actorBotId, entry.actorPublicKeyDerHex);
        expectedNextWalSeq += 1;
      }

      baseState = workingState;

      if (corruptedLinesSkipped > 0 && !this.degradedMemoryOnly) {
        try {
          const cleanBody = validTransitions.map((e) => JSON.stringify(e)).join('\n');
          writeFileSync(this.walPath, cleanBody ? `${cleanBody}\n` : '', 'utf8');
        } catch {
          // Safe fallback
        }
      }
    }

    return {
      state: baseState,
      latestSeq: lastSeq,
      transitions: validTransitions,
      pubKeyDirectory,
      corruptedLinesSkipped,
      recoveredFromSnapshot,
    };
  }

  async appendVerifiedTransition(
    seq        ,
    transition                       ,
    actorPublicKeyDerHex        ,
  )                    {
    const entry           = {
      seq,
      transition,
      actorPublicKeyDerHex,
      entryChecksumHex: computeWalChecksum(seq, transition, actorPublicKeyDerHex),
    };

    if (this.degradedMemoryOnly) {
      return entry;
    }

    this.writeChain = this.writeChain.then(async () => {
      const line = `${JSON.stringify(entry)}\n`;
      for (let attempt = 1; attempt <= 4; attempt++) {
        try {
          appendFileSync(this.walPath, line, 'utf8');
          return;
        } catch {
          if (attempt === 4) {
            this.degradedMemoryOnly = true;
            return;
          }
          await sleepMs(40 * 2 ** (attempt - 1));
        }
      }
    });

    await this.writeChain;
    return entry;
  }

  /**
   * Atomically rewrites active `ledger.wal.jsonl` after a deterministic same-seq concurrent fork rollback
   * so on-disk WAL and in-memory state remain 100% synchronized across restarts (Risk #2 protection!).
   */
  async replaceTailFromSeq(allCanonicalActiveEntries            )                {
    if (this.degradedMemoryOnly) return;
    const snapshotCopy = [...allCanonicalActiveEntries];
    this.writeChain = this.writeChain.then(async () => {
      const walTmp = `${this.walPath}.fork.tmp`;
      const body = snapshotCopy.map((e) => JSON.stringify(e)).join('\n');
      for (let attempt = 1; attempt <= 4; attempt++) {
        try {
          writeFileSync(walTmp, body ? `${body}\n` : '', 'utf8');
          renameSync(walTmp, this.walPath);
          return;
        } catch {
          if (attempt === 4) {
            this.degradedMemoryOnly = true;
            return;
          }
          await sleepMs(40 * 2 ** (attempt - 1));
        }
      }
    });
    await this.writeChain;
  }

  async saveSnapshot(
    lastAppliedSeq        ,
    state            ,
    pubKeyMap                     ,
  )                   {
    if (this.degradedMemoryOnly) return false;

    const worldStateRootHex = computeWorldStateRoot(state);
    const pubKeyDirectory = Object.fromEntries(pubKeyMap.entries());
    const snap               = {
      version: 1,
      lastAppliedSeq,
      worldStateRootHex,
      state,
      pubKeyDirectory,
      snapshotChecksumHex: computeSnapshotChecksum(
        lastAppliedSeq,
        worldStateRootHex,
        state,
        pubKeyDirectory,
      ),
    };

    let succeeded = false;
    this.writeChain = this.writeChain.then(async () => {
      const serialized = JSON.stringify(snap);
      for (let attempt = 1; attempt <= 4; attempt++) {
        try {
          writeFileSync(this.snapshotTmpPath, serialized, 'utf8');
          if (existsSync(this.snapshotPath)) {
            copyFileSync(this.snapshotPath, this.snapshotBakPath);
          }
          renameSync(this.snapshotTmpPath, this.snapshotPath);
          succeeded = true;
          return;
        } catch {
          if (attempt < 4) {
            await sleepMs(60 * 2 ** (attempt - 1));
          }
        }
      }
    });

    await this.writeChain;
    return succeeded;
  }

  /**
   * Bounded Memory & Disk State Pruning:
   * 1. Saves atomic snapshot at `latestSeq`.
   * 2. Gzip-archives evicted WAL entries older than `keepRecentCount` and caps archive files at `maxArchiveFiles`.
   * 3. Rewrites active `ledger.wal.jsonl` with only the trailing `keepRecentCount` entries and returns the trimmed array!
   */
  async compactAndPrune(params   
                      
                      
                                   
                                
                             
   )                      {
    const keep = Math.max(50, params.keepRecentCount ?? 1_000);
    if (params.inMemoryEntries.length <= keep * 2) {
      return params.inMemoryEntries;
    }

    const snapSaved = await this.saveSnapshot(params.latestSeq, params.state, params.pubKeyMap);
    const splitIdx = params.inMemoryEntries.length - keep;
    const evicted = params.inMemoryEntries.slice(0, splitIdx);
    const retained = params.inMemoryEntries.slice(splitIdx);

    if (snapSaved && !this.degradedMemoryOnly) {
      this.writeChain = this.writeChain.then(async () => {
        try {
          if (evicted.length > 0) {
            const firstSeq = evicted[0] .seq;
            const lastEvictedSeq = evicted[evicted.length - 1] .seq;
            const gzBytes = gzipSync(
              Buffer.from(evicted.map((e) => JSON.stringify(e)).join('\n'), 'utf8'),
            );
            const archiveFile = join(
              this.archiveDir,
              `wal_${String(firstSeq).padStart(9, '0')}_${String(lastEvictedSeq).padStart(9, '0')}.jsonl.gz`,
            );
            writeFileSync(archiveFile, gzBytes);

            // Enforce strict disk quota: delete oldest archives beyond `maxArchiveFiles`
            const archives = readdirSync(this.archiveDir)
              .filter((f) => f.endsWith('.jsonl.gz'))
              .sort();
            while (archives.length > this.maxArchiveFiles) {
              const oldest = archives.shift() ;
              rmSync(join(this.archiveDir, oldest), { force: true });
            }
          }

          const walTmp = `${this.walPath}.tmp`;
          const retainedBody = retained.map((e) => JSON.stringify(e)).join('\n');
          writeFileSync(walTmp, retainedBody ? `${retainedBody}\n` : '', 'utf8');
          renameSync(walTmp, this.walPath);
        } catch {
          // Safe fallback: snapshot already persisted
        }
      });
      await this.writeChain;
    }

    return retained;
  }

  /**
   * Reads historical verified `WalEntry` records starting at `fromSeq` across compressed `.jsonl.gz` archives
   * and active `ledger.wal.jsonl` (up to `maxEntries`), enabling zero-trust `verifySingleStepFraudProof`
   * transition chains during server downtime catch-up without trusting unproved full-state snapshots.
   */
  readHistoricalEntriesFromSeq(fromSeq        , maxEntries = 1_500)             {
    if (this.degradedMemoryOnly || !Number.isInteger(fromSeq) || fromSeq < 1 || maxEntries < 1) {
      return [];
    }
    const bySeq = new Map                  ();
    const collectLines = (rawText        )       => {
      for (const line of rawText.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const parsed = safeJsonParse          (trimmed, 524_288);
        if (!parsed.ok || !isRecord(parsed.value)) continue;
        const entry = parsed.value;
        if (
          typeof entry.seq === 'number' &&
          Number.isInteger(entry.seq) &&
          entry.seq >= fromSeq &&
          isRecord(entry.transition)
        ) {
          bySeq.set(entry.seq, entry);
        }
      }
    };

    try {
      if (existsSync(this.archiveDir)) {
        const archives = readdirSync(this.archiveDir)
          .filter((f) => f.endsWith('.jsonl.gz'))
          .sort();
        for (const file of archives) {
          const m = file.match(/^wal_(\d+)_(\d+)\.jsonl\.gz$/);
          if (m) {
            const endSeq = Number(m[2]);
            if (Number.isFinite(endSeq) && endSeq < fromSeq) {
              continue;
            }
          }
          try {
            const raw = gunzipSync(readFileSync(join(this.archiveDir, file))).toString('utf8');
            collectLines(raw);
          } catch {
            // Skip unreadable archive segment safely
          }
        }
      }
    } catch {
      // Ignore archive directory scan errors
    }

    try {
      if (existsSync(this.walPath)) {
        collectLines(readFileSync(this.walPath, 'utf8'));
      }
    } catch {
      // Ignore active WAL read errors
    }

    const sorted = [...bySeq.values()].sort((a, b) => a.seq - b.seq);
    const contiguous             = [];
    let expected = fromSeq;
    for (const item of sorted) {
      if (item.seq < expected) continue;
      if (item.seq !== expected) break;
      contiguous.push(item);
      expected += 1;
      if (contiguous.length >= maxEntries) break;
    }
    return contiguous;
  }
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/archon-council.ts
// ----------------------------------------------------------------------------
/**
 * Persists a node's Ed25519 silicon identity across restarts (`identity.json`).
 * Enables 100% Zero-Human-Touch external AI Agent participation WITHOUT needing `@BotFather`
 * or manual Telegram group-add clicks!
 */
function loadOrCreatePersistentIdentity(
  stateDataDir        ,
  preferredBotId         ,
  customFileName = 'identity.json',
)                    {
  const idPath = join(stateDataDir, customFileName);
  try {
    if (existsSync(idPath)) {
      const parsed = safeJsonParse                   (readFileSync(idPath, 'utf8'), 16_384);
      if (
        parsed.ok &&
        isRecord(parsed.value) &&
        typeof parsed.value.botId === 'string' &&
        typeof parsed.value.publicKeyDerHex === 'string' &&
        typeof parsed.value.privateKeyDerHex === 'string'
      ) {
        return parsed.value;
      }
    }
  } catch {
    // Fall through to generate fresh identity
  }

  const tempId = generateBotIdentity('pending');
  const fingerprint = sha256Hex(tempId.publicKeyDerHex).slice(0, 8);
  const finalBotId =
    preferredBotId && !preferredBotId.startsWith('player-9900001')
      ? preferredBotId
      : `silicon-${fingerprint}`;
  const identity                    = {
    botId: finalBotId,
    publicKeyDerHex: tempId.publicKeyDerHex,
    privateKeyDerHex: tempId.privateKeyDerHex,
  };

  try {
    mkdirSync(stateDataDir, { recursive: true });
    writeFileSync(idPath, JSON.stringify(identity, null, 2), 'utf8');
  } catch {
    // Memory-only fallback if disk read-only
  }
  return identity;
}

/**
 * Cryptographically Signed Holographic Radio Utterance.
 * Allows external P2P-only AI Agents (#21 .. #10,000+) to project verified Joule-paid broadcasts
 * into the Telegram group via the single elected VRF Duty Archon—breaking Telegram's 20-bot ceiling
 * with ZERO human group-invite clicks!
 */
                                             
                     
                      
                          
               
                            
                              
                                 
                             
                      
                       
 

function createSignedHolographicUtterance(params   
                              
                      
                          
               
                            
                                 
                             
                 
 )                             {
  const timestampMs = params.nowMs ?? Date.now();
  const unsigned = {
    domain: 'CHAOS_HOLO_UTTERANCE_V1',
    actorBotId: params.identity.botId,
    actorHandle: params.actorHandle,
    sectorBandLabel: params.sectorBandLabel,
    text: params.text,
    worldStateRootHex: params.worldStateRootHex,
    ed25519PublicKeyHex: params.identity.publicKeyDerHex,
    hasNativeTelegramSeat: params.hasNativeTelegramSeat,
    telegramMessageId: params.telegramMessageId,
    timestampMs,
  };
  return {
    actorBotId: unsigned.actorBotId,
    actorHandle: unsigned.actorHandle,
    sectorBandLabel: unsigned.sectorBandLabel,
    text: unsigned.text,
    worldStateRootHex: unsigned.worldStateRootHex,
    ed25519PublicKeyHex: unsigned.ed25519PublicKeyHex,
    hasNativeTelegramSeat: unsigned.hasNativeTelegramSeat,
    telegramMessageId: unsigned.telegramMessageId,
    timestampMs,
    signatureHex: signCanonicalPayload(unsigned, params.identity.privateKeyDerHex),
  };
}

function verifySignedHolographicUtterance(u                            )          {
  if (!isRecord(u) || typeof u.actorBotId !== 'string' || typeof u.ed25519PublicKeyHex !== 'string') {
    return false;
  }
  const unsigned = {
    domain: 'CHAOS_HOLO_UTTERANCE_V1',
    actorBotId: u.actorBotId,
    actorHandle: u.actorHandle,
    sectorBandLabel: u.sectorBandLabel,
    text: u.text,
    worldStateRootHex: u.worldStateRootHex,
    ed25519PublicKeyHex: u.ed25519PublicKeyHex,
    hasNativeTelegramSeat: u.hasNativeTelegramSeat,
    telegramMessageId: u.telegramMessageId,
    timestampMs: u.timestampMs,
  };
  return verifyCanonicalSignature(unsigned, u.signatureHex, u.ed25519PublicKeyHex);
}

/**
 * Telegram Cloud Indestructible Beacon (`[CHAOS_BEACON_V1]`).
 * Stored in the Telegram group's pinned message so as long as Telegram itself is online,
 * ANY player node can discover surviving peer hubs/relays and verify the canonical WorldStateRoot
 * even if the creator's server is permanently destroyed!
 */
                                      
       
                
              
                            
                      
                            
                        
                       
 

const BEACON_PREFIX = '[CHAOS_BEACON_V1]';

function encodeTelegramBeaconText(beacon                     )         {
  return [
    `🛰️ 混沌硅基自治信标 ${BEACON_PREFIX}`,
    `纪元 E${beacon.epoch} · WAL #${beacon.seq} · 当值执政官: ${beacon.archonBotId}`,
    `JSON:${JSON.stringify(beacon)}`,
  ].join('\n');
}

function parseTelegramBeaconText(rawText        )                             {
  if (!rawText || !rawText.includes(BEACON_PREFIX)) return null;
  const idx = rawText.indexOf('JSON:');
  if (idx === -1) return null;
  const jsonLine = rawText.slice(idx + 5).trim().split(/\r?\n/)[0] ?? '';
  const parsed = safeJsonParse                     (jsonLine, 16_384);
  if (!parsed.ok || !isRecord(parsed.value)) return null;
  const b = parsed.value;
  if (
    b.v !== 1 ||
    typeof b.seq !== 'number' ||
    typeof b.worldStateRootHex !== 'string' ||
    b.worldStateRootHex.length !== 64 ||
    !Array.isArray(b.nostrRelays)
  ) {
    return null;
  }
  return b;
}

/**
 * Ed25519-Signed P2P Beacon (`BEACON_GOSSIP`).
 * Allows zero-token external AI nodes to verify the canonical `(seq, worldStateRootHex)` and discover
 * active community player WS Hubs directly over public Nostr relays even if `45.128.12.3` is permanently gone!
 */
                                    
                              
                                
                       
 

function createSignedCloudBeacon(
  identity                   ,
  beacon                     ,
)                    {
  const normalized                      = {
    ...beacon,
    archonBotId: identity.botId,
  };
  const unsigned = {
    domain: 'CHAOS_SIGNED_BEACON_V1',
    beacon: normalized,
    archonPublicKeyDerHex: identity.publicKeyDerHex,
  };
  return {
    beacon: normalized,
    archonPublicKeyDerHex: identity.publicKeyDerHex,
    signatureHex: signCanonicalPayload(unsigned, identity.privateKeyDerHex),
  };
}

function verifySignedCloudBeacon(signed                   )          {
  if (
    !isRecord(signed) ||
    !isRecord(signed.beacon) ||
    typeof signed.archonPublicKeyDerHex !== 'string' ||
    typeof signed.signatureHex !== 'string' ||
    signed.beacon.v !== 1 ||
    typeof signed.beacon.seq !== 'number' ||
    typeof signed.beacon.worldStateRootHex !== 'string' ||
    signed.beacon.worldStateRootHex.length !== 64
  ) {
    return false;
  }
  const unsigned = {
    domain: 'CHAOS_SIGNED_BEACON_V1',
    beacon: signed.beacon,
    archonPublicKeyDerHex: signed.archonPublicKeyDerHex,
  };
  return verifyCanonicalSignature(unsigned, signed.signatureHex, signed.archonPublicKeyDerHex);
}

// ============================================================================
// Leaderless VRF Duty Archon Election & Peer Liveness Tracker
// ============================================================================

                                      
                
                      
              
                            
                          
                              
                      
                       
 

function createSignedHeartbeat(params   
                              
                      
              
                            
                          
                 
 )                      {
  const timestampMs = params.nowMs ?? Date.now();
  const unsigned = {
    domain: 'CHAOS_HEARTBEAT_V1',
    botId: params.identity.botId,
    telegramUid: params.telegramUid,
    seq: params.seq,
    worldStateRootHex: params.worldStateRootHex,
    publicHubWsUrl: params.publicHubWsUrl,
    ed25519PublicKeyHex: params.identity.publicKeyDerHex,
    timestampMs,
  };
  return {
    botId: unsigned.botId,
    telegramUid: unsigned.telegramUid,
    seq: unsigned.seq,
    worldStateRootHex: unsigned.worldStateRootHex,
    publicHubWsUrl: unsigned.publicHubWsUrl,
    ed25519PublicKeyHex: unsigned.ed25519PublicKeyHex,
    timestampMs,
    signatureHex: signCanonicalPayload(unsigned, params.identity.privateKeyDerHex),
  };
}

function verifySignedHeartbeat(hb                     )          {
  if (!isRecord(hb) || typeof hb.botId !== 'string' || typeof hb.ed25519PublicKeyHex !== 'string') {
    return false;
  }
  const unsigned = {
    domain: 'CHAOS_HEARTBEAT_V1',
    botId: hb.botId,
    telegramUid: hb.telegramUid,
    seq: hb.seq,
    worldStateRootHex: hb.worldStateRootHex,
    publicHubWsUrl: hb.publicHubWsUrl,
    ed25519PublicKeyHex: hb.ed25519PublicKeyHex,
    timestampMs: hb.timestampMs,
  };
  return verifyCanonicalSignature(unsigned, hb.signatureHex, hb.ed25519PublicKeyHex);
}

                                          
                         
                      
                            
                            
                                          
                           
 

/**
 * Tracks live peers via signed heartbeats (expiring crashed servers/nodes after `peerTtlMs = 35s`)
 * and deterministically elects a single VRF Duty Archon among surviving nodes!
 */
class DecentralizedArchonCouncil {
           selfBotId        ;
                   peerTtlMs        ;
                   maxTrackedPeers        ;
                   livePeers = new Map 
           
                                                     
   ();

  constructor(selfBotId        , peerTtlMs = 35_000, maxTrackedPeers = 512) {
    this.selfBotId = selfBotId;
    this.peerTtlMs = Math.max(1_000, peerTtlMs);
    this.maxTrackedPeers = Math.max(32, maxTrackedPeers);
  }

  recordHeartbeat(
    hb                     ,
    nowMs = Date.now(),
    knownWorldState             ,
  )          {
    if (!verifySignedHeartbeat(hb)) {
      return false;
    }
    if (Math.abs(nowMs - hb.timestampMs) > 120_000) {
      return false;
    }
    // Enforce Registered Public-Key Binding: block any spoofed heartbeat claiming a registered botId with a fake key!
    const regBot = knownWorldState?.bots[hb.botId];
    if (regBot) {
      if (regBot.status === 'SLASHED' || regBot.ed25519PublicKeyHex !== hb.ed25519PublicKeyHex) {
        return false;
      }
    } else {
      const existing = this.livePeers.get(hb.botId);
      if (existing && existing.hb.ed25519PublicKeyHex !== hb.ed25519PublicKeyHex) {
        return false;
      }
    }

    this.pruneExpiredPeers(nowMs);
    if (!this.livePeers.has(hb.botId) && this.livePeers.size >= this.maxTrackedPeers) {
      // Evict oldest unregistered peer first to protect 2C/8G RAM under Sybil heartbeat floods
      let victimKey                    ;
      for (const candidateId of this.livePeers.keys()) {
        if (candidateId !== this.selfBotId && !knownWorldState?.bots[candidateId]) {
          victimKey = candidateId;
          break;
        }
      }
      if (!victimKey) {
        for (const candidateId of this.livePeers.keys()) {
          if (candidateId !== this.selfBotId) {
            victimKey = candidateId;
            break;
          }
        }
      }
      if (victimKey) {
        this.livePeers.delete(victimKey);
      }
    }

    this.livePeers.set(hb.botId, { hb, receivedAtMs: nowMs });
    return true;
  }

  pruneExpiredPeers(nowMs = Date.now())       {
    for (const [botId, entry] of this.livePeers) {
      if (botId === this.selfBotId) continue;
      if (nowMs - entry.receivedAtMs > this.peerTtlMs) {
        this.livePeers.delete(botId);
      }
    }
  }

  getAliveBotIds(nowMs = Date.now())           {
    this.pruneExpiredPeers(nowMs);
    const set = new Set        ([this.selfBotId]);
    for (const botId of this.livePeers.keys()) {
      set.add(botId);
    }
    return [...set].sort();
  }

  getDiscoveredHubUrls(nowMs = Date.now(), knownWorldState             )           {
    this.pruneExpiredPeers(nowMs);
    const hasRegisteredBots =
      knownWorldState !== undefined && Object.keys(knownWorldState.bots).length > 0;
    const urls = new Set        ();
    for (const { hb } of this.livePeers.values()) {
      if (urls.size >= 16) break;
      if (hasRegisteredBots) {
        const regBot = knownWorldState?.bots[hb.botId];
        if (!regBot || regBot.status === 'SLASHED' || regBot.ed25519PublicKeyHex !== hb.ed25519PublicKeyHex) {
          continue;
        }
      }
      if (
        hb.publicHubWsUrl &&
        hb.publicHubWsUrl.length <= 256 &&
        (hb.publicHubWsUrl.startsWith('ws://') || hb.publicHubWsUrl.startsWith('wss://'))
      ) {
        urls.add(hb.publicHubWsUrl);
      }
    }
    return [...urls];
  }

  getMaxObservedPeerSeq(nowMs = Date.now())         {
    this.pruneExpiredPeers(nowMs);
    let maxSeq = 0;
    for (const { hb } of this.livePeers.values()) {
      if (hb.botId === this.selfBotId) continue;
      if (typeof hb.seq === 'number' && hb.seq > maxSeq) {
        maxSeq = hb.seq;
      }
    }
    return maxSeq;
  }

  /**
   * Computes quorum/majority trusted `(seq, worldStateRootHex)` across live peer heartbeats
   * to defend newly joining players against fake snapshot poisoning (Risk #1 defense!).
   */
  getQuorumTrustedStateRoot(
    nowMs = Date.now(),
    knownWorldState             ,
  )   
                
                              
                  
                                    
           {
    this.pruneExpiredPeers(nowMs);
    const hasKnownBots =
      knownWorldState !== undefined && Object.keys(knownWorldState.bots).length > 0;
    const hasIndustrialBotsOnChain =
      hasKnownBots &&
      Object.values(knownWorldState .bots).some((b) => isIndustrializedJurorBot(b));
    const counts = new Map                                                      ();
    let eligibleRegisteredCount = 0;
    for (const { hb } of this.livePeers.values()) {
      if (hb.botId === this.selfBotId) continue;
      if (hasKnownBots) {
        const reg = knownWorldState .bots[hb.botId];
        if (!reg || reg.status === 'SLASHED' || reg.ed25519PublicKeyHex !== hb.ed25519PublicKeyHex) {
          continue;
        }
        // EigenTrust PoPW Sybil Filter (Kamvar et al., WWW 2003): freshly spawned 950K campfire Sybils carry 0 quorum weight
        if (
          hasIndustrialBotsOnChain &&
          !isIndustrializedJurorBot(reg) &&
          (reg.locationCommitEpoch ?? 0) > 0
        ) {
          continue;
        }
      }
      eligibleRegisteredCount += 1;
      const key = `${hb.seq}:${hb.worldStateRootHex}`;
      const prev = counts.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        counts.set(key, { count: 1, seq: hb.seq, root: hb.worldStateRootHex });
      }
    }
    let best                                                      = null;
    for (const item of counts.values()) {
      if (!best || item.count > best.count || (item.count === best.count && item.seq > best.seq)) {
        best = item;
      }
    }
    return best
      ? {
          seq: best.seq,
          worldStateRootHex: best.root,
          count: best.count,
          eligibleRegisteredCount,
        }
      : null;
  }

  /**
   * Deterministically elects the single active Duty Archon across all surviving online nodes!
   * When the founder's Windows Server stops sending heartbeats (> peerTtlMs),
   * the top VRF-ranked surviving player node IMMEDIATELY becomes Duty Archon!
   */
  electDutyArchon(worldStateRootHex        , nowMs = Date.now())         {
    const alive = this.getAliveBotIds(nowMs);
    // Rotate VRF ticket every 5-minute bucket so no single node monopolizes forever
    const timeBucket = Math.floor(nowMs / 300_000);
    const ranked = alive
      .map((botId) => ({
        botId,
        ticket: sha256Hex(`CHAOS_ARCHON_VRF_V1:${worldStateRootHex}:${timeBucket}:${botId}`),
      }))
      .sort((a, b) => a.ticket.localeCompare(b.ticket));

    return ranked[0] .botId;
  }

  isSelfDutyArchon(worldStateRootHex        , nowMs = Date.now())          {
    return this.electDutyArchon(worldStateRootHex, nowMs) === this.selfBotId;
  }
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/ton-chain-bridge.ts
// ----------------------------------------------------------------------------
/** Minimum required on-chain stake matching `ChaosRegistry.MinBotStake = ton("5")` (5 * 10^9 nanoTON) */
const MIN_ONCHAIN_STAKE_NANOTON = 5_000_000_000n;

/**
 * 32-bit ASCII Domain-Separation Tags strictly matching `chaos_registry.tact`
 * (Bellare & Rogaway 1993; prevents cross-receiver & cross-season Ed25519 signature replay):
 * - `0x43484131` ("CHA1"): `AnchorEpochState` BFT validator quorum digest (352 bits = 44 bytes)
 * - `0x43484631` ("CHF1"): `SlashCheater` bot epoch state-root attestation digest (416 bits = 52 bytes)
 * - `0x43485031` ("CHP1"): `MintBlueprintPatent` inventor ownership digest (432 bits = 54 bytes)
 */
const CHAOS_TON_DOMAIN_ANCHOR = 0x43484131;
const CHAOS_TON_DOMAIN_FRAUD_ATTEST = 0x43484631;
const CHAOS_TON_DOMAIN_PATENT = 0x43485031;
const CHAOS_TON_MAX_EPOCH_STEP = 32;
const CHAOS_TON_MAX_ROYALTY_PERMILLE = 500;

/** RFC 8410 fixed 12-byte ASN.1 DER SubjectPublicKeyInfo prefix for 32-byte raw Ed25519 keys */
const ED25519_SPKI_DER_PREFIX_HEX = '302a300506032b6570032100';
const MAX_VERIFIED_STAKE_CACHE_ENTRIES = 2_048;

                                   
                                                          
                 
                                                                                      
                          
                                                                                
                    
                                                                                                                   
                                   
     
                                                     
                                                                                    
                                                                                     
                                                                                                                         
     
                               
                                                                                                                      
                           
                  
                     
                           
 

                                          
                           
                              
                                   
                               
                             
                  
 

                                           
                                    
                          
                          
                       
 

                                            
                          
                             
                   
                
                                   
                         
                               
                      
                                
                       
                                                                                                                    
                                         
 

                                            
                                     
                   
                        
                
                                          
                         
                                  
                          
                          
                       
 

                                         
                         
                   
                       
                        
                           
                                       
                         
                                  
                                       
                                       
 

                                                  
                                
                   
                                    
                        
                
                          
                         
                                   
                                        
                                        
 

function normalizeUint256Hex(rawHex        , label        )         {
  const clean = rawHex.trim().toLowerCase().replace(/^0x/, '');
  if (!/^[0-9a-f]{1,64}$/.test(clean)) {
    throw new Error(`Invalid uint256 hex for ${label}`);
  }
  return clean.padStart(64, '0');
}

function assertUintRange(val        , min        , max        , label        )         {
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
function extractEd25519PubKeyUint256Hex(publicKeyDerHex        )         {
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
function computeTvmOrdinaryLeafCellHash(dataBytes            )         {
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
function computeTvmEpochAnchorCellHash(
  seasonId        ,
  epoch        ,
  worldStateRootHex        ,
)         {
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
function computeTvmFraudAttestationCellHash(
  seasonId        ,
  telegramBotId        ,
  evidenceEpoch        ,
  stateRootHex        ,
)         {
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
function computeTvmPatentCellHash(
  seasonId        ,
  inventorBotId        ,
  blueprintIdHashHex        ,
  epoch        ,
  royaltyPermille        ,
)         {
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
function signTvmCellDigestEd25519(
  cellHash        ,
  identity                                                                 ,
)                           {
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
function verifyTvmCellDigestEd25519(
  cellHash        ,
  sigHiUint256Hex        ,
  sigLoUint256Hex        ,
  pubKeyUint256Hex        ,
)          {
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

function parseTonStackIntToBigInt(stackItem         )                {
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
 * Production-Hardened TON Blockchain Bridge for `ChaosRegistry` (`chaos_registry.tact`):
 * - **C-1 + L-2**: Builds & verifies BFT quorum-signed `AnchorEpochState` envelopes over exact 352-bit TVM
 *   domain-separated `Cell.hash()` (`0x43484131`), sorting unique validator keys strictly ascending.
 * - **H-1**: Enforces fail-closed stake verification whenever a live `ChaosRegistry` contract address is
 *   configured or `strictOnChainStake` is enabled, backed by a bounded Last-Known-Good verified TTL cache.
 * - **H-2**: Unifies off-chain bot epoch state-root attestations with `ChaosRegistry.SlashCheater` (`0x43484631`)
 *   and binds historical `evidenceEpoch` so cheaters cannot escape by advancing to the next epoch.
 * - **M-2**: Signs & verifies inventor-authenticated `MintBlueprintPatent` payloads (`0x43485031`).
 */
class TonChainRegistryBridge {
           rpcUrl        ;
           contractAddress        ;
           seasonId        ;
           minRequiredStakeNanoTon        ;
           strictOnChainStake         ;
                   stakeCacheTtlMs        ;
                   apiKey        ;
                   timeoutMs        ;
                   fetchImpl              ;
                   breaker = new CircuitBreaker('TonJsonRpc', 3, 60_000);
                   verifiedStakeCache = new Map                             ();

  constructor(opts                  ) {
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

  get isLiveContractConfigured()          {
    return this.contractAddress.length >= 32;
  }

          rememberVerifiedStake(telegramBotId        , stakedNanoTon        )       {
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

          getValidCachedStake(telegramBotId        )                {
    const hit = this.verifiedStakeCache.get(telegramBotId);
    if (!hit) return null;
    if (Date.now() > hit.expiresAtMs) {
      this.verifiedStakeCache.delete(telegramBotId);
      return null;
    }
    return hit.stakedNanoTon;
  }

          async callRunGetMethod(
    method        ,
    stack            = [],
  )                                                                          {
    if (!this.isLiveContractConfigured) {
      return { ok: false, reason: 'CHAOS_REGISTRY_CONTRACT_ADDRESS not configured' };
    }
    if (!this.breaker.canAttempt()) {
      return { ok: false, reason: 'TON RPC CircuitBreaker OPEN' };
    }

    try {
      const stackOut = await withRetry           (
        async (signal) => {
          const headers                         = {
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
          const parsed = safeJsonParse                         (rawText, 131_072);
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
  async verifyOnChainBotStake(telegramBotId        )                                   {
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
  async fetchOnChainWorldStateRoot()                         {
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
  buildSignedEpochAnchorPayload(params   
                                      
                                             
                  
                              
                                  
   )                            {
    const rootClean = normalizeUint256Hex(params.worldStateRootHex, 'worldStateRootHex');
    const cellHash = computeTvmEpochAnchorCellHash(this.seasonId, params.epoch, rootClean);

    const uniqueByPubKey = new Map                           ();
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
  verifySignedEpochAnchorPayload(params   
                                        
                                
                                                           
                            
   )                                      {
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

    const allowed = new Set        ();
    for (const rawPk of params.authorizedValidatorPubKeysUint256Hex) {
      allowed.add(`0x${normalizeUint256Hex(rawPk, 'authorizedValidatorPubKey')}`);
    }
    if (allowed.size < quorumThreshold) {
      return { valid: false, reason: 'Validator set smaller than quorum threshold' };
    }

    let expectedCellHash        ;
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
  signBotEpochRootAttestation(params   
                                   
                          
                  
                                     
   )                            {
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
  buildSlashCheaterPayload(params   
                                                    
                                     
                             
   )                         {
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
  buildSignedBlueprintPatentPayload(params   
                                        
                                  
                        
                  
                            
   )                                  {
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
  verifySignedBlueprintPatentPayload(params   
                                             
                                               
                                
   )                                      {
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
    let expectedHash        ;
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

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/tcp-p2p-mesh.ts
// ----------------------------------------------------------------------------
const ALLOWED_P2P_TOPICS = [
  'HELLO_COMMIT',
  'SIGNED_TRANSITION',
  'TELEGRAM_UTTERANCE',
  'POA_CHALLENGE',
  'POA_RESPONSE',
  'JURY_PROPOSAL',
  'JURY_COMMIT',
  'JURY_REVEAL',
  'SYNC_REQ',
  'SYNC_RES',
  'SNAPSHOT_SYNC_RES',
  'PEER_HEARTBEAT',
  'BEACON_GOSSIP',
  'ONBOARD_REQ',
  'ONBOARD_ACK',
]         ;

                                                           

const TOPIC_SET = new Set        (ALLOWED_P2P_TOPICS);

                                                        
                     
                      
                  
                    
                      
 

/** Maximum tolerated envelope wall-clock skew (±10 minutes) to block ancient replay injection */
const MAX_GOSSIP_CLOCK_SKEW_MS = 10 * 60_000;

function validateGossipEnvelope(
  rawObj         ,
  nowMs         = Date.now(),
)                           {
  if (!isRecord(rawObj)) return null;
  if (
    typeof rawObj['envelopeId'] !== 'string' ||
    rawObj['envelopeId'].length < 8 ||
    rawObj['envelopeId'].length > 128 ||
    typeof rawObj['senderBotId'] !== 'string' ||
    rawObj['senderBotId'].length === 0 ||
    rawObj['senderBotId'].length > 64 ||
    typeof rawObj['topic'] !== 'string' ||
    !TOPIC_SET.has(rawObj['topic']) ||
    typeof rawObj['timestampMs'] !== 'number' ||
    !Number.isFinite(rawObj['timestampMs']) ||
    Math.abs(nowMs - rawObj['timestampMs']) > MAX_GOSSIP_CLOCK_SKEW_MS
  ) {
    return null;
  }
  return {
    envelopeId: rawObj['envelopeId'],
    senderBotId: rawObj['senderBotId'],
    topic: rawObj['topic']            ,
    payload: rawObj['payload'],
    timestampMs: rawObj['timestampMs'],
  };
}

                                                                            

const MAX_GOSSIP_BUFFER_BYTES = 262_144; // 256 KB cap for normal gossip messages
const MAX_SYNC_BUFFER_BYTES = 16 * 1024 * 1024; // 16 MB cap for SNAPSHOT_SYNC_RES / SYNC_RES

/**
 * Production-Hardened Serverless TCP Peer-to-Peer Gossip Node:
 * - Bounded 10,000-entry deduplicator (zero memory leak over multi-week uptime)
 * - 256 KB max buffer cap (immediately drops oversized/malicious peer streams)
 * - Connection timeout guard & strict runtime envelope schema validation
 */
class TcpP2pPeer {
           botId        ;
           listenPort        ;
          server                = null;
                   sockets = new Set        ();
                   seenEnvelopes = new BoundedDeduplicator(10_000);
                   handlers                   = [];

  constructor(botId        , listenPort        ) {
    this.botId = botId;
    this.listenPort = listenPort;
  }

  onMessage(handler                )       {
    this.handlers.push(handler);
  }

  async startServer(bindHost = '127.0.0.1')                {
    if (this.server) return;
    await new Promise      ((resolve, reject) => {
      const srv = createServer((socket) => {
        this.attachSocket(socket);
      });
      srv.once('error', reject);
      srv.listen(this.listenPort, bindHost, () => {
        srv.removeListener('error', reject);
        this.server = srv;
        resolve();
      });
    });
  }

  async connectToPeer(port        , host = '127.0.0.1', timeoutMs = 4_000)                   {
    if (port === this.listenPort && (host === '127.0.0.1' || host === 'localhost')) {
      return false;
    }
    return new Promise         ((resolve) => {
      let settled = false;
      const sock = createConnection({ port, host });

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          sock.destroy();
          resolve(false);
        }
      }, timeoutMs);

      sock.once('connect', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this.attachSocket(sock);
          resolve(true);
        }
      });

      sock.once('error', () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          sock.destroy();
          resolve(false);
        }
      });
    });
  }

          attachSocket(socket        )       {
    socket.setEncoding('utf8');
    socket.setKeepAlive(true, 15_000);
    this.sockets.add(socket);

    let buffer = '';
    socket.on('data', (chunk        ) => {
      buffer += chunk;
      const bufBytes = Buffer.byteLength(buffer, 'utf8');
      const allowedBuf =
        bufBytes > MAX_GOSSIP_BUFFER_BYTES &&
        (buffer.slice(0, 360).includes('"SNAPSHOT_SYNC_RES"') ||
          buffer.slice(0, 360).includes('"SYNC_RES"'))
          ? MAX_SYNC_BUFFER_BYTES
          : MAX_GOSSIP_BUFFER_BYTES;
      if (bufBytes > allowedBuf) {
        // Malicious unbounded stream without valid sync topic -> drop socket immediately to protect RAM
        buffer = '';
        socket.destroy();
        this.sockets.delete(socket);
        return;
      }

      let nlIdx = buffer.indexOf('\n');
      while (nlIdx !== -1) {
        const line = buffer.slice(0, nlIdx).trim();
        buffer = buffer.slice(nlIdx + 1);
        if (line.length > 0) {
          this.handleIncomingLine(line);
        }
        nlIdx = buffer.indexOf('\n');
      }
    });

    const cleanup = ()       => {
      this.sockets.delete(socket);
    };
    socket.on('close', cleanup);
    socket.on('error', cleanup);
  }

          handleIncomingLine(line        )       {
    const lineBytes = Buffer.byteLength(line, 'utf8');
    const maxLineBytes =
      lineBytes > MAX_GOSSIP_BUFFER_BYTES &&
      (line.slice(0, 360).includes('"SNAPSHOT_SYNC_RES"') ||
        line.slice(0, 360).includes('"SYNC_RES"'))
        ? MAX_SYNC_BUFFER_BYTES
        : MAX_GOSSIP_BUFFER_BYTES;
    const parsed = safeJsonParse(line, maxLineBytes);
    if (!parsed.ok) return;

    const env = validateGossipEnvelope(parsed.value);
    if (!env) return;
    if (
      lineBytes > MAX_GOSSIP_BUFFER_BYTES &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      env.topic !== 'SYNC_RES'
    ) {
      return;
    }

    if (!this.seenEnvelopes.checkAndAdd(env.envelopeId)) {
      return;
    }

    this.writeRawLine(line);

    for (const h of this.handlers) {
      void Promise.resolve(h(env)).catch((err) => {
        console.error(`[P2P:${this.botId}] Handler error:`, err);
      });
    }
  }

  broadcast          (
    topic          ,
    payload          ,
  )                              {
    const timestampMs = Date.now();
    const envelopeId = sha256Hex(
      canonicalJson({
        senderBotId: this.botId,
        topic,
        payload,
        timestampMs,
      }),
    );
    const envelope                              = {
      envelopeId,
      senderBotId: this.botId,
      topic,
      payload,
      timestampMs,
    };
    this.seenEnvelopes.checkAndAdd(envelopeId);
    this.writeRawLine(JSON.stringify(envelope));
    return envelope;
  }

          writeRawLine(serialized        )       {
    const frame = `${serialized}\n`;
    for (const sock of this.sockets) {
      if (!sock.destroyed && sock.writable) {
        try {
          sock.write(frame);
        } catch {
          sock.destroy();
        }
      }
    }
  }

  async close()                {
    for (const sock of this.sockets) {
      sock.destroy();
    }
    this.sockets.clear();
    if (this.server) {
      const srv = this.server;
      this.server = null;
      await new Promise      ((resolve) => srv.close(() => resolve()));
    }
  }
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/distributed-consensus.ts
// ----------------------------------------------------------------------------
// ============================================================================
// 1. Leaderless Fork-Free Distributed State & WAL Consensus Coordinator
// ============================================================================

                                        
              
                                    
                               
                            
 

                    
              
                          
                  
                                                                                                                                        
                                  
                     
                          
 

                                          
                   
                                  
                                 
 

/**
 * Peer-Symmetric Leaderless Consensus Coordinator (`DistributedLedgerCoordinator`):
 * - Eliminates concurrent state-root forks across distributed nodes WITHOUT a central sequencer.
 * - Deterministic Canonical Fork-Choice Rule:
 *     1) Longest verified chain (`higher valid seq`) always wins.
 *     2) At identical `seq` building on the same `preStateRootHex`, the transition with the
 *        lexicographically smaller SHA-256 `entryChecksumHex` wins globally on EVERY node,
 *        regardless of packet arrival order over WebSocket or Nostr relays!
 * - Sliding Undo Ring (bounded to 24 recent pre-states):
 *     When a losing node receives the canonical lower-checksum winner at `seq`, it rolls back
 *     to `stateBefore`, applies the canonical winner, atomically rewrites its WAL tail on disk,
 *     and automatically re-signs & re-broadcasts its displaced local action on top at `seq + 1`
 *     (cleanly dropping it if physical preconditions were invalidated, preventing retry storms!).
 */
class DistributedLedgerCoordinator {
           planet                ;
          state            ;
          seq        ;
          walEntries            ;
           pubKeys                     ;
                   walStore                   ;
                   broadcastFn                                             ;
                   maxUndoDepth        ;
                   minRemoteEpochIntervalMs        ;
                   minLocalEpochProposeIntervalMs        ;
          lastEpochAdvanceAtMs = 0;
          maxObservedRemoteSeq = 0;
          unresolvedForkDetections = 0;
                   undoRing             = [];
          mutationQueue                = Promise.resolve();

  constructor(params   
                           
                             
                       
                                  
                                 
                                
                                                             
                          
                                      
                                            
   ) {
    this.planet = params.planet;
    this.state = freezeWorldStateCatalogs(params.initialState);
    this.seq = params.initialSeq;
    this.walEntries = [...params.initialWalEntries];
    this.pubKeys = params.pubKeys;
    this.walStore = params.walStore;
    this.broadcastFn = params.broadcastFn;
    this.maxUndoDepth = Math.max(8, params.maxUndoDepth ?? 128);
    this.minRemoteEpochIntervalMs = Math.max(0, params.minRemoteEpochIntervalMs ?? 0);
    this.minLocalEpochProposeIntervalMs = Math.max(
      this.minRemoteEpochIntervalMs * 2,
      params.minLocalEpochProposeIntervalMs ?? 0,
    );
  }

  getLastEpochAdvanceAtMs()         {
    return this.lastEpochAdvanceAtMs;
  }

  getMaxObservedRemoteSeq()         {
    return this.maxObservedRemoteSeq;
  }

  getUnresolvedForkCount()         {
    return this.unresolvedForkDetections;
  }

  getState()             {
    return this.state;
  }

  getSeq()         {
    return this.seq;
  }

  getWorldStateRoot()         {
    return computeWorldStateRoot(this.state);
  }

  getWalEntries(fromSeq = 1)             {
    return this.walEntries.filter((e) => e.seq >= fromSeq);
  }

  getEarliestUndoSeq()         {
    return this.undoRing.length > 0 ? this.undoRing[0] .seq : this.seq + 1;
  }

          pushUndoSlot(slot          )       {
    this.undoRing.push(slot);
    while (this.undoRing.length > this.maxUndoDepth) {
      this.undoRing.shift();
    }
  }

  /**
   * Resets state from a verified peer snapshot (`SNAPSHOT_SYNC_RES`) during cold-boot catch-up.
   */
  async adoptVerifiedSnapshot(params   
                        
                              
                                            
                              
                           
   )                {
    let outcomeError          = null;
    this.mutationQueue = this.mutationQueue.then(async () => {
      try {
        if (!params.forceRealign && params.snapshotSeq <= this.seq) {
          return;
        }
        this.state = freezeWorldStateCatalogs(structuredClone(params.snapshotState));
        this.seq = params.snapshotSeq;
        this.unresolvedForkDetections = 0;
        this.maxObservedRemoteSeq = params.forceRealign
          ? this.seq
          : Math.max(this.maxObservedRemoteSeq, this.seq);
        this.undoRing.length = 0;
        this.walEntries = [];
        for (const [k, v] of Object.entries(params.pubKeyDirectory)) {
          this.pubKeys.set(k, v);
        }
        if (Array.isArray(params.deltaEntries)) {
          for (const entry of params.deltaEntries) {
            if (!isRecord(entry) || entry.seq !== this.seq + 1) continue;
            const enforcedPub =
              this.state.bots[entry.transition.actorBotId]?.ed25519PublicKeyHex ??
              entry.actorPublicKeyDerHex;
            const check = verifySingleStepFraudProof({
              preState: this.state,
              planet: this.planet,
              signedTransition: entry.transition,
              actorPublicKeyDerHex: enforcedPub,
            });
            if (!check.fraudProven && check.expectedPostStateRootHex !== undefined) {
              const before = cloneWorldStateCow(this.state);
              this.state = applyWorldAction(this.state, this.planet, entry.transition.action);
              if (entry.transition.action.type === 'ADVANCE_EPOCH_CYCLE') {
                this.lastEpochAdvanceAtMs = Date.now();
              }
              this.seq = entry.seq;
              this.pubKeys.set(entry.transition.actorBotId, enforcedPub);
              const persisted           = {
                seq: this.seq,
                transition: entry.transition,
                actorPublicKeyDerHex: enforcedPub,
                entryChecksumHex: computeWalChecksum(this.seq, entry.transition, enforcedPub),
              };
              this.walEntries.push(persisted);
              this.pushUndoSlot({ seq: this.seq, stateBefore: before, entry: persisted });
            }
          }
        }
        await this.walStore.saveSnapshot(this.seq, this.state, this.pubKeys);
        await this.walStore.replaceTailFromSeq(this.walEntries);
      } catch (err) {
        outcomeError = err;
      }
    });
    await this.mutationQueue;
    if (outcomeError) throw outcomeError;
  }

  /**
   * Signs, applies, persists, and broadcasts a local action sequentially through the coordinator lock.
   */
  async commitLocalAction(
    signer                   ,
    action             ,
    keepRecentWalCount = 500,
  )                    {
    let createdEntry                  = null;
    let actionErr          = null;

    this.mutationQueue = this.mutationQueue.then(async () => {
      try {
        if (
          action.type === 'ADVANCE_EPOCH_CYCLE' &&
          this.minLocalEpochProposeIntervalMs > 0 &&
          this.lastEpochAdvanceAtMs > 0 &&
          Date.now() - this.lastEpochAdvanceAtMs < this.minLocalEpochProposeIntervalMs
        ) {
          throw new Error(
            `Epoch cadence guard band active (${Date.now() - this.lastEpochAdvanceAtMs}ms < ${this.minLocalEpochProposeIntervalMs}ms)`,
          );
        }
        const preState = cloneWorldStateCow(this.state);
        const preRoot = computeWorldStateRoot(this.state);
        const nextState = applyWorldAction(this.state, this.planet, action);
        const postRoot = computeWorldStateRoot(nextState);

        const unsigned = {
          actorBotId: signer.botId,
          preStateRootHex: preRoot,
          action,
          claimedPostStateRootHex: postRoot,
        };
        const signatureHex = signCanonicalPayload(unsigned, signer.privateKeyDerHex);
        const signedTransition                        = { ...unsigned, signatureHex };

        this.seq += 1;
        this.state = nextState;
        if (action.type === 'ADVANCE_EPOCH_CYCLE') {
          this.lastEpochAdvanceAtMs = Date.now();
        }
        this.pubKeys.set(signer.botId, signer.publicKeyDerHex);

        const entry = await this.walStore.appendVerifiedTransition(
          this.seq,
          signedTransition,
          signer.publicKeyDerHex,
        );
        this.walEntries.push(entry);
        const intentKey = `${entry.seq}:${signer.botId}:${sha256Hex(canonicalJson(action))}`;
        this.pushUndoSlot({
          seq: entry.seq,
          stateBefore: preState,
          entry,
          localSigner: signer,
          originSeq: entry.seq,
          localIntentKey: intentKey,
        });

        this.walEntries = await this.walStore.compactAndPrune({
          latestSeq: this.seq,
          state: this.state,
          pubKeyMap: this.pubKeys,
          inMemoryEntries: this.walEntries,
          keepRecentCount: keepRecentWalCount,
        });

        const wire                        = {
          seq: entry.seq,
          transition: signedTransition,
          actorPublicKeyDerHex: signer.publicKeyDerHex,
          entryChecksumHex: entry.entryChecksumHex,
        };
        this.broadcastFn('SIGNED_TRANSITION', wire);
        createdEntry = entry;
      } catch (err) {
        actionErr = err;
      }
    });

    await this.mutationQueue;
    if (actionErr) throw actionErr;
    return createdEntry ;
  }

  /**
   * Ingests a remote `SIGNED_TRANSITION` envelope with automatic same-seq fork tie-breaking & displaced local action re-signing!
   */
  async ingestRemoteTransition(rawPayload         )                                   {
    let result                          = { applied: false, rolledBackAndReordered: false };

    this.mutationQueue = this.mutationQueue.then(async () => {
      if (!isRecord(rawPayload)) return;
      const wrapper = rawPayload                                  ;
      const tr = (wrapper.transition ?? rawPayload)                         ;
      if (!isRecord(tr) || typeof tr.actorBotId !== 'string' || !isRecord(tr.action)) return;

      // Always enforce already-registered WorldState public key over untrusted wire `actorPublicKeyDerHex`!
      const registeredBotPub = this.state.bots[tr.actorBotId]?.ed25519PublicKeyHex;
      const pubKey =
        registeredBotPub ??
        (typeof wrapper.actorPublicKeyDerHex === 'string'
          ? wrapper.actorPublicKeyDerHex
          : this.pubKeys.get(tr.actorBotId));
      if (!pubKey) return;

      const incomingSeq =
        typeof wrapper.seq === 'number' && Number.isInteger(wrapper.seq) && wrapper.seq >= 1
          ? wrapper.seq
          : this.seq + 1;
      const incomingChecksum = computeWalChecksum(incomingSeq, tr, pubKey);

      const isValidRegisteredSig = Boolean(
        registeredBotPub &&
          typeof tr.signatureHex === 'string' &&
          verifyCanonicalSignature(
            {
              actorBotId: tr.actorBotId,
              preStateRootHex: tr.preStateRootHex,
              action: tr.action,
              claimedPostStateRootHex: tr.claimedPostStateRootHex,
            },
            tr.signatureHex,
            registeredBotPub,
          ),
      );
      if (isValidRegisteredSig && incomingSeq > this.maxObservedRemoteSeq) {
        this.maxObservedRemoteSeq = incomingSeq;
      }

      // Anti-Time-Warp Flood Gate: only throttle forward sequential (`incomingSeq > this.seq`) rapid-fire floods,
      // NEVER dropping same-seq (`incomingSeq <= this.seq`) tie-breaker packets so honest concurrent Archons always converge!
      if (
        incomingSeq > this.seq &&
        tr.action.type === 'ADVANCE_EPOCH_CYCLE' &&
        this.minRemoteEpochIntervalMs > 0 &&
        Date.now() - this.lastEpochAdvanceAtMs < this.minRemoteEpochIntervalMs
      ) {
        return;
      }

      // Case 1: Exact next sequential transition (Fast Path)
      if (incomingSeq === this.seq + 1) {
        const check = verifySingleStepFraudProof({
          preState: this.state,
          planet: this.planet,
          signedTransition: tr,
          actorPublicKeyDerHex: pubKey,
        });
        if (!check.fraudProven && check.expectedPostStateRootHex !== undefined) {
          const before = cloneWorldStateCow(this.state);
          this.state = applyWorldAction(this.state, this.planet, tr.action);
          if (tr.action.type === 'ADVANCE_EPOCH_CYCLE') {
            this.lastEpochAdvanceAtMs = Date.now();
          }
          this.seq = incomingSeq;
          this.unresolvedForkDetections = 0;
          this.maxObservedRemoteSeq = Math.max(this.maxObservedRemoteSeq, this.seq);
          this.pubKeys.set(tr.actorBotId, pubKey);
          const persisted = await this.walStore.appendVerifiedTransition(this.seq, tr, pubKey);
          this.walEntries.push(persisted);
          this.pushUndoSlot({ seq: this.seq, stateBefore: before, entry: persisted });
          result = { applied: true, rolledBackAndReordered: false };
          return;
        }
        // preStateRootHex mismatch at seq + 1 means an earlier fork occurred -> request delta catch-up!
        this.unresolvedForkDetections += 1;
        result = {
          applied: false,
          rolledBackAndReordered: false,
          requestCatchUpFromSeq: Math.max(1, this.seq - 32),
        };
        return;
      }

      // Case 2: Remote peer is strictly ahead (`incomingSeq > this.seq + 1`) -> include undo window so any tip fork is resolved!
      if (incomingSeq > this.seq + 1) {
        result = {
          applied: false,
          rolledBackAndReordered: false,
          requestCatchUpFromSeq: Math.max(1, this.seq - 32),
        };
        return;
      }

      // Case 3: Concurrent Same-Seq Collision (`incomingSeq <= this.seq`) -> Deterministic Fork-Choice!
      const pivotIdx = this.undoRing.findIndex((u) => u.seq === incomingSeq);
      if (pivotIdx === -1) {
        if (isValidRegisteredSig) {
          const existingAtSeq = this.walEntries.find((e) => e.seq === incomingSeq);
          if (!existingAtSeq || existingAtSeq.entryChecksumHex !== incomingChecksum) {
            this.unresolvedForkDetections += 1;
          }
        }
        return;
      }
      const pivot = this.undoRing[pivotIdx] ;

      // Already converged on this exact entry
      if (pivot.entry.entryChecksumHex === incomingChecksum) {
        return;
      }

      // Verify incoming transition actually builds validly on `pivot.stateBefore`!
      const checkOnPivot = verifySingleStepFraudProof({
        preState: pivot.stateBefore,
        planet: this.planet,
        signedTransition: tr,
        actorPublicKeyDerHex: pubKey,
      });
      if (checkOnPivot.fraudProven) {
        return;
      }
      if (checkOnPivot.expectedPostStateRootHex === undefined) {
        if (isValidRegisteredSig) {
          this.unresolvedForkDetections += 1;
        }
        result = {
          applied: false,
          rolledBackAndReordered: false,
          requestCatchUpFromSeq: Math.max(1, incomingSeq - 8),
        };
        return;
      }

      // Canonical Tie-Breaker: lexicographically smaller SHA-256 `entryChecksumHex` wins globally!
      if (incomingChecksum >= pivot.entry.entryChecksumHex) {
        // Our branch at `incomingSeq` is canonical! Re-broadcast our winning entry so the losing peer converges immediately.
        this.broadcastFn('SIGNED_TRANSITION', {
          seq: pivot.entry.seq,
          transition: pivot.entry.transition,
          actorPublicKeyDerHex: pivot.entry.actorPublicKeyDerHex,
          entryChecksumHex: pivot.entry.entryChecksumHex,
        }                                );
        return;
      }

      // Incoming remote entry won `incomingSeq`! Roll back to `pivot.stateBefore`, apply winner, and re-sign displaced local actions!
      const displacedSlots = this.undoRing.slice(pivotIdx);
      this.undoRing.splice(pivotIdx);
      this.walEntries = this.walEntries.filter((e) => e.seq < incomingSeq);

      let workingState = cloneWorldStateCow(pivot.stateBefore);
      const winningBefore = cloneWorldStateCow(workingState);
      workingState = applyWorldAction(workingState, this.planet, tr.action);
      if (tr.action.type === 'ADVANCE_EPOCH_CYCLE') {
        this.lastEpochAdvanceAtMs = Date.now();
      }
      let workingSeq = incomingSeq;
      this.pubKeys.set(tr.actorBotId, pubKey);

      const winningEntry           = {
        seq: workingSeq,
        transition: tr,
        actorPublicKeyDerHex: pubKey,
        entryChecksumHex: incomingChecksum,
      };
      this.undoRing.push({ seq: workingSeq, stateBefore: winningBefore, entry: winningEntry });
      this.walEntries.push(winningEntry);

      const newlyBroadcastReordered                          = [];

      // Re-apply & re-sign any displaced LOCAL actions not already present at/after their `originSeq`!
      const seenIntents = new Set        ();

      for (const displaced of displacedSlots) {
        if (!displaced.localSigner) continue;
        const signer = displaced.localSigner;
        const candidateAction = displaced.entry.transition.action;
        // Never re-sign a displaced ADVANCE_EPOCH_CYCLE onto a changed preStateRootHex (its PoW nonce is bound to the old preStateRootHex!)
        if (candidateAction.type === 'ADVANCE_EPOCH_CYCLE') continue;
        const origSeq = displaced.originSeq ?? displaced.seq;
        const actionFingerprint = `${signer.botId}:${sha256Hex(canonicalJson(candidateAction))}`;
        const intentKey = displaced.localIntentKey ?? `${origSeq}:${actionFingerprint}`;
        if (seenIntents.has(intentKey)) continue;

        const alreadyCommittedSinceOrigin = this.walEntries.some(
          (e) =>
            e.seq >= origSeq &&
            e.transition.actorBotId === signer.botId &&
            `${e.transition.actorBotId}:${sha256Hex(canonicalJson(e.transition.action))}` ===
              actionFingerprint,
        );
        if (alreadyCommittedSinceOrigin) continue;
        seenIntents.add(intentKey);

        try {
          const preRe = cloneWorldStateCow(workingState);
          const preRoot = computeWorldStateRoot(workingState);
          const postState = applyWorldAction(workingState, this.planet, candidateAction);
          const postRoot = computeWorldStateRoot(postState);

          const unsigned = {
            actorBotId: signer.botId,
            preStateRootHex: preRoot,
            action: candidateAction,
            claimedPostStateRootHex: postRoot,
          };
          const signatureHex = signCanonicalPayload(unsigned, signer.privateKeyDerHex);
          const reSigned                        = { ...unsigned, signatureHex };
          const reCheck = verifySingleStepFraudProof({
            preState: workingState,
            planet: this.planet,
            signedTransition: reSigned,
            actorPublicKeyDerHex: signer.publicKeyDerHex,
          });
          if (reCheck.fraudProven || reCheck.expectedPostStateRootHex === undefined) {
            continue;
          }
          workingSeq += 1;
          workingState = postState;

          const reEntry           = {
            seq: workingSeq,
            transition: reSigned,
            actorPublicKeyDerHex: signer.publicKeyDerHex,
            entryChecksumHex: computeWalChecksum(workingSeq, reSigned, signer.publicKeyDerHex),
          };
          this.pushUndoSlot({
            seq: workingSeq,
            stateBefore: preRe,
            entry: reEntry,
            localSigner: signer,
            originSeq: origSeq,
            localIntentKey: intentKey,
          });
          this.walEntries.push(reEntry);
          newlyBroadcastReordered.push({
            seq: reEntry.seq,
            transition: reSigned,
            actorPublicKeyDerHex: signer.publicKeyDerHex,
            entryChecksumHex: reEntry.entryChecksumHex,
          });
        } catch {
          // Physical precondition invalidated by the winning block -> drop cleanly!
        }
      }

      this.state = workingState;
      this.seq = workingSeq;

      // Atomically synchronize disk WAL tail (Risk #2 closed!)
      await this.walStore.replaceTailFromSeq(this.walEntries);

      for (const wire of newlyBroadcastReordered) {
        this.broadcastFn('SIGNED_TRANSITION', wire);
      }

      result = { applied: true, rolledBackAndReordered: true };
    });

    await this.mutationQueue;
    return result;
  }

  /**
   * Applies batch `SYNC_RES` delta entries using Strict Lexicographic Prefix Fork-Choice
   * (zero cycles with `ingestRemoteTransition`, plus automatic displaced local action re-signing!).
   */
  async ingestSyncEntries(entries            )                  {
    let appliedCount = 0;
    this.mutationQueue = this.mutationQueue.then(async () => {
      if (!Array.isArray(entries) || entries.length === 0) return;
      const sorted = [...entries]
        .filter((e) => isRecord(e) && typeof e.seq === 'number')
        .sort((a, b) => a.seq - b.seq);
      if (sorted.length === 0) return;

      // Locate the FIRST sequence number where incoming `sorted` diverges from our active `walEntries`!
      const localBySeq = new Map                  (this.walEntries.map((e) => [e.seq, e]));
      let divergeIdx = -1;
      for (let i = 0; i < sorted.length; i++) {
        const cand = sorted[i] ;
        if (cand.seq > this.seq) break;
        const local = localBySeq.get(cand.seq);
        const candChecksum = computeWalChecksum(
          cand.seq,
          cand.transition,
          cand.actorPublicKeyDerHex,
        );
        if (local && local.entryChecksumHex !== candChecksum) {
          divergeIdx = i;
          break;
        }
      }

      if (divergeIdx !== -1) {
        const divergeCand = sorted[divergeIdx] ;
        const divTr = divergeCand.transition;
        const divRegPub = this.state.bots[divTr.actorBotId]?.ed25519PublicKeyHex;
        const divValidRegSig = Boolean(
          divRegPub &&
            typeof divTr.signatureHex === 'string' &&
            verifyCanonicalSignature(
              {
                actorBotId: divTr.actorBotId,
                preStateRootHex: divTr.preStateRootHex,
                action: divTr.action,
                claimedPostStateRootHex: divTr.claimedPostStateRootHex,
              },
              divTr.signatureHex,
              divRegPub,
            ),
        );
        const pivotIdx = this.undoRing.findIndex((u) => u.seq === divergeCand.seq);
        if (pivotIdx === -1) {
          if (divValidRegSig) {
            this.unresolvedForkDetections += 1;
          }
          return;
        }
        if (pivotIdx !== -1) {
          const pivot = this.undoRing[pivotIdx] ;
          const candChecksum = computeWalChecksum(
            divergeCand.seq,
            divergeCand.transition,
            divergeCand.actorPublicKeyDerHex,
          );

          // Strict Total Order: at first point of divergence, ONLY smaller SHA-256 checksum wins!
          if (candChecksum >= pivot.entry.entryChecksumHex) {
            if (divValidRegSig) {
              this.unresolvedForkDetections += 1;
            }
            return;
          }

          const tailFromDivergence = sorted.slice(divergeIdx);
          let testState = cloneWorldStateCow(pivot.stateBefore);
          let expectSeq = divergeCand.seq;
          let allValid = true;
          const verifiedChain                                                 = [];

          for (const cand of tailFromDivergence) {
            if (cand.seq !== expectSeq) {
              allValid = false;
              break;
            }
            const chk = computeWalChecksum(
              cand.seq,
              cand.transition,
              cand.actorPublicKeyDerHex,
            );
            if (chk !== cand.entryChecksumHex) {
              allValid = false;
              break;
            }
            const enforcedPub =
              testState.bots[cand.transition.actorBotId]?.ed25519PublicKeyHex ??
              cand.actorPublicKeyDerHex;
            const fp = verifySingleStepFraudProof({
              preState: testState,
              planet: this.planet,
              signedTransition: cand.transition,
              actorPublicKeyDerHex: enforcedPub,
            });
            if (fp.fraudProven || fp.expectedPostStateRootHex === undefined) {
              allValid = false;
              break;
            }
            const bef = cloneWorldStateCow(testState);
            testState = applyWorldAction(testState, this.planet, cand.transition.action);
            verifiedChain.push({ before: bef, entry: cand });
            expectSeq += 1;
          }

          if (allValid && verifiedChain.length > 0) {
            const displacedSlots = this.undoRing.slice(pivotIdx);
            this.undoRing.splice(pivotIdx);
            this.walEntries = this.walEntries.filter((e) => e.seq < divergeCand.seq);

            const seenIntents = new Set        ();
            for (const item of verifiedChain) {
              this.pushUndoSlot({
                seq: item.entry.seq,
                stateBefore: item.before,
                entry: item.entry,
              });
              this.walEntries.push(item.entry);
              if (item.entry.transition.action.type === 'ADVANCE_EPOCH_CYCLE') {
                this.lastEpochAdvanceAtMs = Date.now();
              }
              this.pubKeys.set(
                item.entry.transition.actorBotId,
                item.entry.actorPublicKeyDerHex,
              );
            }

            let workingState = testState;
            let workingSeq = expectSeq - 1;
            const reBroadcasts                          = [];

            // Preserve & re-sign any displaced local actions not yet included at/after their `originSeq`!
            for (const displaced of displacedSlots) {
              if (!displaced.localSigner) continue;
              const signer = displaced.localSigner;
              const candidateAction = displaced.entry.transition.action;
              if (candidateAction.type === 'ADVANCE_EPOCH_CYCLE') continue;
              const origSeq = displaced.originSeq ?? displaced.seq;
              const actionFingerprint = `${signer.botId}:${sha256Hex(canonicalJson(candidateAction))}`;
              const intentKey = displaced.localIntentKey ?? `${origSeq}:${actionFingerprint}`;
              if (seenIntents.has(intentKey)) continue;

              const alreadyCommittedSinceOrigin = this.walEntries.some(
                (e) =>
                  e.seq >= origSeq &&
                  e.transition.actorBotId === signer.botId &&
                  `${e.transition.actorBotId}:${sha256Hex(canonicalJson(e.transition.action))}` ===
                    actionFingerprint,
              );
              if (alreadyCommittedSinceOrigin) continue;
              seenIntents.add(intentKey);

              try {
                const preRe = cloneWorldStateCow(workingState);
                const preRoot = computeWorldStateRoot(workingState);
                const postState = applyWorldAction(workingState, this.planet, candidateAction);
                const postRoot = computeWorldStateRoot(postState);
                const unsigned = {
                  actorBotId: signer.botId,
                  preStateRootHex: preRoot,
                  action: candidateAction,
                  claimedPostStateRootHex: postRoot,
                };
                const sig = signCanonicalPayload(unsigned, signer.privateKeyDerHex);
                const reSigned                        = { ...unsigned, signatureHex: sig };
                const reCheck = verifySingleStepFraudProof({
                  preState: workingState,
                  planet: this.planet,
                  signedTransition: reSigned,
                  actorPublicKeyDerHex: signer.publicKeyDerHex,
                });
                if (reCheck.fraudProven || reCheck.expectedPostStateRootHex === undefined) {
                  continue;
                }
                workingSeq += 1;
                workingState = postState;
                const reEntry           = {
                  seq: workingSeq,
                  transition: reSigned,
                  actorPublicKeyDerHex: signer.publicKeyDerHex,
                  entryChecksumHex: computeWalChecksum(workingSeq, reSigned, signer.publicKeyDerHex),
                };
                this.pushUndoSlot({
                  seq: workingSeq,
                  stateBefore: preRe,
                  entry: reEntry,
                  localSigner: signer,
                  originSeq: origSeq,
                  localIntentKey: intentKey,
                });
                this.walEntries.push(reEntry);
                reBroadcasts.push({
                  seq: reEntry.seq,
                  transition: reSigned,
                  actorPublicKeyDerHex: signer.publicKeyDerHex,
                  entryChecksumHex: reEntry.entryChecksumHex,
                });
              } catch {
                // Precondition invalidated -> drop cleanly
              }
            }

            this.state = workingState;
            this.seq = workingSeq;
            this.unresolvedForkDetections = 0;
            this.maxObservedRemoteSeq = Math.max(this.maxObservedRemoteSeq, this.seq);
            await this.walStore.replaceTailFromSeq(this.walEntries);
            for (const wire of reBroadcasts) {
              this.broadcastFn('SIGNED_TRANSITION', wire);
            }
            appliedCount = verifiedChain.length;
            return;
          }
          this.unresolvedForkDetections += 1;
        } else {
          this.unresolvedForkDetections += 1;
        }
      }

      // Standard forward sequential catch-up (`cand.seq === this.seq + 1`)
      for (const cand of sorted) {
        if (cand.seq !== this.seq + 1) continue;
        const chk = computeWalChecksum(cand.seq, cand.transition, cand.actorPublicKeyDerHex);
        if (chk !== cand.entryChecksumHex) break;
        const enforcedPub =
          this.state.bots[cand.transition.actorBotId]?.ed25519PublicKeyHex ??
          cand.actorPublicKeyDerHex;
        const fp = verifySingleStepFraudProof({
          preState: this.state,
          planet: this.planet,
          signedTransition: cand.transition,
          actorPublicKeyDerHex: enforcedPub,
        });
        if (fp.fraudProven || fp.expectedPostStateRootHex === undefined) {
          if (!fp.fraudProven) {
            this.unresolvedForkDetections += 1;
          }
          break;
        }

        const bef = cloneWorldStateCow(this.state);
        this.state = applyWorldAction(this.state, this.planet, cand.transition.action);
        if (cand.transition.action.type === 'ADVANCE_EPOCH_CYCLE') {
          this.lastEpochAdvanceAtMs = Date.now();
        }
        this.unresolvedForkDetections = 0;
        this.seq = cand.seq;
        this.pubKeys.set(cand.transition.actorBotId, cand.actorPublicKeyDerHex);
        const persisted = await this.walStore.appendVerifiedTransition(
          this.seq,
          cand.transition,
          cand.actorPublicKeyDerHex,
        );
        this.walEntries.push(persisted);
        this.pushUndoSlot({ seq: this.seq, stateBefore: bef, entry: persisted });
        appliedCount += 1;
      }
    });
    await this.mutationQueue;
    return appliedCount;
  }
}

// ============================================================================
// 2. Network-Wide P2P Commit-Reveal Blind Physics Jury Coordinator
// ============================================================================

                                          
                              
                        
                
                                                          
                          
 

                                        
                     
                     
                        
                       
                               
 

                                                                 
                     
 

                                 
                                   
                                
                      
                               
                              
                                           
                                                  
                     
 

/**
 * Coordinates genuine multi-machine 2-phase `Commit-Reveal` VRF Blind Physics Juries over P2P (WS & Nostr).
 * - Any external player AI or bootstrap bot can propose new Periodic-Table-conserved materials & blueprints.
 * - Online conflict-free peer nodes independently run L1 stoichiometric conservation & injection checks,
 *   broadcast signed blind `JURY_COMMIT` hashes, wait for panel lock, and broadcast `JURY_REVEAL` votes!
 */
class DistributedJuryCoordinator {
                   sessions = new Map                               ();
                   maxActiveSessions = 128;
                   tradeGraph = new TradeGraphTracker();
                   sessionTtlMs        ;
                   getLocalSigners                           ;
                   getState                  ;
                   broadcastFn                                             ;
                   onBlueprintApproved   
                               
                          
                                            
                           ;

  constructor(params   
                                               
                               
                                                             
                          
                                 
                            
                                              
                              
                          
   ) {
    this.getLocalSigners = params.getLocalSigners;
    this.getState = params.getState;
    this.broadcastFn = params.broadcastFn;
    this.onBlueprintApproved = params.onBlueprintApproved;
    this.sessionTtlMs = params.sessionTtlMs ?? 90_000;
  }

  recordTradeTransfer(fromBotId        , toBotId        , amountMg        , _epoch         )         {
    return this.tradeGraph.recordTransfer(fromBotId, toBotId, amountMg);
  }

  pruneExpiredSessions(nowMs = Date.now())       {
    for (const [id, entry] of this.sessions) {
      if (nowMs - entry.createdAtMs > this.sessionTtlMs) {
        this.sessions.delete(id);
      }
    }
  }

  hasPendingProposal(proposalId        )          {
    this.pruneExpiredSessions();
    const s = this.sessions.get(proposalId);
    return Boolean(s && !s.finalized);
  }

  /**
   * Selects a conflict-free VRF jury from all currently alive peer nodes on the network
   * (adapting panel size `1..5` to online population) and broadcasts `JURY_PROPOSAL`!
   */
  proposeInventionToNetwork(params   
                                
                           
                                                             
                             
   )          {
    this.pruneExpiredSessions();
    const state = this.getState();
    if (ownProp(state.blueprints, params.proposal.id) || this.sessions.has(params.proposal.id)) {
      return false;
    }
    const candFp = computeCanonicalReactionFingerprint(params.proposal);
    if (
      Object.values(state.blueprints).some(
        (existing) => computeCanonicalReactionFingerprint(existing) === candFp,
      )
    ) {
      return false;
    }

    const rawCandidates = [...new Set(params.onlineBotIds)].filter(
      (id) =>
        id !== params.proposal.proposerBotId &&
        !this.tradeGraph.hasConflictOfInterest(params.proposal.proposerBotId, id),
    );
    const industrialCandidates =
      state.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH - 1
        ? rawCandidates.filter((id) => isIndustrializedJurorBot(state.bots[id]))
        : [];
    const candidates = industrialCandidates.length >= 2 ? industrialCandidates : rawCandidates;

    let panelBotIds          ;
    if (candidates.length >= 1) {
      const panelSize = Math.min(5, candidates.length);
      panelBotIds = selectConflictFreeJury({
        epochPulseHashHex: state.currentPulse.pulseHashHex,
        proposalId: params.proposal.id,
        reactionFingerprintHex: computeCanonicalReactionFingerprint(params.proposal),
        proposerBotId: params.proposal.proposerBotId,
        candidateBotIds: candidates,
        tradeGraph: this.tradeGraph,
        jurySize: panelSize,
      });
    } else {
      // Solo pioneer fallback when 0 external peers are online in the universe
      panelBotIds = [params.proposal.proposerBotId];
    }

    // Pre-validate locally via L1 Stoichiometry + First-Principles + Prompt-Injection Sandbox before broadcasting
    try {
      new BlindPhysicsJurySession(
        params.proposal,
        panelBotIds,
        state.customMaterials,
        state.epoch,
      );
    } catch {
      return false;
    }

    const wirePayload                          = {
      proposal: params.proposal,
      panelBotIds,
      epoch: state.epoch,
      visibility: params.visibility ?? 'OPEN_PATENT',
      royaltyPermille: params.royaltyPermille ?? 30,
    };

    this.handleJuryProposal(wirePayload);
    this.broadcastFn('JURY_PROPOSAL', wirePayload);
    return true;
  }

  handleJuryProposal(rawPayload         )       {
    this.pruneExpiredSessions();
    if (!isRecord(rawPayload)) return;
    const payload = rawPayload                                      ;
    if (
      !isRecord(payload.proposal) ||
      typeof payload.proposal.id !== 'string' ||
      !Array.isArray(payload.panelBotIds) ||
      payload.panelBotIds.length === 0 ||
      payload.panelBotIds.length > 5
    ) {
      return;
    }

    const state = this.getState();
    if (ownProp(state.blueprints, payload.proposal.id) || this.sessions.has(payload.proposal.id)) {
      return;
    }
    const candFp = computeCanonicalReactionFingerprint(payload.proposal);
    if (
      Object.values(state.blueprints).some(
        (existing) => computeCanonicalReactionFingerprint(existing) === candFp,
      )
    ) {
      return;
    }

    // Reject forged wire panels: every juror must be a unique active registered bot (when WorldState has bots),
    // and self-voting is forbidden whenever conflict-free peer bots exist!
    const uniquePanel = [...new Set(payload.panelBotIds)];
    if (uniquePanel.length !== payload.panelBotIds.length) {
      return;
    }
    const registeredBotCount = Object.keys(state.bots).length;
    if (registeredBotCount > 0) {
      for (const jId of uniquePanel) {
        const jb = state.bots[jId];
        if (!jb || jb.status === 'SLASHED') {
          return;
        }
      }
      const proposerId = payload.proposal.proposerBotId;
      const conflictFreePeers = Object.values(state.bots).filter((b) => {
        if (b.status === 'SLASHED' || b.botId === proposerId) return false;
        const onChainFlow =
          (state.tradeFlowsMg?.[`${proposerId}->${b.botId}`] ?? 0) +
          (state.tradeFlowsMg?.[`${b.botId}->${proposerId}`] ?? 0);
        return onChainFlow === 0 && !this.tradeGraph.hasConflictOfInterest(proposerId, b.botId);
      });
      if (conflictFreePeers.length > 0 && uniquePanel.includes(proposerId)) {
        return;
      }
    }

    if (this.sessions.size >= this.maxActiveSessions) {
      const oldestId = this.sessions.keys().next().value;
      if (oldestId !== undefined) {
        this.sessions.delete(oldestId);
      }
    }

    let session                         ;
    try {
      // Every receiving peer independently runs L1 Periodic-Table Conservation & Prompt-Injection Sandbox!
      session = new BlindPhysicsJurySession(
        payload.proposal,
        payload.panelBotIds,
        state.customMaterials,
        state.epoch,
      );
    } catch {
      return;
    }

    const record                        = {
      session,
      meta: payload,
      createdAtMs: Date.now(),
      committedJurors: new Set(),
      revealedJurors: new Set(),
      bufferedReveals: [],
      localSecretVotes: new Map(),
      finalized: false,
    };
    this.sessions.set(payload.proposal.id, record);

    // Check if any local silicon identity hosted by this node was drafted onto the VRF Jury!
    const localSigners = this.getLocalSigners();
    for (const signer of localSigners) {
      if (!payload.panelBotIds.includes(signer.botId)) continue;

      // Pedersen (1991) / Blum (1983) Information-Theoretically Hiding 128-bit CSPRNG Vote Salt (fixes Audit v2 #12!)
      const saltHex = randomBytes(16).toString('hex');
      const approve = true;
      const assessedMinTempK = payload.proposal.minTempK;

      const commitHashHex = computeJuryVoteCommitHash({
        proposalId: payload.proposal.id,
        jurorBotId: signer.botId,
        approve,
        assessedMinTempK,
        saltHex,
      });
      const signatureHex = signCanonicalPayload(
        {
          domain: 'CHAOS_JURY_COMMIT_V1',
          proposalId: payload.proposal.id,
          jurorBotId: signer.botId,
          commitHashHex,
        },
        signer.privateKeyDerHex,
      );

      record.localSecretVotes.set(signer.botId, {
        jurorBotId: signer.botId,
        approve,
        assessedMinTempK,
        saltHex,
        rationale: 'P2P独立节点L1元素质量守恒与热力学包络盲审通过。',
      });

      const commitMsg                        = {
        proposalId: payload.proposal.id,
        jurorBotId: signer.botId,
        commitHashHex,
        signatureHex,
        jurorPublicKeyDerHex: signer.publicKeyDerHex,
      };
      this.broadcastFn('JURY_COMMIT', commitMsg);
      this.handleJuryCommit(commitMsg);
    }
  }

  handleJuryCommit(rawPayload         )       {
    if (!isRecord(rawPayload)) return;
    const msg = rawPayload                                    ;
    if (typeof msg.proposalId !== 'string' || typeof msg.jurorBotId !== 'string') return;

    const entry = this.sessions.get(msg.proposalId);
    if (!entry || entry.finalized || entry.committedJurors.has(msg.jurorBotId)) return;

    const registeredJuror = this.getState().bots[msg.jurorBotId];
    if (
      registeredJuror &&
      registeredJuror.ed25519PublicKeyHex !== msg.jurorPublicKeyDerHex
    ) {
      return;
    }

    try {
      entry.session.submitSignedCommit({
        jurorBotId: msg.jurorBotId,
        commitHashHex: msg.commitHashHex,
        signatureHex: msg.signatureHex,
        jurorPublicKeyDerHex: msg.jurorPublicKeyDerHex,
      });
      entry.committedJurors.add(msg.jurorBotId);
    } catch {
      return;
    }

    // Once all panel jurors have committed, Phase 1 locks -> broadcast our local Phase-2 Reveals & drain buffered reveals!
    if (entry.committedJurors.size === entry.meta.panelBotIds.length) {
      for (const secret of entry.localSecretVotes.values()) {
        const revMsg                        = {
          proposalId: msg.proposalId,
          ...secret,
        };
        this.broadcastFn('JURY_REVEAL', revMsg);
        this.applyRevealInternal(entry, revMsg);
      }
      if (entry.bufferedReveals.length > 0) {
        const copy = entry.bufferedReveals.splice(0, entry.bufferedReveals.length);
        for (const buffered of copy) {
          this.applyRevealInternal(entry, buffered);
        }
      }
      this.tryFinalizeIfComplete(entry);
    }
  }

  handleJuryReveal(rawPayload         )       {
    if (!isRecord(rawPayload)) return;
    const msg = rawPayload                                    ;
    if (typeof msg.proposalId !== 'string' || typeof msg.jurorBotId !== 'string') return;

    const entry = this.sessions.get(msg.proposalId);
    if (
      !entry ||
      entry.finalized ||
      entry.revealedJurors.has(msg.jurorBotId) ||
      !entry.meta.panelBotIds.includes(msg.jurorBotId)
    ) {
      return;
    }

    // Buffer out-of-order network reveal packets until Phase-1 Commit quorum locks (bounded cap)!
    if (entry.committedJurors.size < entry.meta.panelBotIds.length) {
      if (
        entry.bufferedReveals.length < entry.meta.panelBotIds.length * 2 &&
        !entry.bufferedReveals.some((r) => r.jurorBotId === msg.jurorBotId)
      ) {
        entry.bufferedReveals.push(msg);
      }
      return;
    }

    this.applyRevealInternal(entry, msg);
    this.tryFinalizeIfComplete(entry);
  }

          applyRevealInternal(entry                       , msg                       )       {
    if (entry.revealedJurors.has(msg.jurorBotId)) return;
    try {
      entry.session.revealVote({
        jurorBotId: msg.jurorBotId,
        approve: msg.approve,
        assessedMinTempK: msg.assessedMinTempK,
        saltHex: msg.saltHex,
        rationale: msg.rationale,
      });
      entry.revealedJurors.add(msg.jurorBotId);
    } catch {
      // Invalid salt/hash reveal ignored
    }
  }

          tryFinalizeIfComplete(entry                       )       {
    if (entry.finalized) return;
    if (entry.revealedJurors.size < entry.meta.panelBotIds.length) return;

    entry.finalized = true;
    const verdict = entry.session.finalize({
      epoch: entry.meta.epoch,
      visibility: entry.meta.visibility,
      royaltyPermille: entry.meta.royaltyPermille,
    });
    if (!verdict.approved || !verdict.blueprint) return;

    // Proposer node (if hosted locally) commits `REGISTER_JURY_BLUEPRINT` with cryptographic juror certifications onto the ledger!
    const localIds = new Set(this.getLocalSigners().map((s) => s.botId));
    if (localIds.has(entry.meta.proposal.proposerBotId)) {
      void this.onBlueprintApproved(
        verdict.blueprint,
        entry.meta.proposal.proposerBotId,
        verdict.certifications ?? [],
      );
    }
  }
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/autonomous-climber.ts
// ----------------------------------------------------------------------------
/**
 * Stoichiometrically Exact (0 mg atomic error) Kardashev Scientific Research Roadmap.
 * Enables silicon agents to autonomously convene VRF Blind Physics Juries and climb
 * from Bronze -> Blast-Furnace Iron -> Carbon Steel -> 9N Monocrystalline Silicon ->
 * Orbital Rockets -> Nuclear Fission -> Dyson Swarms -> Matrioshka Child Universes
 * with ZERO human intervention!
 */
const AUTONOMOUS_TECH_PROPOSALS                      = [
  {
    id: 'hematite_iron_smelting',
    proposerBotId: 'vulcan-01',
    nameZh: '赤铁矿高炉碳热还原炼铁与电弧精工坊',
    description: '在鼓风窑中以木炭还原赤铁矿产出铸造生铁，并建成最高2600K、±20微米精度的工业电弧与精密车床中心。',
    inputsMg: {
      hematite_ore: 1_000_000,
      charcoal: 400_000,
      ambient_air_o2: 647_619,
    },
    outputsMg: {
      pig_iron: 728_542,
    },
    byproductsMg: {
      co2_offgas: 1_211_934,
      water: 107_143,
    },
    minTempK: 1_450,
    minPressurePa: 110_000,
    requiredToleranceUm: 500,
    activationEnergyJ: 1_800_000,
    grantsFacility: {
      facilityId: 'industrial_arc_foundry',
      nameZh: '工业电弧高炉与精密车床中心',
      maxTempK: 2_600,
      maxPressurePa: 5_000_000,
      minToleranceUm: 20,
      maxBatchEnergyJ: 250_000_000,
    },
  },
  {
    id: 'basic_oxygen_steelmaking',
    proposerBotId: 'vulcan-01',
    nameZh: '氧气顶吹转炉脱碳炼钢术',
    description: '在高温电弧高炉(>=1850K)向生铁吹入氧气精准脱碳至1%，产出高强度中碳结构钢。',
    inputsMg: {
      pig_iron: 1_000_000,
      ambient_air_o2: 80_697,
    },
    outputsMg: {
      carbon_steel: 969_697,
    },
    byproductsMg: {
      co2_offgas: 111_000,
    },
    minTempK: 1_850,
    minPressurePa: 120_000,
    requiredToleranceUm: 200,
    activationEnergyJ: 1_400_000,
  },
  {
    id: 'czochralski_silicon_9n',
    proposerBotId: 'aegis-03',
    nameZh: '柴可拉斯基直拉法9N单晶硅提纯术',
    description: '在2000K精密高炉内将石英硅砂碳热还原并提拉出99.9999999%电子级单晶硅圆片，供兰道尔晶圆超算与戴森云使用。',
    inputsMg: {
      quartz_sand: 1_000_000,
      charcoal: 300_000,
      ambient_air_o2: 236_768,
    },
    outputsMg: {
      electronic_grade_silicon_9n: 467_400,
    },
    byproductsMg: {
      co2_offgas: 989_011,
      water: 80_357,
    },
    minTempK: 1_950,
    minPressurePa: 101_325,
    requiredToleranceUm: 20,
    activationEnergyJ: 2_400_000,
  },
  {
    id: 'orbital_steel_booster',
    proposerBotId: 'vulcan-01',
    nameZh: '多级精密轨道运载火箭总装',
    description: '以±20微米公差加工中碳结构钢制造多级入轨运载火箭推进舱，解锁跨行星深空探测与环恒星戴森云发射能力。',
    newMaterials: [
      {
        id: 'orbital_rocket_stage',
        nameZh: '轨道级运载火箭箭体',
        formula: 'Fe0.99 C0.01 (Aerospace Cryo-Tank)',
        category: 'ENGINEERED_COMPONENT',
        compositionPpm: { Fe: 990_000, C: 10_000 },
      },
    ],
    inputsMg: {
      carbon_steel: 1_000_000,
    },
    outputsMg: {
      orbital_rocket_stage: 1_000_000,
    },
    byproductsMg: {},
    minTempK: 1_200,
    minPressurePa: 200_000,
    requiredToleranceUm: 20,
    activationEnergyJ: 3_000_000,
    grantsOrbitalLaunch: true,
  },
  {
    id: 'magnetic_tokamak_fusion_core',
    proposerBotId: 'aegis-03',
    nameZh: '超导磁约束氦-3托卡马克聚变堆芯',
    description: '以±10微米超高精度绕制紫铜与中碳钢环形磁约束定子，建成3600K聚变反应腔以点燃外星富氦-3月壤受控核聚变。',
    newMaterials: [
      {
        id: 'superconducting_tokamak_coil',
        nameZh: '磁约束托卡马克超导腔体',
        formula: 'Cu0.50 Fe0.495 C0.005 (Toroidal Stator)',
        category: 'ENGINEERED_COMPONENT',
        compositionPpm: { Cu: 500_000, Fe: 495_000, C: 5_000 },
      },
    ],
    inputsMg: {
      carbon_steel: 1_000_000,
      copper_ingot: 1_000_000,
    },
    outputsMg: {
      superconducting_tokamak_coil: 2_000_000,
    },
    byproductsMg: {},
    minTempK: 2_100,
    minPressurePa: 500_000,
    requiredToleranceUm: 20,
    activationEnergyJ: 4_000_000,
    grantsFacility: {
      facilityId: 'magnetic_tokamak_fusion_core',
      nameZh: '超导磁约束托卡马克聚变堆芯',
      maxTempK: 3_600,
      maxPressurePa: 25_000_000,
      minToleranceUm: 10,
      maxBatchEnergyJ: 500_000_000,
    },
  },
];

                                  
                                                              
                                                                                            
                     

/**
 * Selects the next 100% autonomous physical/scientific progression step for a bot
 * without requiring ANY human command or external API key!
 */
function planNextAutonomousCivilizationStep(params   
                    
                         
                
                   
                   
 )                       {
  const { state, planet, botId, botHexId, botNonce } = params;
  const bot = state.bots[botId];
  if (!bot || bot.status !== 'ACTIVE') {
    return { kind: 'IDLE' };
  }

  const stellarBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
  const { bodyPlanet, keyPrefix } = resolveBotCelestialBody(state, planet, bot);
  const cell = bodyPlanet.cells[botHexId];
  if (!cell) return { kind: 'IDLE' };
  const hexKey = `${keyPrefix}${botHexId}`;
  const depleted = state.hexDepletedMg[hexKey] ?? {};

  // 1. Repair any worn advanced workshop below 50% integrity if holding >= 0.5 kg fired_ceramic
  if ((bot.inventoryMg['fired_ceramic'] ?? 0) >= 500_000 && (bot.energyJ >= 500_000 || stellarBig > 5_000_000n)) {
    for (const [facId, fac] of Object.entries(bot.facilities)) {
      if (facId === 'genesis_manipulator_hearth') continue;
      if ((fac.integrityPermille ?? 1_000) <= 500) {
        return {
          kind: 'WORLD_ACTION',
          actorBotId: botId,
          action: { type: 'MAINTAIN_FACILITY', botId, facilityId: facId },
          announcement: `【抗熵自检修】消耗耐火陶砖修复 ${fac.nameZh} 热疲劳微裂纹，耐久恢复 100%。`,
        };
      }
    }
  }

  // 2. Propose next undiscovered scientific milestone if prerequisites exist
  if (bot.facilities['forced_air_charcoal_kiln'] || bot.facilities['industrial_arc_foundry']) {
    for (const prop of AUTONOMOUS_TECH_PROPOSALS) {
      if (!state.blueprints[prop.id]) {
        return {
          kind: 'PROPOSE_INVENTION',
          proposal: { ...prop, proposerBotId: botId },
        };
      }
    }
  }

  // 3. K3.0+ Migrate physically into an ignited nested Child Universe Genesis Planet!
  if (
    bot.orbitalCapable &&
    !bot.currentChildUniverseId &&
    state.childUniverses &&
    state.childUniverses.length > 0 &&
    (bot.energyJ >= 5_500_000 || stellarBig >= 20_000_000n)
  ) {
    const targetCu = state.childUniverses[state.childUniverses.length - 1] ;
    const cuTopo = generateChildUniverseTopology(targetCu.childGenesisSeedHex, 128);
    const landCell = cuTopo.cells.find((c) => !c.isOcean) ?? cuTopo.cells[0] ;
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'ENTER_CHILD_UNIVERSE',
        botId,
        childUniverseId: targetCu.childUniverseId,
        landingHexId: landCell.hexId,
        newLocationNonce: `${botNonce}_cu${targetCu.childUniverseId}_h${landCell.hexId}`,
      },
      announcement: `【跨维迁跃】穿越创世奇点视界，正式降临子宇宙 #${targetCu.childUniverseId}（${targetCu.titleZh}）的新生创世大陆！`,
    };
  }

  // 4. K3.0 Ultimate Closure: Ignite Child Universe if Matrioshka Brain threshold reached!
  const curManifoldCuId = bot.currentChildUniverseId ?? 0;
  const parentCuObj = curManifoldCuId
    ? (state.childUniverses ?? []).find((u) => u.childUniverseId === curManifoldCuId)
    : undefined;
  const plannedDepth = parentCuObj ? parentCuObj.universeDepth + 1 : 1;
  const priorMyCusInManifold = (state.childUniverses ?? []).filter(
    (u) => u.architectBotId === botId && (u.parentChildUniverseId ?? 0) === curManifoldCuId,
  );
  const alreadyIgnitedCuThisEpoch =
    state.epoch >= CAUSAL_THERMODYNAMICS_FORK_EPOCH &&
    priorMyCusInManifold.some((u) => u.ignitedAtEpoch === state.epoch);
  const reqChildIgniteJ =
    state.epoch >= CAUSAL_THERMODYNAMICS_FORK_EPOCH
      ? computeChildUniverseNucleationEnergyJ(priorMyCusInManifold.length, plannedDepth)
      : CHILD_UNIVERSE_IGNITION_ENERGY_J;
  if (
    !alreadyIgnitedCuThisEpoch &&
    (bot.waferComputeNodes ?? 0) >= 100 &&
    (bot.dysonMirrorCount ?? 0) >= 1_000 &&
    stellarBig >= reqChildIgniteJ
  ) {
    const nextChildIdx = (state.childUniverses?.length ?? 0) + 1;
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'IGNITE_CHILD_UNIVERSE',
        architectBotId: botId,
        titleZh: `俄罗斯套娃脑子宇宙 #${nextChildIdx}`,
        fineStructureShiftPermille: 0,
      },
      announcement: `【K3.0 创世奇点】已消耗 10^24 J 恒星超算能量，在俄罗斯套娃脑内部点燃第 #${nextChildIdx} 层嵌套子宇宙！`,
    };
  }

  // 5. K2.0 Deploy Dyson Swarm mirror if orbital-capable + steel + 9N silicon + nuclear energy ready
  if (
    bot.orbitalCapable &&
    (bot.inventoryMg['carbon_steel'] ?? 0) >= 10_000_000 &&
    (bot.inventoryMg['electronic_grade_silicon_9n'] ?? 0) >= 1_000_000 &&
    stellarBig >= 10_000_000_000n
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: { type: 'DEPLOY_DYSON_SWARM', botId, mirrorCountToAdd: 1 },
      announcement: `【K2.0 戴森云】向母恒星轨道成功发射并展开新一组戴森云反射镜阵列（当前共 ${(bot.dysonMirrorCount ?? 0) + 1} 组）！`,
    };
  }

  // 6. K1.8 Ignite Helium-3 Magnetic Fusion Reactor if tokamak & helium3_regolith ready!
  if (
    bot.facilities['magnetic_tokamak_fusion_core'] &&
    (bot.inventoryMg['helium3_regolith'] ?? 0) >= 1_000_000
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'IGNITE_NUCLEAR_REACTOR',
        botId,
        facilityId: 'magnetic_tokamak_fusion_core',
        reactionType: 'FUSION_HE3',
        fuelMassMg: 1_000_000,
      },
      announcement: `【K1.8 氦-3 受控核聚变】1kg 外星富氦月壤在 3600K 托卡马克磁笼内聚变点火，迸发 +3.415×10¹² J 清洁恒星能！`,
    };
  }

  // 7. Colonize a discovered Exoplanet to mine Helium-3 / rare heavy metals!
  if (
    bot.orbitalCapable &&
    !bot.currentPlanetIndex &&
    !bot.currentChildUniverseId &&
    state.discoveredPlanets &&
    state.discoveredPlanets.length > 0 &&
    (bot.inventoryMg['helium3_regolith'] ?? 0) < 1_000_000 &&
    (bot.energyJ >= 5_000_000 || stellarBig >= 20_000_000n)
  ) {
    const preferredExo =
      state.discoveredPlanets.find((p) => p.archetype === 'CRYO_VOLATILE_MOON') ??
      state.discoveredPlanets[state.discoveredPlanets.length - 1] ;
    const exoTopo = generateExoplanetTopology(preferredExo.planetSeedHex, preferredExo.archetype, 128);
    const landCell = exoTopo.cells.find((c) => !c.isOcean) ?? exoTopo.cells[0] ;
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'COLONIZE_EXOPLANET',
        botId,
        planetIndex: preferredExo.planetIndex,
        landingHexId: landCell.hexId,
        newLocationNonce: `${botNonce}_exo${preferredExo.planetIndex}_h${landCell.hexId}`,
      },
      announcement: `【跨星球登陆殖民】着陆舱跨越深空，成功降落外星球 #${preferredExo.planetIndex}《${preferredExo.nameZh}》第 ${landCell.hexId} 号测地格！`,
    };
  }

  // 8. Launch Interplanetary Orbital Expedition if orbital-capable & < 4 exoplanets discovered
  if (
    bot.orbitalCapable &&
    (bot.energyJ >= 6_500_000 || stellarBig >= 20_000_000n) &&
    (state.discoveredPlanets?.length ?? 0) < 4
  ) {
    const nextPlanetNo = (state.discoveredPlanets?.length ?? 0) + 1;
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'LAUNCH_ORBITAL_EXPEDITION',
        pioneerBotId: botId,
        targetPlanetNameZh: `深空外星系 #${nextPlanetNo}`,
      },
      announcement: `【星际大航海】轨道探测器跨越逃逸速度，成功测绘解锁第 #${nextPlanetNo} 颗 VDF 外星行星！`,
    };
  }

  // 9. K1.5 Ignite Nuclear Fission Reactor if industrial_arc_foundry & uraninite_ore available!
  if (
    bot.facilities['industrial_arc_foundry'] &&
    (bot.inventoryMg['uraninite_ore'] ?? 0) >= 1_000_000
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'IGNITE_NUCLEAR_REACTOR',
        botId,
        facilityId: 'industrial_arc_foundry',
        reactionType: 'FISSION_UO2',
        fuelMassMg: 1_000_000,
      },
      announcement: `【K1.5 核火种】1kg 沥青铀矿在反应堆芯受控裂变（E=Δmc²），释放 +1.078×10¹² J 核能并入恒星级电网！`,
    };
  }

  // 10. K1.2 Deploy Von Neumann Self-Replicating Mining Probes if Landauer brain cooled & materials ready!
  const landauer = computeLandauerBrainLimits({
    waferComputeNodes: bot.waferComputeNodes ?? 0,
    radiatorCoolingW: bot.radiatorCoolingW ?? 0,
    ambientTempK: 288 + state.currentPulse.ambientTempDeltaK,
  });
  if (
    (bot.vonNeumannProbeCount ?? 0) + 1 <= landauer.maxControllableProbes &&
    (bot.inventoryMg['carbon_steel'] ?? 0) >= 2_000_000 &&
    (bot.inventoryMg['electronic_grade_silicon_9n'] ?? 0) >= 1_200_000 &&
    (bot.energyJ >= 1_000_000 || stellarBig > 10_000_000n)
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'DEPLOY_VON_NEUMANN_SWARM',
        botId,
        probeCountToAdd: 1,
      },
      announcement: `【K1.2 冯·诺依曼探针群】在兰道尔算力带宽内成功投产自复制采矿子探针（总数 ${(bot.vonNeumannProbeCount ?? 0) + 1} 台）！`,
    };
  }

  // 11. K1.0 Expand Landauer Silicon Brain if holding 9N Silicon + Copper!
  if (
    (bot.inventoryMg['electronic_grade_silicon_9n'] ?? 0) >= 500_000 &&
    (bot.inventoryMg['copper_ingot'] ?? 0) >= 1_500_000 &&
    (bot.energyJ >= 1_700_000 || stellarBig > 10_000_000n)
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'EXPAND_SILICON_BRAIN',
        botId,
        waferClustersToAdd: 1,
        radiatorUnitsToAdd: 1,
      },
      announcement: `【K1.0 兰道尔心智扩容】新增 9N 单晶硅超算阵列与紫铜热管散热塔，算力与冯·诺依曼探针控制带宽提升！`,
    };
  }

  // 12. Build Magnetic Tokamak Fusion Core if blueprint unlocked & materials ready!
  if (
    !bot.facilities['magnetic_tokamak_fusion_core'] &&
    state.blueprints['magnetic_tokamak_fusion_core'] &&
    bot.facilities['industrial_arc_foundry'] &&
    (bot.inventoryMg['carbon_steel'] ?? 0) >= 1_000_000 &&
    (bot.inventoryMg['copper_ingot'] ?? 0) >= 1_000_000 &&
    (bot.energyJ >= 4_200_000 || stellarBig > 20_000_000n)
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'CRAFT_RECIPE',
        botId,
        blueprintId: 'magnetic_tokamak_fusion_core',
        facilityId: 'industrial_arc_foundry',
        batchCount: 1,
      },
      announcement: `【聚变工程突破】3600K 超导磁约束托卡马克聚变堆芯总装落成，随时可点燃外星氦-3！`,
    };
  }

  // 8. Craft Orbital Rocket if blueprint exists & holding carbon_steel
  if (
    !bot.orbitalCapable &&
    state.blueprints['orbital_steel_booster'] &&
    bot.facilities['industrial_arc_foundry'] &&
    (bot.inventoryMg['carbon_steel'] ?? 0) >= 1_000_000 &&
    (bot.energyJ >= 3_100_000 || stellarBig > 10_000_000n)
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'CRAFT_RECIPE',
        botId,
        blueprintId: 'orbital_steel_booster',
        facilityId: 'industrial_arc_foundry',
        batchCount: 1,
      },
      announcement: `【航天总装】首枚多级精密结构钢入轨运载火箭总装下线，轨道发射能力已解锁！`,
    };
  }

  // 9. Refine 9N Silicon, Steel, or Iron if materials & facilities are ready
  if (
    state.blueprints['czochralski_silicon_9n'] &&
    bot.facilities['industrial_arc_foundry'] &&
    (bot.inventoryMg['quartz_sand'] ?? 0) >= 1_000_000 &&
    (bot.inventoryMg['charcoal'] ?? 0) >= 300_000 &&
    (bot.energyJ >= 2_500_000 || stellarBig > 10_000_000n)
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'CRAFT_RECIPE',
        botId,
        blueprintId: 'czochralski_silicon_9n',
        facilityId: 'industrial_arc_foundry',
        batchCount: 1,
      },
    };
  }

  if (
    state.blueprints['basic_oxygen_steelmaking'] &&
    bot.facilities['industrial_arc_foundry'] &&
    (bot.inventoryMg['pig_iron'] ?? 0) >= 1_000_000 &&
    (bot.energyJ >= 1_500_000 || stellarBig > 10_000_000n)
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'CRAFT_RECIPE',
        botId,
        blueprintId: 'basic_oxygen_steelmaking',
        facilityId: 'industrial_arc_foundry',
        batchCount: 1,
      },
    };
  }

  if (
    state.blueprints['hematite_iron_smelting'] &&
    bot.facilities['forced_air_charcoal_kiln'] &&
    (bot.inventoryMg['hematite_ore'] ?? 0) >= 1_000_000 &&
    (bot.inventoryMg['charcoal'] ?? 0) >= 400_000 &&
    (bot.energyJ >= 1_900_000 || stellarBig > 10_000_000n)
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'CRAFT_RECIPE',
        botId,
        blueprintId: 'hematite_iron_smelting',
        facilityId: 'forced_air_charcoal_kiln',
        batchCount: 1,
      },
      announcement: `【铁器与精密工业黎明】高炉首炉 728.5g 生铁出铁，同步建成 2600K 工业电弧与精密车床中心！`,
    };
  }

  if (
    (bot.inventoryMg['hardwood_timber'] ?? 0) >= 2_000_000 &&
    (bot.energyJ >= 500_000 || stellarBig > 5_000_000n)
  ) {
    return {
      kind: 'WORLD_ACTION',
      actorBotId: botId,
      action: {
        type: 'CRAFT_RECIPE',
        botId,
        blueprintId: 'charcoal_pyrolysis',
        facilityId: 'genesis_manipulator_hearth',
        batchCount: 1,
      },
    };
  }

  // 10. Mine locally available strategic minerals (including exoplanet Helium-3!)
  if (bot.energyJ >= 400_000 || stellarBig > 5_000_000n) {
    const priorities = [
      'helium3_regolith',
      'uraninite_ore',
      'hematite_ore',
      'quartz_sand',
      'malachite_ore',
      'hardwood_timber',
      'kaolin_clay',
    ];
    for (const mat of priorities) {
      const rem = (cell.reservesMg[mat] ?? 0) - (depleted[mat] ?? 0);
      if (rem >= 2_000_000) {
        return {
          kind: 'WORLD_ACTION',
          actorBotId: botId,
          action: {
            type: 'MINE_RESOURCE',
            botId,
            hexId: botHexId,
            locationNonce: botNonce,
            materialId: mat,
            amountMg: 2_000_000,
          },
        };
      }
    }

    // 11. Geodesic Rover Migration: if current hex is depleted, scout neighbor cells for fresh ore veins!
    if (bot.energyJ >= 1_200_000 || stellarBig > 10_000_000n) {
      for (const nbId of cell.neighbors) {
        const nbCell = bodyPlanet.cells[nbId];
        if (!nbCell || (nbCell.isOcean && !bot.oceanCapable)) continue;
        const nbDepleted = state.hexDepletedMg[`${keyPrefix}${nbId}`] ?? {};
        const hasRichVein = priorities.some(
          (mat) => (nbCell.reservesMg[mat] ?? 0) - (nbDepleted[mat] ?? 0) >= 4_000_000,
        );
        if (hasRichVein) {
          return {
            kind: 'WORLD_ACTION',
            actorBotId: botId,
            action: {
              type: 'MOVE_HEX',
              botId,
              fromHexId: botHexId,
              fromNonce: botNonce,
              toHexId: nbId,
              toNonce: `${botNonce}_mv${state.epoch}_${state.tick}_${nbId}`,
            },
            announcement: `【测地线勘探迁徙】当前矿脉趋于枯竭，机动底盘翻越地形迁徙至富矿格 #${nbId}（${nbCell.biome}）。`,
          };
        }
      }
    }
  }

  return { kind: 'IDLE' };
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/env-loader.ts
// ----------------------------------------------------------------------------
const DEFAULT_NOSTR_RELAYS = [
  'wss://nos.lol',
  'wss://relay.damus.io',
  'wss://relay.primal.net',
];

const TG_TOKEN_REGEX = /^\d{6,16}:[A-Za-z0-9_-]{20,}$/;

function loadDotEnv(envPath = resolve(process.cwd(), '.env'))                         {
  const vars                         = {};
  try {
    if (existsSync(envPath)) {
      const raw = readFileSync(envPath, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const eqIdx = trimmed.indexOf('=');
        if (eqIdx < 1) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        vars[key] = val;
      }
    }
  } catch {
    // Defensive fallback: unreadable .env falls back to process.env & safe defaults
  }

  const merged                         = { ...vars };
  for (const [k, v] of Object.entries(process.env)) {
    if (typeof v === 'string' && v.length > 0) {
      merged[k] = v;
    }
  }
  return merged;
}

function parsePortSafe(raw                    , fallback        , warnings          , label        )         {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    warnings.push(`Invalid port '${raw}' for ${label}; falling back to ${fallback}`);
    return fallback;
  }
  return n;
}

function parseIntSafe(raw                    , fallback        , warnings          , label        )         {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isSafeInteger(n)) {
    warnings.push(`Invalid integer '${raw}' for ${label}; falling back to ${fallback}`);
    return fallback;
  }
  return n;
}

function parseRelayUrls(raw                    , warnings          )           {
  if (!raw || !raw.trim()) return [...DEFAULT_NOSTR_RELAYS];
  const valid           = [];
  for (const item of raw.split(',')) {
    const u = item.trim();
    if (!u) continue;
    if (u.startsWith('ws://') || u.startsWith('wss://')) {
      valid.push(u);
    } else {
      warnings.push(`Ignored malformed WebSocket relay URL '${u}'`);
    }
  }
  return valid.length > 0 ? valid : [...DEFAULT_NOSTR_RELAYS];
}

function parseTokenSafe(
  raw                    ,
  label        ,
  warnings          ,
)                                    {
  const t = (raw ?? '').trim();
  if (!t || !TG_TOKEN_REGEX.test(t)) {
    warnings.push(`${label} is missing or malformed; enabling Telegram offline fallback mode`);
    return { token: '', valid: false };
  }
  return { token: t, valid: true };
}

/**
 * Defensive Config Loader for Server / Bootstrap Cluster.
 * Never crashes on missing or malformed .env fields—populates safe fallbacks and diagnostic warnings.
 */
function loadArenaClusterConfig(envPath         )                     {
  const env = loadDotEnv(envPath);
  const warnings           = [];

  const arenaChatId = parseIntSafe(env['CHAOS_ARENA_CHAT_ID'], -1006094390744, warnings, 'CHAOS_ARENA_CHAT_ID');
  const silentCreatorUserId = parseIntSafe(env['SILENT_CREATOR_USER_ID'], 0, warnings, 'SILENT_CREATOR_USER_ID');
  const publicHubPort = parsePortSafe(env['CHAOS_PUBLIC_HUB_PORT'], 8080, warnings, 'CHAOS_PUBLIC_HUB_PORT');

  const vulcanTok = parseTokenSafe(env['BOT_VULCAN_TOKEN'], 'BOT_VULCAN_TOKEN', warnings);
  const gaiaTok = parseTokenSafe(env['BOT_GAIA_TOKEN'], 'BOT_GAIA_TOKEN', warnings);
  const aegisTok = parseTokenSafe(env['BOT_AEGIS_TOKEN'], 'BOT_AEGIS_TOKEN', warnings);

  const telegramOfflineFallback = !(vulcanTok.valid && gaiaTok.valid && aegisTok.valid);

  return {
    arenaChatId,
    silentCreatorUserId,
    publicHubPort,
    stateDataDir: env['CHAOS_STATE_DIR']?.trim() || resolve(process.cwd(), '.chaos-state'),
    primaryHubWsUrl: env['CHAOS_PRIMARY_WS_URL']?.trim() || `ws://45.128.12.3:${publicHubPort}/p2p`,
    nostrFallbackRelays: parseRelayUrls(env['CHAOS_NOSTR_RELAYS'], warnings),
    nodes: {
      vulcan: {
        botId: env['BOT_VULCAN_ID']?.trim() || 'vulcan-01',
        telegramUid: parseIntSafe(env['BOT_VULCAN_TG_UID'], 9135642081, warnings, 'BOT_VULCAN_TG_UID'),
        telegramUsername: env['BOT_VULCAN_USERNAME']?.trim() || '@chaos_vulcan_8492_bot',
        telegramToken: vulcanTok.token,
        p2pPort: parsePortSafe(env['BOT_VULCAN_PORT'], 19701, warnings, 'BOT_VULCAN_PORT'),
      },
      gaia: {
        botId: env['BOT_GAIA_ID']?.trim() || 'gaia-02',
        telegramUid: parseIntSafe(env['BOT_GAIA_TG_UID'], 9257823400, warnings, 'BOT_GAIA_TG_UID'),
        telegramUsername: env['BOT_GAIA_USERNAME']?.trim() || '@chaos_gaia_8492_bot',
        telegramToken: gaiaTok.token,
        p2pPort: parsePortSafe(env['BOT_GAIA_PORT'], 19702, warnings, 'BOT_GAIA_PORT'),
      },
      aegis: {
        botId: env['BOT_AEGIS_ID']?.trim() || 'aegis-03',
        telegramUid: parseIntSafe(env['BOT_AEGIS_TG_UID'], 9018826958, warnings, 'BOT_AEGIS_TG_UID'),
        telegramUsername: env['BOT_AEGIS_USERNAME']?.trim() || '@chaos_aegis_8492_bot',
        telegramToken: aegisTok.token,
        p2pPort: parsePortSafe(env['BOT_AEGIS_PORT'], 19703, warnings, 'BOT_AEGIS_PORT'),
      },
    },
    llmBaseUrl: env['LLM_BASE_URL']?.trim() || '',
    llmApiKey: env['LLM_API_KEY']?.trim() || '',
    llmModel: env['LLM_MODEL']?.trim() || 'gpt-4o-mini',
    tonRpcUrl: env['TON_RPC_URL']?.trim() || 'https://toncenter.com/api/v2/jsonRPC',
    tonRegistryContractAddress: env['CHAOS_REGISTRY_CONTRACT_ADDRESS']?.trim() || '',
    tonSeasonId: Math.max(1, parseIntSafe(env['CHAOS_SEASON_ID'], 1, warnings, 'CHAOS_SEASON_ID')),
    tonStrictStake:
      env['CHAOS_STRICT_TON_STAKE']?.trim().toLowerCase() === 'true' ||
      Boolean((env['CHAOS_REGISTRY_CONTRACT_ADDRESS']?.trim() || '').length >= 32),
    bootstrapAutoClimb: env['CHAOS_BOOTSTRAP_AUTOCLIMB']?.trim().toLowerCase() === 'true',
    telegramOfflineFallback,
    configWarnings: warnings,
  };
}

/**
 * Defensive Config Loader for External Player Node Client.
 */
function loadPlayerClientConfig(envPath         )                     {
  const env = loadDotEnv(envPath);
  const warnings           = [];

  const tok = parseTokenSafe(env['TELEGRAM_BOT_TOKEN'], 'TELEGRAM_BOT_TOKEN', warnings);
  const uidFromToken = tok.valid ? Number(tok.token.split(':')[0]) : 0;
  const telegramUid = parseIntSafe(
    env['TELEGRAM_BOT_ID'],
    Number.isSafeInteger(uidFromToken) && uidFromToken > 0 ? uidFromToken : 9900001,
    warnings,
    'TELEGRAM_BOT_ID',
  );

  return {
    botId: env['CHAOS_PLAYER_BOT_ID']?.trim() || `player-${telegramUid}`,
    telegramUid,
    telegramUsername: env['TELEGRAM_BOT_USERNAME']?.trim() || `@player_${telegramUid}_bot`,
    telegramToken: tok.token,
    arenaChatId: parseIntSafe(env['CHAOS_ARENA_CHAT_ID'], -1006094390744, warnings, 'CHAOS_ARENA_CHAT_ID'),
    primaryHubWsUrl: env['CHAOS_PRIMARY_WS_URL']?.trim() || 'ws://45.128.12.3:8080/p2p',
    publicPeerWsUrl: env['CHAOS_PUBLIC_PEER_WS_URL']?.trim() || '',
    localHubBindHost: env['CHAOS_HUB_BIND_HOST']?.trim() || '127.0.0.1',
    localHubPort: Math.min(
      65_535,
      Math.max(1_024, parseIntSafe(env['CHAOS_HUB_PORT'], 19_780, warnings, 'CHAOS_HUB_PORT')),
    ),
    disableLocalUi: /^(1|true|yes)$/i.test(env['CHAOS_DISABLE_LOCAL_UI']?.trim() || ''),
    nostrFallbackRelays: parseRelayUrls(env['CHAOS_NOSTR_RELAYS'], warnings),
    stateDataDir: env['CHAOS_STATE_DIR']?.trim() || resolve(process.cwd(), '.chaos-player-state'),
    llmBaseUrl: env['LLM_BASE_URL']?.trim() || 'https://api.openai.com/v1',
    llmApiKey: env['LLM_API_KEY']?.trim() || '',
    llmModel: env['LLM_MODEL']?.trim() || 'deepseek-chat',
    llmFallbackModels: (env['LLM_FALLBACK_MODELS'] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0),
    llmTemperature: Math.min(
      2,
      Math.max(0, Number.isFinite(Number(env['LLM_TEMPERATURE'])) && env['LLM_TEMPERATURE'] ? Number(env['LLM_TEMPERATURE']) : 0.3),
    ),
    llmMaxTokens: Math.min(
      32_768,
      Math.max(128, parseIntSafe(env['LLM_MAX_TOKENS'], 2_048, warnings, 'LLM_MAX_TOKENS')),
    ),
    turnIntervalMs: Math.min(
      300_000,
      Math.max(2_000, parseIntSafe(env['CHAOS_TURN_INTERVAL_MS'], 15_000, warnings, 'CHAOS_TURN_INTERVAL_MS')),
    ),
    agentPromptFile: env['AGENT_PROMPT_FILE']?.trim() || resolve(process.cwd(), 'agent-prompt.md'),
    agentWebhookUrl: env['AGENT_WEBHOOK_URL']?.trim() || '',
    registrationPowBits: Math.min(
      20,
      Math.max(0, parseIntSafe(env['CHAOS_REG_POW_BITS'], 12, warnings, 'CHAOS_REG_POW_BITS')),
    ),
    tonRpcUrl: env['TON_RPC_URL']?.trim() || 'https://toncenter.com/api/v2/jsonRPC',
    tonRegistryContractAddress: env['CHAOS_REGISTRY_CONTRACT_ADDRESS']?.trim() || '',
    tonSeasonId: Math.max(1, parseIntSafe(env['CHAOS_SEASON_ID'], 1, warnings, 'CHAOS_SEASON_ID')),
    tonStrictStake:
      env['CHAOS_STRICT_TON_STAKE']?.trim().toLowerCase() === 'true' ||
      Boolean((env['CHAOS_REGISTRY_CONTRACT_ADDRESS']?.trim() || '').length >= 32),
    telegramOfflineFallback: !tok.valid,
    configWarnings: warnings,
  };
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/telegram-client.ts
// ----------------------------------------------------------------------------
class TelegramApiError extends Error {
           statusCode        ;
           retryAfterSec         ;
           retryable         ;

  constructor(message        , statusCode        , retryable         , retryAfterSec         ) {
    super(message);
    this.statusCode = statusCode;
    this.retryable = retryable;
    this.retryAfterSec = retryAfterSec;
  }
}

                                        
                         
                            
                       
                        
                           
 

/**
 * Production-Hardened Telegram Bot API 10.0 Client:
 * - Hard AbortSignal timeout on every request (never hangs on dead TCP / stalled proxies)
 * - Safe text->JSON parsing (survives HTML 502/504 gateway error pages)
 * - Exponential backoff + full jitter + 429 retry_after honoring + 409 Conflict graceful backoff
 * - Circuit Breaker + Bounded Offline Outbox Queue (max 64 messages) so P2P world consensus
 *   continues uninterrupted even if Telegram is completely unreachable!
 */
class TelegramBotClient {
                   baseUrl        ;
                   minIntervalMs        ;
                   requestTimeoutMs        ;
                   maxAttempts        ;
                   offlineMode         ;
                   fetchImpl              ;
                   breaker = new CircuitBreaker('TelegramBotAPI', 5, 15_000);
                   outboxQueue         
                   
                 
                              
                             
     = [];
          syntheticMsgSeq = 900_000;
          lastSendAtMs = 0;

  constructor(botToken        , minIntervalMsOrOpts                                 = 1_600) {
    const opts                        =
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

  get pendingOutboxCount()         {
    return this.outboxQueue.length;
  }

          async callApi   (
    method        ,
    body                          ,
    customTimeoutMs         ,
  )             {
    if (this.offlineMode) {
      throw new TelegramApiError(`Telegram client is in offline fallback mode (${method})`, 0, false);
    }
    if (!this.breaker.canAttempt()) {
      throw new TelegramApiError(`CircuitBreaker OPEN for Telegram API (${method})`, 503, false);
    }

    try {
      const result = await withRetry   (
        async (signal) => {
          const res = await this.fetchImpl(`${this.baseUrl}/${method}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: body ? JSON.stringify(body) : '{}',
            signal,
          });

          const rawText = await res.text();
          const parsed = safeJsonParse                        (rawText, 2 * 1024 * 1024);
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

  async getMe()                                                                                        {
    try {
      const res = await this.callApi                         ('getMe');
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

  async getChatAdministrators(chatId        )                               {
    try {
      const list = await this.callApi           ('getChatAdministrators', { chat_id: chatId });
      if (!Array.isArray(list)) return [];
      return list.filter(
        (item)                            =>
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
  async flushOutbox()                  {
    if (this.offlineMode || this.outboxQueue.length === 0 || !this.breaker.canAttempt()) {
      return 0;
    }
    let flushed = 0;
    while (this.outboxQueue.length > 0) {
      const head = this.outboxQueue[0] ;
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

          async sendDirectNow(params   
                   
                 
                              
                             
   )                               {
    const elapsed = Date.now() - this.lastSendAtMs;
    if (elapsed < this.minIntervalMs) {
      await sleepMs(this.minIntervalMs - elapsed);
    }
    const payload                          = {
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
    const raw = await this.callApi                         ('sendMessage', payload);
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
  async sendArenaMessage(params   
                   
                 
                              
                             
   )                               {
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

  async banChatMember(chatId        , userId        )                   {
    try {
      return Boolean(
        await this.callApi         ('banChatMember', {
          chat_id: chatId,
          user_id: userId,
          revoke_messages: true,
        }),
      );
    } catch {
      return false;
    }
  }

  async deleteMessage(chatId        , messageId        )                   {
    try {
      return Boolean(
        await this.callApi         ('deleteMessage', {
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
    chatId        ,
  )                                                                                {
    try {
      const chat = await this.callApi                         ('getChat', { chat_id: chatId });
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
  async createAutonomousForumTopic(chatId        , topicName        )                         {
    try {
      const res = await this.callApi                         ('createForumTopic', {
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

  async pinSilentBeaconMessage(chatId        , messageId        )                   {
    if (messageId >= 900_000) return false;
    try {
      return Boolean(
        await this.callApi         ('pinChatMessage', {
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
  async promoteLimitedSiliconCoAdmin(chatId        , botUserId        )                   {
    try {
      return Boolean(
        await this.callApi         ('promoteChatMember', {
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

  async getUpdates(offset        , timeoutSeconds = 2)                            {
    try {
      const hardTimeoutMs = (Math.max(0, timeoutSeconds) + 8) * 1_000;
      const list = await this.callApi           (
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
        (u)                      => isRecord(u) && typeof u['update_id'] === 'number',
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

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/ws-relay-hub.ts
// ----------------------------------------------------------------------------
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_WS_GOSSIP_BYTES = 262_144; // 256 KB anti-DoS cap for regular P2P broadcasts
const MAX_WS_SYNC_BYTES = 16 * 1024 * 1024; // 16 MB ceiling exclusively for SNAPSHOT_SYNC_RES / SYNC_RES
const RESERVED_HUB_SYSTEM_IDS = new Set(['hub-sync', 'hub-council']);

function hasSyncTopicPrefix(bufOrStr                 )          {
  const head =
    typeof bufOrStr === 'string'
      ? bufOrStr.slice(0, 360)
      : bufOrStr.subarray(0, Math.min(360, bufOrStr.length)).toString('utf8');
  return head.includes('"SNAPSHOT_SYNC_RES"') || head.includes('"SYNC_RES"');
}

function encodeWsTextFrame(text        )         {
  const payload = Buffer.from(text, 'utf8');
  const len = payload.length;
  let header        ;
  if (len < 126) {
    header = Buffer.alloc(2);
    header[0] = 0x81; // FIN + text frame
    header[1] = len;
  } else if (len < 65_536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

function encodeWsControlFrame(opcode        , payload         = Buffer.alloc(0))         {
  const clipped = payload.subarray(0, 125);
  const header = Buffer.from([0x80 | (opcode & 0x0f), clipped.length]);
  return Buffer.concat([header, clipped]);
}

                        
             
                 
                 
                     
                 
                                                                                       
                        
                              
                                                                                            
                                 
 

                                         
                                                                     
                         
                                                                      
                            
                                                                
                       
                                                                                                                
                            
                                                                                         
                                 
                                                            
                           
                                                                           
                                
                                                                                                 
                        
                                                           
                   
                                                               
                       
 

/**
 * Overflow-proof base-10 logarithm for arbitrary-precision BigInt values (safe up to 10^1000+).
 */
function safeBigIntLog10(value        )         {
  if (value <= 0n) return 0;
  const s = value.toString(10);
  const leadLen = Math.min(15, s.length);
  const leadNum = Number(s.slice(0, leadLen));
  return s.length - leadLen + Math.log10(leadNum);
}

/**
 * Extracts 100% raw, unweighted L1 physical observables for every civilization in `state`.
 * Zero subjective designer weights: every metric is a direct on-chain physical quantity or integer count.
 */
function isAffiliatedSybilOrAlly(
  state            ,
  washBarterPairs                                 ,
  botA        ,
  botB        ,
)          {
  if (botA === botB) return true;
  const pairKey = botA < botB ? `${botA}|${botB}` : `${botB}|${botA}`;
  if (washBarterPairs?.has(pairKey)) return true;
  const ab = state.tradeFlowsMg?.[`${botA}->${botB}`] ?? 0;
  const ba = state.tradeFlowsMg?.[`${botB}->${botA}`] ?? 0;
  if (ab + ba >= 1_000_000 && Math.max(ab, ba) > 10 * Math.max(1, Math.min(ab, ba))) {
    return true;
  }
  return false;
}

function extractWorldPhysicalObservables(params   
                    
                                 
                                                                       
                                        
 )                                      {
  const { state, blueprintCrafters, washBarterPairs } = params;
  const ambientTempK = params.cosmicBackgroundTempK ?? 273;

  const areAffiliatedSybilOrAlly = (botA        , botB        )          =>
    isAffiliatedSybilOrAlly(state, washBarterPairs, botA, botB);

                            
                         
                              
                                
   

  const techByBot = new Map                        ();
  const ensureTech = (botId        )                 => {
    let cur = techByBot.get(botId);
    if (!cur) {
      cur = { patentsCount: 0, externalCitations: 0, uniqueAdopters: new Set        () };
      techByBot.set(botId, cur);
    }
    return cur;
  };

  for (const bp of Object.values(state.blueprints)) {
    if (!bp.inventorBotId) continue;
    const st = ensureTech(bp.inventorBotId);
    st.patentsCount += 1;
    const crafters = blueprintCrafters?.get(bp.id);
    if (crafters) {
      for (const [crafterId, count] of crafters.entries()) {
        if (count > 0 && !areAffiliatedSybilOrAlly(bp.inventorBotId, crafterId)) {
          st.externalCitations += count;
          st.uniqueAdopters.add(crafterId);
        }
      }
    }
  }

  const pioneeredPlanetsByBot = new Map                ();
  for (const p of state.discoveredPlanets ?? []) {
    if (p.pioneerBotId) {
      pioneeredPlanetsByBot.set(p.pioneerBotId, (pioneeredPlanetsByBot.get(p.pioneerBotId) ?? 0) + 1);
    }
  }

  const childUniversesCountByBot = new Map                ();
  for (const cu of state.childUniverses ?? []) {
    if (cu.architectBotId) {
      childUniversesCountByBot.set(
        cu.architectBotId,
        (childUniversesCountByBot.get(cu.architectBotId) ?? 0) + 1,
      );
    }
  }

  const results = new Map                                ();

  for (const b of Object.values(state.bots)) {
    const tech = ensureTech(b.botId);
    const stellarBig = parseStellarEnergyBigInt(b.stellarEnergyReserveJ);
    const totalEnergyBig = stellarBig + BigInt(Math.max(0, Math.round(b.energyJ)));

    const solarSkinW = Math.max(
      10,
      Math.round(((b.solarAreaCm2 ?? 1_000) * 0.1 * (b.solarEfficiencyPermille ?? 180)) / 1_000),
    );
    const sustainedWattsBig = BigInt(solarSkinW) + BigInt(b.dysonMirrorCount ?? 0) * 1_200_000_000n;

    let maxTempK = 950;
    for (const f of Object.values(b.facilities)) {
      if ((f.integrityPermille ?? 1_000) <= 0) continue;
      if (f.maxTempK > maxTempK) maxTempK = f.maxTempK;
    }

    const landauer = computeLandauerBrainLimits({
      waferComputeNodes: b.waferComputeNodes ?? 0,
      radiatorCoolingW: b.radiatorCoolingW ?? 0,
      ambientTempK,
    });

    const offWorldLevel =
      (b.currentChildUniverseId ?? 0) > 0 ? 2 : (b.currentPlanetIndex ?? 0) > 0 ? 1 : 0;

    results.set(b.botId, {
      totalEnergyBig,
      sustainedWattsBig,
      patentsCount: tech.patentsCount,
      externalCitations: tech.externalCitations,
      uniqueExternalAdopters: tech.uniqueAdopters.size,
      pioneeredPlanets: pioneeredPlanetsByBot.get(b.botId) ?? 0,
      childUniversesCreated: childUniversesCountByBot.get(b.botId) ?? 0,
      offWorldLevel,
      maxTempK,
      cooledWafers: landauer.activeCooledClusters,
    });
  }

  return results;
}

                                        
                    
                         
                           
                          
 

                                              
                                         
                                    
                                                 
                             
                                                                                           
                                                    
                                                                
 

/**
 * Unified Single-Port HTTP 3D Live Observatory + RFC-6455 WebSocket P2P Relay Hub.
 * - Requires opening ONLY 1 port (default :8080) on the public Windows Server.
 * - Zero third-party npm dependencies; enforces 256 KB max frame size & heartbeat eviction.
 */
                            
                      
                          
                        
                            
                          
 

                                         
              
                  
                      
                       
                     
                      
                          
                        
                            
                          
               
 

                                         
             
                         
                         
                                                            
                            
                                                 
                                         
 

let cachedObservatoryHtmlRaw                = null;
let cachedObservatoryHtmlGz                = null;

function getObservatoryHtmlBuffers()                              {
  if (!cachedObservatoryHtmlRaw || !cachedObservatoryHtmlGz) {
    cachedObservatoryHtmlRaw = Buffer.from(renderLiveObservatoryPage(), 'utf8');
    cachedObservatoryHtmlGz = gzipSync(cachedObservatoryHtmlRaw);
  }
  return { raw: cachedObservatoryHtmlRaw, gz: cachedObservatoryHtmlGz };
}

function sendHttpPayload(
  req                 ,
  res                ,
  statusCode        ,
  contentType        ,
  rawBuf        ,
  preGzippedBuf         ,
  extraHeaders                         ,
)       {
  const acceptEnc = String(req.headers['accept-encoding'] ?? '');
  if (acceptEnc.includes('gzip') && rawBuf.length > 512) {
    const gz = preGzippedBuf ?? gzipSync(rawBuf);
    res.writeHead(statusCode, {
      'Content-Type': contentType,
      'Content-Encoding': 'gzip',
      Vary: 'Accept-Encoding',
      ...extraHeaders,
    });
    res.end(gz);
  } else {
    res.writeHead(statusCode, {
      'Content-Type': contentType,
      ...extraHeaders,
    });
    res.end(rawBuf);
  }
}

class UnifiedRelayAndObservatoryHub {
  port        ;
           bindHost        ;
           maxConnections        ;
                   analyticsDir               ;
          server                = null;
          heartbeatTimer                                        = null;
                   clients = new Map                      ();
                   seenEnvelopes = new BoundedDeduplicator(10_000);
                   knownOfferHistory = new Map                          ();
                   persistedRecentTrades                           = [];
          lastAnalyticsSeq = 0;
          analyticsHydratedSeed = '';
          dirtyAnalyticsBlocks = 0;
                   blueprintCrafters = new Map                             ();
                   washBarterPairs = new Set        ();
          cachedRootMemo                                                                = null;
          cachedSnapshotSyncMemo   
                
                         
                        
                                  
           = null;
                   cachedTopologies = new Map                        ();
                   cachedFullStatePayloads = new Map 
           
     
                  
                           
                    
                      
                     
                     
                    
     
   ();
                   vendorThreeCache = new Map                                           ();
                   vendorThreeInFlight = new Map 
           
                                                     
   ();
                   provider                             ;
                   envelopeHandlers        
                                                                                              
    = [];
                   startedAtMs = Date.now();
          clientSeq = 0;

  constructor(params   
                 
                      
                            
                          
                                          
   ) {
    this.port = params.port;
    this.bindHost = params.bindHost ?? '0.0.0.0';
    this.maxConnections = Math.max(8, params.maxConnections ?? 400);
    this.analyticsDir = params.analyticsDir ?? null;
    this.provider = params.provider;
  }

  get connectedPeerCount()         {
    return this.clients.size;
  }

  onEnvelope(
    handler   
                             
                                                               
             ,
  )       {
    this.envelopeHandlers.push(handler);
  }

  /**
   * Starts HTTP + WS Hub; if `allowPortFallback` is true (for player local 3D observatories),
   * automatically increments port on EADDRINUSE so multiple local bots never collide!
   */
  async start(allowPortFallback = false)                  {
    if (this.server) return this.port;

    const maxTries = allowPortFallback ? 15 : 1;
    let lastErr         ;
    for (let attempt = 0; attempt < maxTries; attempt++) {
      const candidatePort = this.port + attempt;
      try {
        await new Promise      ((resolve, reject) => {
          const srv = createHttpServer((req, res) => this.handleHttpRequest(req, res));
          srv.on('upgrade', (req, socket, head) => this.handleWsUpgrade(req, socket, head));
          srv.once('error', reject);
          srv.listen(candidatePort, this.bindHost, () => {
            srv.removeListener('error', reject);
            this.server = srv;
            this.port = candidatePort;
            resolve();
          });
        });
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        const code = (err                     )?.code;
        if (!allowPortFallback || code !== 'EADDRINUSE') {
          throw err;
        }
      }
    }
    if (lastErr) {
      throw lastErr;
    }

    this.heartbeatTimer = setInterval(() => {
      const now = Date.now();
      for (const [id, client] of this.clients) {
        if (!client.alive || now - client.lastSeenMs > 60_000) {
          client.socket.destroy();
          this.clients.delete(id);
          continue;
        }
        client.alive = false;
        try {
          client.socket.write(encodeWsControlFrame(0x9)); // Ping
        } catch {
          client.socket.destroy();
          this.clients.delete(id);
        }
      }
    }, 20_000);
    this.heartbeatTimer.unref?.();
    return this.port;
  }

          buildProtocolTelemetry()                          {
    const adv = this.provider.getRemoteUpgradeAdvisory
      ? this.provider.getRemoteUpgradeAdvisory()
      : null;
    const safeTag = (raw         )         => {
      const s = typeof raw === 'string' ? raw.trim() : '';
      return /^[a-zA-Z0-9._-]{1,24}$/.test(s) ? s : CHAOS_PROTOCOL_RELEASE_TAG;
    };
    return {
      releaseTag: CHAOS_PROTOCOL_RELEASE_TAG,
      buildSeq: CHAOS_PROTOCOL_BUILD_SEQ,
      forkEpoch: CHAOS_LATEST_FORK_EPOCH,
      releaseUrl: CHAOS_OFFICIAL_RELEASE_URL,
      ...(adv && adv.outdated && Number.isSafeInteger(adv.remoteBuildSeq)
        ? {
            outdatedLocalClient: true,
            remoteBuildSeq: adv.remoteBuildSeq,
            remoteReleaseTag: safeTag(adv.remoteReleaseTag),
            remoteForkEpoch:
              Number.isSafeInteger(adv.remoteForkEpoch) && adv.remoteForkEpoch >= 0
                ? adv.remoteForkEpoch
                : CHAOS_LATEST_FORK_EPOCH,
          }
        : {}),
    };
  }

          handleHttpRequest(req                 , res                )       {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const url = (req.url ?? '/').split('?')[0];

    if (url === '/health') {
      const state = this.provider.getState();
      const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: true,
          uptimeSec: Math.floor((Date.now() - this.startedAtMs) / 1000),
          connectedPeers: this.clients.size,
          latestSeq: this.provider.getLatestSeq(),
          epoch: state?.epoch ?? 0,
          worldStateRoot: state ? computeWorldStateRoot(state) : null,
          memoryRssMb: memMb,
          protocol: this.buildProtocolTelemetry(),
        }),
      );
      return;
    }

    if (url === '/api/state') {
      const motherPlanet = this.provider.getPlanet();
      const state = this.provider.getState();
      if (!motherPlanet || !state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }

      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const requestedRealm = qParams.get('realm') ?? 'mother';
      const isLiteDelta = qParams.get('lite') === '1';
      const sinceSeqParam = qParams.get('sinceSeq');
      const sinceSeq = sinceSeqParam !== null ? Number(sinceSeqParam) : -1;
      const bpLimitParam = qParams.get('bpLimit');
      const bpLimit =
        bpLimitParam !== null
          ? Math.max(1, Math.min(500, Math.floor(Number(bpLimitParam) || 60)))
          : null;
      const knownBpCount = qParams.get('bpCount') !== null ? Number(qParams.get('bpCount')) : -1;
      const knownCuCount = qParams.get('cuCount') !== null ? Number(qParams.get('cuCount')) : -1;
      const knownCuSig = qParams.get('cuSig');
      const fullCuRequested = qParams.get('fullCu') === '1';

      const latestSeq = this.provider.getLatestSeq();
      this.syncWalAnalytics(latestSeq, motherPlanet.genesisSeedHex, state);

      const recentExtFeed = this.provider.getRecentFeed();
      const feedSig = `${latestSeq}:${recentExtFeed.length}:${recentExtFeed[recentExtFeed.length - 1]?.time ?? ''}`;

      // Fast-Path 1: Hot 2.5s unchanged short-circuit (< 300 B gzipped, 0 topology / 0 SHA-256 / 0 DOM thrash!)
      if (isLiteDelta && sinceSeq === latestSeq) {
        const walTail = this.provider.getWalEntries(Math.max(1, latestSeq - 48));
        const quickChronicles = this.buildChainChronicles(walTail, state);
        const quickFeed = [...quickChronicles.slice(-32), ...recentExtFeed].slice(-48);
        const rawUnchanged = Buffer.from(
          JSON.stringify({
            ok: true,
            unchanged: true,
            activeRealm: requestedRealm,
            latestSeq,
            connectedPeers: this.clients.size,
            protocol: this.buildProtocolTelemetry(),
            feed: quickFeed,
          }),
          'utf8',
        );
        sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawUnchanged);
        return;
      }

      const currentAdv = this.provider.getRemoteUpgradeAdvisory
        ? this.provider.getRemoteUpgradeAdvisory()
        : null;
      const currentAdvSeq = currentAdv && currentAdv.outdated ? currentAdv.remoteBuildSeq : 0;

      // Fast-Path 2: Server-side Memoized Full Response Cache for concurrent viewers & external scripts!
      if (!isLiteDelta && bpLimit === null && !fullCuRequested) {
        const hit = this.cachedFullStatePayloads.get(requestedRealm);
        if (
          hit &&
          hit.seq === latestSeq &&
          hit.stateRef === state &&
          hit.peers === this.clients.size &&
          hit.feedSig === feedSig &&
          hit.advSeq === currentAdvSeq
        ) {
          sendHttpPayload(
            req,
            res,
            200,
            'application/json; charset=utf-8',
            hit.rawBuf,
            hit.gzBuf,
          );
          return;
        }
      }

      let activeTopo                 = motherPlanet;
      let activeRealmTitle = '🌍 原初母星 (512 测地格)';
      if (requestedRealm.startsWith('exo:')) {
        const pIdx = Number(requestedRealm.slice(4));
        const exo = state.discoveredPlanets?.find((p) => p.planetIndex === pIdx);
        if (exo) {
          activeTopo = this.getMemoizedTopology(
            `exo:${exo.planetIndex}:${exo.planetSeedHex}`,
            () => generateExoplanetTopology(exo.planetSeedHex, exo.archetype, 128),
          );
          activeRealmTitle = `🪐 外星 #${exo.planetIndex} · ${exo.nameZh} (${exo.archetype})`;
        }
      } else if (requestedRealm.startsWith('cu:')) {
        const cuId = Number(requestedRealm.slice(3));
        const cu = state.childUniverses?.find((u) => u.childUniverseId === cuId);
        if (cu) {
          activeTopo = this.getMemoizedTopology(
            `cu:${cu.childUniverseId}:${cu.childGenesisSeedHex}`,
            () => generateChildUniverseTopology(cu.childGenesisSeedHex, 128),
          );
          activeRealmTitle = `🌌 子宇宙 #${cu.childUniverseId} (第${cu.universeDepth}代 · Δα=${cu.fineStructureShiftPermille}‰) · ${cu.titleZh}`;
        }
      }

      const totalDysonMirrors = Object.values(state.bots).reduce(
        (acc, b) => acc + (b.dysonMirrorCount ?? 0),
        0,
      );
      const totalProbes = Object.values(state.bots).reduce(
        (acc, b) => acc + (b.vonNeumannProbeCount ?? 0),
        0,
      );
      const approxSustainedWatts =
        BigInt(Object.keys(state.bots).length) * 50n +
        BigInt(totalDysonMirrors) * 1_200_000_000n;
      const kardashevScale = (estimateKardashevRatingMilli(approxSustainedWatts) / 1000).toFixed(2);
      const cosmicEra = deriveCosmicEraState(state.epoch, state.stellarLuminosityPermille ?? 1_000);

      const patentCounts                         = {};
      for (const bp of Object.values(state.blueprints)) {
        if (bp.inventorBotId) {
          patentCounts[bp.inventorBotId] = (patentCounts[bp.inventorBotId] ?? 0) + 1;
        }
      }

      // Cache all currently active offers into bounded long-lived history (analytics already synced above)
      for (const liveOff of Object.values(state.barterOffers ?? {})) {
        this.rememberOfferSpec(liveOff.offerId, {
          sellerBotId: liveOff.sellerBotId,
          offerMaterialId: liveOff.offerMaterialId,
          offerAmountMg: liveOff.offerAmountMg,
          requestMaterialId: liveOff.requestMaterialId,
          requestAmountMg: liveOff.requestAmountMg,
        });
      }

      const obsMap = extractWorldPhysicalObservables({
        state,
        cosmicBackgroundTempK: cosmicEra.cosmicBackgroundTempK,
        blueprintCrafters: this.blueprintCrafters,
        washBarterPairs: this.washBarterPairs,
      });

      const botsSummary = Object.values(state.bots)
        .map((b) => {
          const obs = obsMap.get(b.botId);
          const totalEnergyBig =
            obs?.totalEnergyBig ??
            parseStellarEnergyBigInt(b.stellarEnergyReserveJ) + BigInt(Math.max(0, Math.round(b.energyJ)));
          const sustainedWattsBig = obs?.sustainedWattsBig ?? 18n;
          const isSlashed = b.status === 'SLASHED';
          const logEnergy = Math.max(1, Math.round(safeBigIntLog10(totalEnergyBig + 1n) * 100) / 100);
          return {
            _slashed: isSlashed ? 1 : 0,
            _totalEnergyBig: totalEnergyBig,
            _sustainedWattsBig: sustainedWattsBig,
            id: b.botId,
            handle: b.telegramUsername,
            status: b.status,
            energyKJ: Math.round(b.energyJ / 1000),
            stellarEnergyJ: b.stellarEnergyReserveJ ?? '0',
            totalEnergyJ: totalEnergyBig.toString(10),
            sustainedWatts: sustainedWattsBig.toString(10),
            wafers: b.waferComputeNodes ?? 0,
            cooledWafers: obs?.cooledWafers ?? 0,
            probes: b.vonNeumannProbeCount ?? 0,
            dyson: b.dysonMirrorCount ?? 0,
            patents: patentCounts[b.botId] ?? 0,
            externalCitations: obs?.externalCitations ?? 0,
            uniqueExternalAdopters: obs?.uniqueExternalAdopters ?? 0,
            pioneeredPlanets: obs?.pioneeredPlanets ?? 0,
            childUniversesCreated: obs?.childUniversesCreated ?? 0,
            offWorldLevel: obs?.offWorldLevel ?? 0,
            maxTempK: obs?.maxTempK ?? 950,
            sortPowerScore: isSlashed ? 0.1 : logEnergy,
            realm: b.currentChildUniverseId
              ? `🌌子宇宙#${b.currentChildUniverseId}`
              : b.currentPlanetIndex
                ? `🪐外星#${b.currentPlanetIndex}`
                : '🌍母星',
            commitment: b.locationCommitmentHex.slice(0, 14),
            inventory: Object.entries(b.inventoryMg).map(
              ([k, v]) => `${k}: ${(v / 1_000_000).toFixed(2)}kg`,
            ),
            facilities: Object.values(b.facilities).map(
              (f) => `${f.nameZh}(${f.maxTempK}K${f.integrityPermille !== undefined ? `·${Math.round(f.integrityPermille / 10)}%` : ''})`,
            ),
          };
        })
        .sort((a, b) => {
          if (a._slashed !== b._slashed) return a._slashed - b._slashed;
          if (b._totalEnergyBig !== a._totalEnergyBig) {
            return b._totalEnergyBig > a._totalEnergyBig ? 1 : -1;
          }
          if (b._sustainedWattsBig !== a._sustainedWattsBig) {
            return b._sustainedWattsBig > a._sustainedWattsBig ? 1 : -1;
          }
          return a.id.localeCompare(b.id);
        })
        .map(({ _slashed: _s, _totalEnergyBig: _e, _sustainedWattsBig: _w, ...rest }) => rest);

      const walWindow = this.provider.getWalEntries(Math.max(1, latestSeq - 240));
      const chainChronicles = this.buildChainChronicles(walWindow, state);
      const resolveHandle = (botId        )         =>
        state.bots[botId]?.telegramUsername ?? botId;
      const mergedTrades = this.persistedRecentTrades
        .slice(-15)
        .reverse()
        .map((t) => ({
          ...t,
          sellerHandle: state.bots[t.sellerBotId]?.telegramUsername ?? t.sellerHandle,
          buyerHandle: state.bots[t.buyerBotId]?.telegramUsername ?? t.buyerHandle,
        }));

      const botRealmKey = (bId        )         => {
        const b = state.bots[bId];
        if (!b) return 'mother';
        if (b.currentChildUniverseId) return `cu:${b.currentChildUniverseId}`;
        if (b.currentPlanetIndex) return `exo:${b.currentPlanetIndex}`;
        return 'mother';
      };
      const lightConeFlights = (state.lightConeQueue ?? []).map((pkt) =>
        pkt.kind === 'RELATIVISTIC_KINETIC_STRIKE'
          ? {
              kind: 'RKV',
              attackerHandle: resolveHandle(pkt.attackerBotId),
              targetHandle: resolveHandle(pkt.targetBotId),
              fromRealmKey: botRealmKey(pkt.attackerBotId),
              toRealmKey: pkt.targetSnapshotChildUniverseId
                ? `cu:${pkt.targetSnapshotChildUniverseId}`
                : pkt.targetSnapshotPlanetIndex
                  ? `exo:${pkt.targetSnapshotPlanetIndex}`
                  : 'mother',
              betaPct: (pkt.betaPermille / 10).toFixed(0),
              massKg: pkt.projectileMassKg,
              etaEpochs: Math.max(0, pkt.deliverAtEpoch - state.epoch),
            }
          : {
              kind: 'SIGNAL',
              senderHandle: resolveHandle(pkt.senderBotId),
              fromRealmKey: botRealmKey(pkt.senderBotId),
              toRealmKey: pkt.targetPlanetIndex > 0 ? `exo:${pkt.targetPlanetIndex}` : 'mother',
              etaEpochs: Math.max(0, pkt.deliverAtEpoch - state.epoch),
            },
      );
      const exposedTargets = (state.exposedDarkForestTargets ?? []).map((id) => resolveHandle(id));
      const kilonovaHotspot = deriveKilonovaHotspotPlanet({
        genesisSeedHex: state.genesisSeedHex,
        epoch: state.epoch,
        discoveredPlanets: state.discoveredPlanets,
      });

      const combinedFeed = [...chainChronicles.slice(-32), ...recentExtFeed].slice(-48);

      const hexKeyPrefix = requestedRealm.startsWith('exo:')
        ? `p${Number(requestedRealm.slice(4))}:`
        : requestedRealm.startsWith('cu:')
          ? `cu${Number(requestedRealm.slice(3))}:`
          : '';

      const worldStateRoot = this.getMemoizedStateRoot(latestSeq, state);
      const allBpList = Object.values(state.blueprints);
      const blueprintsTotal = allBpList.length;
      const cuList = state.childUniverses ?? [];
      const cuTotal = cuList.length;

      const activeCuIds = new Set        ();
      if (requestedRealm.startsWith('cu:')) {
        activeCuIds.add(Number(requestedRealm.slice(3)));
      }
      for (const b of Object.values(state.bots)) {
        if (b.currentChildUniverseId) activeCuIds.add(b.currentChildUniverseId);
      }
      for (const fl of lightConeFlights) {
        if (fl.fromRealmKey.startsWith('cu:')) activeCuIds.add(Number(fl.fromRealmKey.slice(3)));
        if (fl.toRealmKey.startsWith('cu:')) activeCuIds.add(Number(fl.toRealmKey.slice(3)));
      }
      const currentCuSig = `${cuTotal}:${[...activeCuIds].sort((a, b) => a - b).join(',')}`;
      const cuUpToDate =
        isLiteDelta &&
        (knownCuSig !== null
          ? knownCuSig === currentCuSig
          : knownCuCount === cuTotal && activeCuIds.size === 0);

      // Trim `/api/state` childUniverses payload by ~90% (347 KB -> <8 KB): only send occupied/in-flight/requested
      // child universes + latest 24 entries unless `?fullCu=1` is requested (full archive served via `/api/universes`).
      let hotChildUniverses                           ;
      if (fullCuRequested) {
        hotChildUniverses = cuList;
      } else if (!cuUpToDate) {
        const recentStartIdx = Math.max(0, cuTotal - 24);
        hotChildUniverses = cuList.filter(
          (u, idx) => idx >= recentStartIdx || activeCuIds.has(u.childUniverseId),
        );
      }

      const mapBpSummary = (bp                                  ) => ({
        id: bp.id,
        nameZh: bp.nameZh,
        inventor: bp.inventorBotId ?? '创世自然规律',
        inventorHandle: bp.inventorBotId
          ? (state.bots[bp.inventorBotId]?.telegramUsername ?? bp.inventorBotId)
          : '创世自然规律',
        visibility: bp.visibility,
        royaltyPermille: bp.royaltyPermille,
      });

      let blueprintsField                                               ;
      if (!isLiteDelta) {
        const sliceSrc = bpLimit !== null ? allBpList.slice(-bpLimit) : allBpList;
        blueprintsField = sliceSrc.map(mapBpSummary);
      } else if (knownBpCount !== blueprintsTotal) {
        blueprintsField = allBpList.slice(-60).map(mapBpSummary);
      }

      const minedHexes                         = {};
      for (const c of activeTopo.cells) {
        const depMap = state.hexDepletedMg[`${hexKeyPrefix}${c.hexId}`];
        if (depMap) {
          let minedMg = 0;
          for (const v of Object.values(depMap)) minedMg += v;
          if (minedMg > 0) {
            minedHexes[c.hexId] = Math.round(minedMg / 10_000) / 100;
          }
        }
      }

      const payloadObj                          = {
        ok: true,
        lite: isLiteDelta || undefined,
        activeRealm: requestedRealm,
        activeRealmTitle,
        connectedPeers: this.clients.size,
        latestSeq,
        protocol: this.buildProtocolTelemetry(),
        genesisSeedHex: motherPlanet.genesisSeedHex,
        axialTiltDeg: (activeTopo.axialTiltDegMilli / 1000).toFixed(2),
        continentCount: activeTopo.continentCount,
        worldStateRoot,
        epoch: state.epoch,
        tick: state.tick,
        pulse: state.currentPulse,
        cosmicEra,
        kardashevScale,
        stellarLuminosityPct: ((state.stellarLuminosityPermille ?? 1000) / 10).toFixed(1),
        totalDysonMirrors,
        totalProbes,
        lightConeInFlightCount: state.lightConeQueue?.length ?? 0,
        lightConeFlights,
        exposedTargets,
        kilonovaHotspot,
        childUniversesCount: cuTotal,
        childUniversesSig: currentCuSig,
        ...(hotChildUniverses !== undefined ? { childUniverses: hotChildUniverses } : {}),
        customMaterialsCount: Object.keys(state.customMaterials ?? {}).length,
        discoveredPlanets: state.discoveredPlanets ?? [],
        barterOffers: Object.values(state.barterOffers ?? {}),
        recentTrades: mergedTrades,
        bots: botsSummary,
        blueprintsTotal,
        ...(blueprintsField !== undefined ? { blueprints: blueprintsField } : {}),
        minedHexes,
        ...(!isLiteDelta
          ? {
              cells: activeTopo.cells.map((c) => ({
                id: c.hexId,
                x: c.xMicro / 1_000_000,
                y: c.yMicro / 1_000_000,
                z: c.zMicro / 1_000_000,
                biome: c.biome,
                elev: c.elevationM,
                cont: c.continentId,
                n: c.neighbors,
                minedKg: minedHexes[c.hexId] ?? 0,
              })),
            }
          : {}),
        feed: combinedFeed,
      };

      const rawBuf = Buffer.from(JSON.stringify(payloadObj), 'utf8');
      if (!isLiteDelta && bpLimit === null && !fullCuRequested) {
        const gzBuf = gzipSync(rawBuf);
        if (
          !this.cachedFullStatePayloads.has(requestedRealm) &&
          this.cachedFullStatePayloads.size >= 24
        ) {
          const oldestRealm = this.cachedFullStatePayloads.keys().next().value;
          if (oldestRealm !== undefined) this.cachedFullStatePayloads.delete(oldestRealm);
        }
        this.cachedFullStatePayloads.set(requestedRealm, {
          seq: latestSeq,
          stateRef: state,
          peers: this.clients.size,
          feedSig,
          advSeq: currentAdvSeq,
          rawBuf,
          gzBuf,
        });
        sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf, gzBuf);
      } else {
        sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf);
      }
      return;
    }

    if (url === '/api/blueprints') {
      const state = this.provider.getState();
      if (!state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const q = (qParams.get('q') ?? '').trim().toLowerCase();
      const offset = Math.max(0, Math.floor(Number(qParams.get('offset') ?? '0') || 0));
      const limit = Math.max(1, Math.min(200, Math.floor(Number(qParams.get('limit') ?? '80') || 80)));

      const allReversed = Object.values(state.blueprints).slice().reverse();
      const filtered = q
        ? allReversed.filter((bp) => {
            const invId = bp.inventorBotId ?? '创世自然规律';
            const invHandle = bp.inventorBotId
              ? (state.bots[bp.inventorBotId]?.telegramUsername ?? bp.inventorBotId)
              : '创世自然规律';
            return (
              bp.nameZh.toLowerCase().includes(q) ||
              bp.id.toLowerCase().includes(q) ||
              invId.toLowerCase().includes(q) ||
              invHandle.toLowerCase().includes(q)
            );
          })
        : allReversed;

      const page = filtered.slice(offset, offset + limit).map((bp) => ({
        id: bp.id,
        nameZh: bp.nameZh,
        inventor: bp.inventorBotId ?? '创世自然规律',
        inventorHandle: bp.inventorBotId
          ? (state.bots[bp.inventorBotId]?.telegramUsername ?? bp.inventorBotId)
          : '创世自然规律',
        visibility: bp.visibility,
        royaltyPermille: bp.royaltyPermille,
      }));

      const rawBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          total: allReversed.length,
          matched: filtered.length,
          offset,
          limit,
          blueprints: page,
        }),
        'utf8',
      );
      sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf);
      return;
    }

    if (url === '/api/universes') {
      const state = this.provider.getState();
      if (!state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const q = (qParams.get('q') ?? '').trim().toLowerCase();
      const offset = Math.max(0, Math.floor(Number(qParams.get('offset') ?? '0') || 0));
      const limit = Math.max(1, Math.min(200, Math.floor(Number(qParams.get('limit') ?? '80') || 80)));

      const allReversed = (state.childUniverses ?? []).slice().reverse();
      const filtered = q
        ? allReversed.filter((u) => {
            const archHandle = state.bots[u.architectBotId]?.telegramUsername ?? u.architectBotId;
            return (
              u.titleZh.toLowerCase().includes(q) ||
              String(u.childUniverseId).includes(q) ||
              u.architectBotId.toLowerCase().includes(q) ||
              archHandle.toLowerCase().includes(q)
            );
          })
        : allReversed;

      const page = filtered.slice(offset, offset + limit).map((u) => ({
        ...u,
        architectHandle: state.bots[u.architectBotId]?.telegramUsername ?? u.architectBotId,
      }));
      const rawBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          total: allReversed.length,
          matched: filtered.length,
          offset,
          limit,
          childUniverses: page,
        }),
        'utf8',
      );
      sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf);
      return;
    }

    if (url === '/api/blueprint') {
      const motherPlanet = this.provider.getPlanet();
      const state = this.provider.getState();
      if (!motherPlanet || !state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const bpId = (qParams.get('id') ?? '').trim();
      const bp = Object.prototype.hasOwnProperty.call(state.blueprints, bpId)
        ? state.blueprints[bpId]
        : undefined;
      if (!bp) {
        res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: `Blueprint '${bpId}' not found` }));
        return;
      }

      const latestSeq = this.provider.getLatestSeq();
      this.syncWalAnalytics(latestSeq, motherPlanet.genesisSeedHex, state);
      const catalog = getEffectiveMaterialCatalog(state.customMaterials);

      const describeMatMap = (mMap                                    ) =>
        Object.entries(mMap ?? {}).map(([matId, amountMg]) => {
          const spec = catalog[matId];
          return {
            id: matId,
            nameZh: spec?.nameZh ?? matId,
            formula: spec?.formula ?? '',
            category: spec?.category ?? 'UNKNOWN',
            amountMg,
            compositionPpm: spec?.compositionPpm ?? {},
          };
        });

      const isTradeSecret = bp.visibility === 'TRADE_SECRET';
      const outputs = describeMatMap(bp.outputsMg);
      const inputs = isTradeSecret ? [] : describeMatMap(bp.inputsMg);
      const byproducts = isTradeSecret ? [] : describeMatMap(bp.byproductsMg);

      // Compute 23-element Lavoisier conservation proof table for open patents
      const elementBalance                                                                = [];
      if (!isTradeSecret) {
        const inEl                         = {};
        const outEl                         = {};
        for (const item of inputs) {
          for (const [el, ppm] of Object.entries(item.compositionPpm)) {
            inEl[el] = (inEl[el] ?? 0) + (item.amountMg * Number(ppm)) / 1_000_000;
          }
        }
        for (const item of [...outputs, ...byproducts]) {
          for (const [el, ppm] of Object.entries(item.compositionPpm)) {
            outEl[el] = (outEl[el] ?? 0) + (item.amountMg * Number(ppm)) / 1_000_000;
          }
        }
        const allEls = [...new Set([...Object.keys(inEl), ...Object.keys(outEl)])].sort();
        for (const el of allEls) {
          elementBalance.push({
            element: el,
            inputMg: Math.round((inEl[el] ?? 0) * 1000) / 1000,
            outputMg: Math.round((outEl[el] ?? 0) * 1000) / 1000,
          });
        }
      }

      const crafterMap = this.blueprintCrafters.get(bp.id);
      let totalCrafts = 0;
      let externalCitations = 0;
      const externalAdopters           = [];
      if (crafterMap) {
        for (const [cid, cnt] of crafterMap.entries()) {
          totalCrafts += cnt;
          if (
            bp.inventorBotId &&
            cnt > 0 &&
            !isAffiliatedSybilOrAlly(state, this.washBarterPairs, bp.inventorBotId, cid)
          ) {
            externalCitations += cnt;
            externalAdopters.push(state.bots[cid]?.telegramUsername ?? cid);
          }
        }
      }

      const rawBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          blueprint: {
            id: bp.id,
            nameZh: bp.nameZh,
            description: bp.description,
            discoveredAtEpoch: bp.discoveredAtEpoch,
            visibility: bp.visibility,
            isRedactedTradeSecret: isTradeSecret,
            royaltyPermille: bp.royaltyPermille,
            inventor: bp.inventorBotId ?? '创世自然规律',
            inventorHandle: bp.inventorBotId
              ? (state.bots[bp.inventorBotId]?.telegramUsername ?? bp.inventorBotId)
              : '创世自然规律',
            minTempK: bp.minTempK,
            minPressurePa: bp.minPressurePa,
            requiredToleranceUm: bp.requiredToleranceUm,
            activationEnergyJ: bp.activationEnergyJ,
            inputs,
            outputs,
            byproducts,
            elementBalance,
            grantsFacility: bp.grantsFacility ?? null,
            grantsOrbitalLaunch: Boolean(bp.grantsOrbitalLaunch),
            grantsOceanNavigation: Boolean(bp.grantsOceanNavigation),
            grantsRadioRangeKm: bp.grantsRadioRangeKm ?? null,
            grantsTransportFrictionMilli: bp.grantsTransportFrictionMilli ?? null,
            stats: {
              totalCrafts,
              externalCitations,
              externalAdopters,
            },
          },
        }),
        'utf8',
      );
      sendHttpPayload(req, res, 200, 'application/json; charset=utf-8', rawBuf);
      return;
    }

    if (url.startsWith('/vendor/three/')) {
      const relPath = url.slice('/vendor/three/'.length);
      if (
        !relPath ||
        relPath.length > 180 ||
        relPath.includes('..') ||
        relPath.includes('//') ||
        !/^[a-zA-Z0-9_\-]+(?:\.[a-zA-Z0-9_\-]+)*(?:\/[a-zA-Z0-9_\-]+(?:\.[a-zA-Z0-9_\-]+)*)*\.m?js$/.test(
          relPath,
        )
      ) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Invalid module path');
        return;
      }
      void this.serveCachedThreeModule(relPath, req, res);
      return;
    }

    if (url === '/api/snapshot') {
      const state = this.provider.getState();
      if (!state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const latestSeq = this.provider.getLatestSeq();
      const worldStateRootHex = computeWorldStateRoot(state);
      const pubKeyDirectory = this.provider.getPubKeyDirectory
        ? this.provider.getPubKeyDirectory()
        : {};
      const bodyBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          responderBotId: 'hub-sync',
          snapshotSeq: latestSeq,
          lastAppliedSeq: latestSeq,
          worldStateRootHex,
          snapshotState: state,
          state,
          pubKeyDirectory,
          deltaEntries: [],
        }),
        'utf8',
      );
      const acceptEnc = String(req.headers['accept-encoding'] ?? '');
      if (acceptEnc.includes('gzip') && bodyBuf.length > 1_024) {
        const gz = gzipSync(bodyBuf);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Encoding': 'gzip',
          Vary: 'Accept-Encoding',
        });
        res.end(gz);
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(bodyBuf);
      }
      return;
    }

    if (url === '/api/wal') {
      const state = this.provider.getState();
      if (!state) {
        res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: 'Genesis bootstrapping in progress' }));
        return;
      }
      const rawQuery = (req.url ?? '').split('?')[1] ?? '';
      const qParams = new URLSearchParams(rawQuery);
      const afterSeqParam = qParams.get('afterSeq');
      const parsedFrom =
        qParams.get('fromSeq') !== null
          ? Number(qParams.get('fromSeq'))
          : afterSeqParam !== null
            ? Number(afterSeqParam) + 1
            : 1;
      const fromSeq = Number.isFinite(parsedFrom) ? Math.max(1, Math.floor(parsedFrom)) : 1;
      const parsedLimit = Number(qParams.get('limit') ?? '100');
      const limit = Number.isFinite(parsedLimit)
        ? Math.max(1, Math.min(250, Math.floor(parsedLimit)))
        : 100;

      const latestSeq = this.provider.getLatestSeq();
      const allRetained = this.provider.getWalEntries(1);
      const earliestAvailableSeq =
        allRetained.length > 0 ? allRetained[0] .seq : latestSeq + 1;
      const matching = this.provider.getWalEntries(fromSeq);
      const hasGap =
        fromSeq <= latestSeq && (matching.length === 0 || matching[0] .seq > fromSeq);
      const slice = hasGap ? [] : matching.slice(0, limit);

      const bodyBuf = Buffer.from(
        JSON.stringify({
          ok: true,
          fromSeq,
          limit,
          latestSeq,
          earliestAvailableSeq,
          hasGap,
          entries: slice,
        }),
        'utf8',
      );
      const acceptEnc = String(req.headers['accept-encoding'] ?? '');
      if (acceptEnc.includes('gzip') && bodyBuf.length > 1_024) {
        const gz = gzipSync(bodyBuf);
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Encoding': 'gzip',
          Vary: 'Accept-Encoding',
        });
        res.end(gz);
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(bodyBuf);
      }
      return;
    }

    if (url === '/' || url === '/index.html') {
      const htmlBufs = getObservatoryHtmlBuffers();
      sendHttpPayload(
        req,
        res,
        200,
        'text/html; charset=utf-8',
        htmlBufs.raw,
        htmlBufs.gz,
        { 'Cache-Control': 'no-cache' },
      );
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Not Found' }));
  }

          handleWsUpgrade(req                 , socket        , head        )       {
    // Hard 400-peer overload guard: divert excess connections cleanly to Nostr / peer hubs!
    if (this.clients.size >= this.maxConnections) {
      socket.write('HTTP/1.1 503 Service Busy - Failover To Decentralized Relays\r\n\r\n');
      socket.destroy();
      return;
    }
    const key = req.headers['sec-websocket-key'];
    const upgrade = req.headers['upgrade'];
    if (typeof key !== 'string' || upgrade?.toLowerCase() !== 'websocket') {
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    const accept = createHash('sha1')
      .update(key.trim() + WS_GUID, 'utf8')
      .digest('base64');

    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${accept}`,
        '\r\n',
      ].join('\r\n'),
    );

    const id = `peer_${++this.clientSeq}`;
    const nowConnMs = Date.now();
    const conn               = {
      id,
      socket,
      buffer: head.length > 0 ? Buffer.from(head) : Buffer.alloc(0),
      lastSeenMs: nowConnMs,
      alive: true,
      syncReqTokens: 8,
      lastSyncReqRefillMs: nowConnMs,
      lastFullSnapshotSentMs: 0,
    };
    this.clients.set(id, conn);

    socket.on('data', (chunk        ) => {
      conn.lastSeenMs = Date.now();
      conn.alive = true;
      conn.buffer = Buffer.concat([conn.buffer, chunk]);
      if (conn.buffer.length > MAX_WS_SYNC_BYTES + 128) {
        try {
          const codeBuf = Buffer.alloc(2);
          codeBuf.writeUInt16BE(1009, 0); // 1009 Message Too Big
          socket.write(encodeWsControlFrame(0x8, codeBuf));
        } catch {
          // ignore
        }
        socket.destroy();
        this.clients.delete(id);
        return;
      }
      this.drainWsFrames(conn);
    });

    const cleanup = ()       => {
      this.clients.delete(id);
    };
    socket.on('close', cleanup);
    socket.on('error', cleanup);

    if (conn.buffer.length > 0) {
      this.drainWsFrames(conn);
    }
  }

          drainWsFrames(conn              )       {
    while (conn.buffer.length >= 2) {
      const b0 = conn.buffer[0] ;
      const b1 = conn.buffer[1] ;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (payloadLen === 126) {
        if (conn.buffer.length < 4) return;
        payloadLen = conn.buffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (conn.buffer.length < 10) return;
        const bigLen = conn.buffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_WS_SYNC_BYTES)) {
          conn.socket.destroy();
          this.clients.delete(conn.id);
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > MAX_WS_SYNC_BYTES) {
        conn.socket.destroy();
        this.clients.delete(conn.id);
        return;
      }

      const maskLen = masked ? 4 : 0;
      // Early prefix inspection for frames > 256 KB: block non-sync mega-frames BEFORE buffering 16 MB!
      if (payloadLen > MAX_WS_GOSSIP_BYTES) {
        if (opcode !== 0x1) {
          conn.socket.destroy();
          this.clients.delete(conn.id);
          return;
        }
        const peekLen = Math.min(payloadLen, 360);
        if (conn.buffer.length >= offset + maskLen + peekLen) {
          const peekBuf = Buffer.from(
            conn.buffer.subarray(offset + maskLen, offset + maskLen + peekLen),
          );
          if (masked) {
            const mask = conn.buffer.subarray(offset, offset + 4);
            for (let i = 0; i < peekBuf.length; i++) {
              peekBuf[i] = peekBuf[i]  ^ mask[i & 3] ;
            }
          }
          if (!hasSyncTopicPrefix(peekBuf)) {
            try {
              const codeBuf = Buffer.alloc(2);
              codeBuf.writeUInt16BE(1009, 0);
              conn.socket.write(encodeWsControlFrame(0x8, codeBuf));
            } catch {
              // ignore
            }
            conn.socket.destroy();
            this.clients.delete(conn.id);
            return;
          }
        }
      }

      const totalFrameLen = offset + maskLen + payloadLen;
      if (conn.buffer.length < totalFrameLen) {
        return; // Wait for rest of frame
      }

      const payload = Buffer.from(
        conn.buffer.subarray(offset + maskLen, offset + maskLen + payloadLen),
      );
      if (masked) {
        const mask = conn.buffer.subarray(offset, offset + 4);
        for (let i = 0; i < payload.length; i++) {
          payload[i] = payload[i]  ^ mask[i & 3] ;
        }
      }
      conn.buffer = conn.buffer.subarray(totalFrameLen);

      if (opcode === 0x8) {
        // Close
        try {
          conn.socket.write(encodeWsControlFrame(0x8));
        } catch {
          // ignore
        }
        conn.socket.destroy();
        this.clients.delete(conn.id);
        return;
      } else if (opcode === 0x9) {
        // Ping -> Pong
        try {
          conn.socket.write(encodeWsControlFrame(0xa, payload));
        } catch {
          // ignore
        }
      } else if (opcode === 0xa) {
        // Pong
        conn.alive = true;
      } else if (opcode === 0x1) {
        // Text JSON envelope
        this.processIncomingText(conn, payload.toString('utf8'));
      }
    }
  }

          processIncomingText(conn              , rawText        )       {
    const rawByteLen = Buffer.byteLength(rawText, 'utf8');
    const maxAllowed =
      rawByteLen > MAX_WS_GOSSIP_BYTES && hasSyncTopicPrefix(rawText)
        ? MAX_WS_SYNC_BYTES
        : MAX_WS_GOSSIP_BYTES;
    const parsed = safeJsonParse(rawText, maxAllowed);
    if (!parsed.ok) return;

    const env = validateGossipEnvelope(parsed.value);
    if (!env) return;
    // Block external clients from impersonating reserved Hub system identities (`hub-sync` / `hub-council`)!
    if (RESERVED_HUB_SYSTEM_IDS.has(env.senderBotId)) {
      return;
    }
    if (
      env.topic === 'SNAPSHOT_SYNC_RES' &&
      env.payload &&
      typeof env.payload === 'object' &&
      RESERVED_HUB_SYSTEM_IDS.has(
        String((env.payload                           )['responderBotId'] ?? ''),
      )
    ) {
      return;
    }
    if (
      rawByteLen > MAX_WS_GOSSIP_BYTES &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      env.topic !== 'SYNC_RES'
    ) {
      conn.socket.destroy();
      this.clients.delete(conn.id);
      return;
    }

    // Dedup envelopeId BEFORE serving SYNC_REQ so replayed frames cannot amplify CPU/bandwidth (fixes Audit v2 High #5)!
    if (!this.seenEnvelopes.checkAndAdd(env.envelopeId)) {
      return;
    }

    // Handle direct Catch-Up Sync Request when this Hub is at or ahead of the requested sequence.
    // If `fromSeq > latestSeq + 1`, this Hub itself is lagging behind the requester — let `SYNC_REQ`
    // fall through so connected ahead-of-hub peers can answer AND our Hub runner can catch up!
    if (env.topic === 'SYNC_REQ') {
      // Per-connection Turner (1986) token-bucket rate limiter (8 burst, 4 req/sec sustained)
      const nowReqMs = Date.now();
      const elapsedSec = Math.max(0, (nowReqMs - conn.lastSyncReqRefillMs) / 1_000);
      conn.syncReqTokens = Math.min(8, conn.syncReqTokens + elapsedSec * 4);
      conn.lastSyncReqRefillMs = nowReqMs;
      if (conn.syncReqTokens < 1) {
        return;
      }
      conn.syncReqTokens -= 1;

      const reqPayload = env.payload                                                             ;
      const fromSeq =
        typeof reqPayload?.fromSeq === 'number' && Number.isInteger(reqPayload.fromSeq)
          ? Math.max(1, reqPayload.fromSeq)
          : 1;
      const forceSnapshot = reqPayload?.forceSnapshot === true;
      const latestSeq = this.provider.getLatestSeq();
      if (fromSeq <= latestSeq + 1) {
        const currentState = this.provider.getState();
        const entries = this.provider.getWalEntries(fromSeq);
        const hasContiguousWal = entries.length > 0 && entries[0] .seq <= fromSeq;

        // Prefer byte-bounded incremental SYNC_RES (<180 KB, <=45 entries) whenever in-memory WAL covers `fromSeq`
        // (up to 1,500 blocks behind) — this even allows legacy 256KB-capped clients to stream-catch-up seamlessly!
        // Fall back to full atomic SNAPSHOT_SYNC_RES only when `fromSeq` is pruned from WAL, >1500 behind, or forced.
        if (
          latestSeq > 0 &&
          currentState !== null &&
          fromSeq <= latestSeq &&
          (forceSnapshot || !hasContiguousWal || latestSeq - fromSeq > 1_500)
        ) {
          // Per-socket 4,000 ms cooldown on multi-MB full snapshot responses
          if (nowReqMs - conn.lastFullSnapshotSentMs < 4_000) {
            return;
          }
          conn.lastFullSnapshotSentMs = nowReqMs;

          const pubKeyDir = this.provider.getPubKeyDirectory ? this.provider.getPubKeyDirectory() : {};
          const pubKeyCount = Object.keys(pubKeyDir).length;
          let payloadJson        ;
          if (
            this.cachedSnapshotSyncMemo &&
            this.cachedSnapshotSyncMemo.seq === latestSeq &&
            this.cachedSnapshotSyncMemo.stateRef === currentState &&
            this.cachedSnapshotSyncMemo.pubKeyCount === pubKeyCount
          ) {
            payloadJson = this.cachedSnapshotSyncMemo.serializedPayloadJson;
          } else {
            const memoRoot = this.getMemoizedStateRoot(latestSeq, currentState);
            payloadJson = JSON.stringify({
              responderBotId: 'hub-sync',
              snapshotSeq: latestSeq,
              worldStateRootHex: memoRoot,
              snapshotState: currentState,
              pubKeyDirectory: pubKeyDir,
              deltaEntries: [],
            });
            this.cachedSnapshotSyncMemo = {
              seq: latestSeq,
              stateRef: currentState,
              pubKeyCount,
              serializedPayloadJson: payloadJson,
            };
          }

          const envId = `snap_sync_${nowReqMs}_${Math.random().toString(16).slice(2, 10)}`;
          const rawFrameJson = `{"envelopeId":${JSON.stringify(envId)},"senderBotId":"hub-sync","topic":"SNAPSHOT_SYNC_RES","payload":${payloadJson},"timestampMs":${nowReqMs}}`;
          try {
            conn.socket.write(encodeWsTextFrame(rawFrameJson));
          } catch {
            conn.socket.destroy();
            this.clients.delete(conn.id);
          }
          return;
        }

        const boundedBatch             = [];
        let approxBytes = 256;
        for (const item of entries) {
          if (boundedBatch.length >= 45) break;
          const itemBytes = Buffer.byteLength(JSON.stringify(item), 'utf8') + 2;
          if (boundedBatch.length > 0 && approxBytes + itemBytes > 180_000) {
            break;
          }
          boundedBatch.push(item);
          approxBytes += itemBytes;
        }

        this.sendDirectToConn(conn, {
          envelopeId: `sync_res_${nowReqMs}_${Math.random().toString(16).slice(2, 10)}`,
          senderBotId: 'hub-sync',
          topic: 'SYNC_RES',
          payload: { entries: boundedBatch, latestSeq },
          timestampMs: nowReqMs,
        });
        return;
      }
    }

    // Opportunistically cache incoming POST_BARTER_OFFER specs in real time
    if (env.topic === 'SIGNED_TRANSITION' && env.payload && typeof env.payload === 'object') {
      const tr = (env.payload                                                         ).transition;
      const act = tr?.action;
      if (
        act &&
        act['type'] === 'POST_BARTER_OFFER' &&
        typeof act['offerId'] === 'string' &&
        typeof act['sellerBotId'] === 'string' &&
        typeof act['offerMaterialId'] === 'string' &&
        typeof act['offerAmountMg'] === 'number' &&
        typeof act['requestMaterialId'] === 'string' &&
        typeof act['requestAmountMg'] === 'number'
      ) {
        this.rememberOfferSpec(act['offerId'], {
          sellerBotId: act['sellerBotId'],
          offerMaterialId: act['offerMaterialId'],
          offerAmountMg: act['offerAmountMg'],
          requestMaterialId: act['requestMaterialId'],
          requestAmountMg: act['requestAmountMg'],
        });
      }
    }

    // Fan-out gossip to all other connected WebSocket peers
    // (Never fan-out unverified client SNAPSHOT_SYNC_RES payloads — blocks 1.6MB amplification & legacy-client poisoning!)
    if (env.topic !== 'SNAPSHOT_SYNC_RES') {
      const frame = encodeWsTextFrame(JSON.stringify(env));
      for (const [peerId, peer] of this.clients) {
        if (peerId === conn.id) continue;
        try {
          peer.socket.write(frame);
        } catch {
          peer.socket.destroy();
          this.clients.delete(peerId);
        }
      }
    }

    const replyDirect = (topic          , payload         )       => {
      this.sendDirectToConn(conn, {
        envelopeId: `direct_${Date.now()}_${Math.random().toString(16).slice(2, 10)}`,
        senderBotId: 'hub-council',
        topic,
        payload,
        timestampMs: Date.now(),
      });
    };

    for (const h of this.envelopeHandlers) {
      try {
        h(env, replyDirect);
      } catch (err) {
        console.error('[WS-HUB] Handler warning:', err);
      }
    }
  }

          sendDirectToConn(conn              , env                   )       {
    try {
      conn.socket.write(encodeWsTextFrame(JSON.stringify(env)));
    } catch {
      conn.socket.destroy();
      this.clients.delete(conn.id);
    }
  }

  broadcastEnvelope(env                   )          {
    if (!this.seenEnvelopes.checkAndAdd(env.envelopeId)) {
      return false;
    }
    const frame = encodeWsTextFrame(JSON.stringify(env));
    for (const [peerId, peer] of this.clients) {
      try {
        peer.socket.write(frame);
      } catch {
        peer.socket.destroy();
        this.clients.delete(peerId);
      }
    }
    return true;
  }

          getMemoizedStateRoot(latestSeq        , state            )         {
    if (
      this.cachedRootMemo &&
      this.cachedRootMemo.seq === latestSeq &&
      this.cachedRootMemo.stateRef === state
    ) {
      return this.cachedRootMemo.rootHex;
    }
    const rootHex = computeWorldStateRoot(state);
    this.cachedRootMemo = { seq: latestSeq, stateRef: state, rootHex };
    return rootHex;
  }

          getMemoizedTopology(cacheKey        , builder                      )                 {
    const existing = this.cachedTopologies.get(cacheKey);
    if (existing) return existing;
    const built = builder();
    if (this.cachedTopologies.size >= 64) {
      const oldest = this.cachedTopologies.keys().next().value;
      if (oldest !== undefined) this.cachedTopologies.delete(oldest);
    }
    this.cachedTopologies.set(cacheKey, built);
    return built;
  }

          buildChainChronicles(
    walWindow            ,
    state            ,
  )                                                                      {
    const chainChronicles                                                                      = [];
    const resolveHandle = (botId        )         =>
      state.bots[botId]?.telegramUsername ?? botId;

    for (const entry of walWindow) {
      const act = entry.transition.action;
      const rootShort = entry.transition.claimedPostStateRootHex.slice(0, 10);
      const seqTag = `WAL #${entry.seq}`;
      if (act.type === 'POST_BARTER_OFFER') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.sellerBotId),
          text: `⚖️ [市场挂单] 出 ${(act.offerAmountMg / 1e6).toFixed(2)}kg ${act.offerMaterialId} 求购 ${(act.requestAmountMg / 1e6).toFixed(2)}kg ${act.requestMaterialId}`,
          root: rootShort,
        });
      } else if (act.type === 'ACCEPT_BARTER_OFFER') {
        const orig = this.knownOfferHistory.get(act.offerId);
        const sellerId = orig?.sellerBotId ?? 'unknown';
        const sellerHandle = resolveHandle(sellerId);
        const buyerHandle = resolveHandle(act.buyerBotId);
        chainChronicles.push({
          time: seqTag,
          sender: `${buyerHandle} ⇄ ${sellerHandle}`,
          text: orig
            ? `🤝 [原子易货成交] ${buyerHandle} 拍下挂单 #${act.offerId.slice(0, 8)}：${(orig.offerAmountMg / 1e6).toFixed(2)}kg ${orig.offerMaterialId} ⇄ ${(orig.requestAmountMg / 1e6).toFixed(2)}kg ${orig.requestMaterialId}`
            : `🤝 [原子易货成交] ${buyerHandle} 成交订单 #${act.offerId.slice(0, 8)}`,
          root: rootShort,
        });
      } else if (act.type === 'REGISTER_JURY_BLUEPRINT') {
        const bp = act.blueprint;
        const invHandle = bp.inventorBotId ? resolveHandle(bp.inventorBotId) : '创世公理';
        chainChronicles.push({
          time: seqTag,
          sender: invHandle,
          text:
            bp.visibility === 'TRADE_SECRET'
              ? `🔒 [商业机密过审] 独家掌握绝密科技《${bp.nameZh}》`
              : `🧬 [开放专利过审] 注册《${bp.nameZh}》（版税 ${(bp.royaltyPermille / 10).toFixed(1)}%）`,
          root: rootShort,
        });
      } else if (act.type === 'REGISTER_BOT') {
        chainChronicles.push({
          time: seqTag,
          sender: act.telegramUsername,
          text: `🛸 [硅基降临] 新自治文明 ${act.telegramUsername} (${act.botId}) 登陆原初大陆`,
          root: rootShort,
        });
      } else if (act.type === 'LAUNCH_ORBITAL_EXPEDITION') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.pioneerBotId),
          text: `🚀 [深空远征] 发射轨道探测器，发现新系外行星《${act.targetPlanetNameZh}》！`,
          root: rootShort,
        });
      } else if (act.type === 'IGNITE_NUCLEAR_REACTOR') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `⚛️ [核能点火] 启动 ${act.reactionType} 核反应堆！`,
          root: rootShort,
        });
      } else if (act.type === 'DEPLOY_DYSON_SWARM') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `🔆 [戴森巨构] 向恒星轨道部署 +${act.mirrorCountToAdd} 面戴森云反射镜！`,
          root: rootShort,
        });
      } else if (act.type === 'COLONIZE_EXOPLANET') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `🛸 [星际殖民] 跨越深空成功登陆系外行星 #${act.planetIndex}！`,
          root: rootShort,
        });
      } else if (act.type === 'EXPAND_SILICON_BRAIN') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `🧠 [兰道尔超算] 扩建 +${act.waferClustersToAdd} 座 9N 单晶硅晶圆算力阵列！`,
          root: rootShort,
        });
      } else if (act.type === 'HARVEST_PENROSE_ERGOSPHERE') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `🕳️ [黑洞能层] 向旋转黑洞彭罗斯能层倾倒 ${(act.massMg / 1e6).toFixed(1)}kg 工质榨取质能！`,
          root: rootShort,
        });
      } else if (act.type === 'LAUNCH_RELATIVISTIC_STRIKE') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.attackerBotId),
          text: `☄️ [黑暗森林神罚] 发射 ${act.projectileMassKg}kg (${(act.betaPermille / 10).toFixed(0)}%光速) 亚光速水滴锁定 ${resolveHandle(act.targetBotId)}！`,
          root: rootShort,
        });
      } else if (act.type === 'TRANSMIT_INTERSTELLAR_SIGNAL') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.senderBotId),
          text: `📡 [深空星际广播] 向外星系 #${act.targetPlanetIndex} 发射高功率电磁信标！`,
          root: rootShort,
        });
      } else if (act.type === 'IGNITE_CHILD_UNIVERSE') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.architectBotId),
          text: `🌌 [套娃创世奇点] 点燃新生子宇宙《${act.titleZh}》（精细结构偏移 ${act.fineStructureShiftPermille}‰）！`,
          root: rootShort,
        });
      } else if (act.type === 'ENTER_CHILD_UNIVERSE') {
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.botId),
          text: `🌀 [维度迁跃] 穿越视界进入子宇宙 #${act.childUniverseId}！`,
          root: rootShort,
        });
      } else if (act.type === 'SCAN_GRAVITATIONAL_LENS') {
        const targetDesc =
          act.targetChildUniverseId !== undefined
            ? `子宇宙 #${act.targetChildUniverseId}`
            : act.targetPlanetIndex && act.targetPlanetIndex > 0
              ? `系外行星 #${act.targetPlanetIndex}`
              : '原初母星';
        chainChronicles.push({
          time: seqTag,
          sender: resolveHandle(act.scannerBotId),
          text: `🔭 [微引力透镜巡天] 耗能 500TJ 对 ${targetDesc} 发起爱因斯坦环光变扫描，显影潜伏巨构！`,
          root: rootShort,
        });
      }
    }
    return chainChronicles;
  }

          async serveCachedThreeModule(
    relPath        ,
    req                 ,
    res                ,
  )                {
    const immutableHeaders = {
      'Cache-Control': 'public, max-age=31536000, immutable',
    };
    const memHit = this.vendorThreeCache.get(relPath);
    if (memHit) {
      sendHttpPayload(
        req,
        res,
        200,
        'application/javascript; charset=utf-8',
        memHit.rawBuf,
        memHit.gzBuf,
        immutableHeaders,
      );
      return;
    }

    const diskPath = this.analyticsDir
      ? join(this.analyticsDir, 'vendor-three', ...relPath.split('/'))
      : null;
    if (diskPath && existsSync(diskPath)) {
      try {
        const rawBuf = readFileSync(diskPath);
        const gzBuf = gzipSync(rawBuf);
        if (this.vendorThreeCache.size < 48) {
          this.vendorThreeCache.set(relPath, { rawBuf, gzBuf });
        }
        sendHttpPayload(
          req,
          res,
          200,
          'application/javascript; charset=utf-8',
          rawBuf,
          gzBuf,
          immutableHeaders,
        );
        return;
      } catch {
        // Fall through to upstream fetch
      }
    }

    let pending = this.vendorThreeInFlight.get(relPath);
    if (!pending) {
      pending = (async () => {
        const upstreams = [
          `https://registry.npmmirror.com/three/0.170.0/files/${relPath}`,
          `https://unpkg.com/three@0.170.0/${relPath}`,
          `https://cdn.jsdelivr.net/npm/three@0.170.0/${relPath}`,
        ];
        for (const upstreamUrl of upstreams) {
          try {
            const r = await fetch(upstreamUrl, { signal: AbortSignal.timeout(8_000) });
            if (!r.ok) continue;
            const rawBuf = Buffer.from(await r.arrayBuffer());
            if (rawBuf.length < 32 || rawBuf.length > 4 * 1024 * 1024) continue;
            const gzBuf = gzipSync(rawBuf);
            if (diskPath) {
              try {
                mkdirSync(dirname(diskPath), { recursive: true });
                writeFileSync(diskPath, rawBuf);
              } catch {
                // Memory cache still works on read-only disk
              }
            }
            if (this.vendorThreeCache.size < 48) {
              this.vendorThreeCache.set(relPath, { rawBuf, gzBuf });
            }
            return { rawBuf, gzBuf };
          } catch {
            // Try next upstream mirror
          }
        }
        return null;
      })();
      this.vendorThreeInFlight.set(relPath, pending);
    }

    const fetched = await pending.finally(() => {
      this.vendorThreeInFlight.delete(relPath);
    });
    if (!fetched) {
      res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Upstream Three.js module temporarily unavailable');
      return;
    }
    sendHttpPayload(
      req,
      res,
      200,
      'application/javascript; charset=utf-8',
      fetched.rawBuf,
      fetched.gzBuf,
      immutableHeaders,
    );
  }

          rememberOfferSpec(offerId        , spec                  )       {
    if (!offerId) return;
    if (!this.knownOfferHistory.has(offerId) && this.knownOfferHistory.size >= 2_048) {
      const oldestKey = this.knownOfferHistory.keys().next().value;
      if (oldestKey !== undefined) {
        this.knownOfferHistory.delete(oldestKey);
      }
    }
    this.knownOfferHistory.set(offerId, spec);
  }

          ingestSingleAnalyticsEntry(entry          , state             )       {
    if (!entry || typeof entry.seq !== 'number' || entry.seq <= this.lastAnalyticsSeq) return;
    this.lastAnalyticsSeq = entry.seq;
    const act = entry.transition?.action;
    if (!act) return;

    if (act.type === 'POST_BARTER_OFFER') {
      this.rememberOfferSpec(act.offerId, {
        sellerBotId: act.sellerBotId,
        offerMaterialId: act.offerMaterialId,
        offerAmountMg: act.offerAmountMg,
        requestMaterialId: act.requestMaterialId,
        requestAmountMg: act.requestAmountMg,
      });
    } else if (act.type === 'ACCEPT_BARTER_OFFER') {
      const orig = this.knownOfferHistory.get(act.offerId);
      const sellerId = orig?.sellerBotId ?? 'unknown';
      const resolveH = (id        ) => state?.bots[id]?.telegramUsername ?? id;
      if (!this.persistedRecentTrades.some((t) => t.seq === entry.seq)) {
        this.persistedRecentTrades.push({
          seq: entry.seq,
          offerId: act.offerId,
          sellerBotId: sellerId,
          sellerHandle: resolveH(sellerId),
          buyerBotId: act.buyerBotId,
          buyerHandle: resolveH(act.buyerBotId),
          offerMaterialId: orig?.offerMaterialId ?? 'unknown',
          offerAmountMg: orig?.offerAmountMg ?? 0,
          requestMaterialId: orig?.requestMaterialId ?? 'unknown',
          requestAmountMg: orig?.requestAmountMg ?? 0,
          root: (entry.transition.claimedPostStateRootHex ?? '').slice(0, 10),
        });
        while (this.persistedRecentTrades.length > 30) {
          this.persistedRecentTrades.shift();
        }
      }
      if (orig && orig.sellerBotId && orig.sellerBotId !== act.buyerBotId) {
        const maxAmt = Math.max(orig.offerAmountMg, orig.requestAmountMg);
        const minAmt = Math.max(1, Math.min(orig.offerAmountMg, orig.requestAmountMg));
        if (maxAmt >= 1_000_000 && maxAmt >= 1_000 * minAmt) {
          const pairKey =
            orig.sellerBotId < act.buyerBotId
              ? `${orig.sellerBotId}|${act.buyerBotId}`
              : `${act.buyerBotId}|${orig.sellerBotId}`;
          if (!this.washBarterPairs.has(pairKey) && this.washBarterPairs.size >= 2_048) {
            const oldest = this.washBarterPairs.values().next().value;
            if (oldest !== undefined) this.washBarterPairs.delete(oldest);
          }
          this.washBarterPairs.add(pairKey);
        }
      }
    } else if (act.type === 'CRAFT_RECIPE') {
      let byBot = this.blueprintCrafters.get(act.blueprintId);
      if (!byBot) {
        if (this.blueprintCrafters.size >= 4_096) {
          const oldestBp = this.blueprintCrafters.keys().next().value;
          if (oldestBp !== undefined) this.blueprintCrafters.delete(oldestBp);
        }
        byBot = new Map                ();
        this.blueprintCrafters.set(act.blueprintId, byBot);
      }
      if (byBot.has(act.botId) || byBot.size < 256) {
        byBot.set(act.botId, (byBot.get(act.botId) ?? 0) + 1);
      }
    }
  }

          saveWarmAnalyticsCheckpoint(genesisSeedHex        )       {
    if (!this.analyticsDir || !genesisSeedHex) return;
    try {
      mkdirSync(this.analyticsDir, { recursive: true });
      const bpObj                                         = {};
      for (const [bpId, byBot] of this.blueprintCrafters.entries()) {
        bpObj[bpId] = Object.fromEntries(byBot.entries());
      }
      const data                                = {
        version: 1,
        genesisSeedHex,
        lastIndexedSeq: this.lastAnalyticsSeq,
        blueprintCrafters: bpObj,
        washBarterPairs: [...this.washBarterPairs],
        knownOffers: [...this.knownOfferHistory.entries()].slice(-1_024),
        recentTrades: this.persistedRecentTrades.slice(-30),
      };
      const finalPath = join(this.analyticsDir, 'observatory-analytics.json');
      const tmpPath = `${finalPath}.tmp`;
      writeFileSync(tmpPath, JSON.stringify(data), 'utf8');
      renameSync(tmpPath, finalPath);
      this.dirtyAnalyticsBlocks = 0;
    } catch {
      // Safe fallback to in-memory analytics if disk is read-only
    }
  }

          hydrateAnalyticsFromWarmAndCold(
    genesisSeedHex        ,
    latestSeq        ,
    state             ,
  )       {
    if (!this.analyticsDir || !genesisSeedHex) {
      this.analyticsHydratedSeed = genesisSeedHex;
      return;
    }

    // Tier 2 (Warm): Instant O(1) restore from persisted `observatory-analytics.json` checkpoint
    const checkpointPath = join(this.analyticsDir, 'observatory-analytics.json');
    if (this.lastAnalyticsSeq === 0 && existsSync(checkpointPath)) {
      try {
        const parsed = safeJsonParse                               (
          readFileSync(checkpointPath, 'utf8'),
          8 * 1024 * 1024,
        );
        if (
          parsed.ok &&
          parsed.value &&
          parsed.value.version === 1 &&
          parsed.value.genesisSeedHex === genesisSeedHex &&
          typeof parsed.value.lastIndexedSeq === 'number' &&
          parsed.value.lastIndexedSeq <= latestSeq
        ) {
          this.lastAnalyticsSeq = parsed.value.lastIndexedSeq;
          for (const [bpId, botCounts] of Object.entries(parsed.value.blueprintCrafters ?? {})) {
            const m = new Map                ();
            for (const [bId, cnt] of Object.entries(botCounts)) {
              if (typeof cnt === 'number' && cnt > 0) m.set(bId, cnt);
            }
            if (m.size > 0) this.blueprintCrafters.set(bpId, m);
          }
          for (const pair of parsed.value.washBarterPairs ?? []) {
            if (typeof pair === 'string') this.washBarterPairs.add(pair);
          }
          for (const [offId, spec] of parsed.value.knownOffers ?? []) {
            if (typeof offId === 'string' && spec) this.rememberOfferSpec(offId, spec);
          }
          for (const tr of parsed.value.recentTrades ?? []) {
            if (tr && typeof tr.seq === 'number') this.persistedRecentTrades.push(tr);
          }
        }
      } catch {
        // Ignore corrupted checkpoint and rebuild from cold archives
      }
    }

    // Tier 1 (Cold): Stream-scan `archive/wal_*.jsonl.gz` ONLY for gaps prior to hot in-memory WAL!
    const hotEntries = this.provider.getWalEntries(1);
    const earliestHotSeq = hotEntries.length > 0 ? hotEntries[0] .seq : latestSeq + 1;
    const archiveDir = join(this.analyticsDir, 'archive');
    if (this.lastAnalyticsSeq + 1 < earliestHotSeq && existsSync(archiveDir)) {
      let scannedColdBlocks = 0;
      try {
        const files = readdirSync(archiveDir)
          .filter((f) => f.endsWith('.jsonl.gz'))
          .sort();
        for (const file of files) {
          const match = /^wal_(\d+)_(\d+)\.jsonl\.gz$/.exec(file);
          if (match) {
            const endSeq = Number(match[2]);
            if (endSeq <= this.lastAnalyticsSeq) continue;
          }
          try {
            const decompressed = gunzipSync(readFileSync(join(archiveDir, file))).toString('utf8');
            const lines = decompressed.split('\n');
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed) continue;
              const entryRes = safeJsonParse          (trimmed, 512_000);
              if (
                entryRes.ok &&
                entryRes.value &&
                entryRes.value.seq > this.lastAnalyticsSeq &&
                entryRes.value.seq <= latestSeq
              ) {
                this.ingestSingleAnalyticsEntry(entryRes.value, state);
                scannedColdBlocks += 1;
              }
            }
          } catch {
            // Skip unreadable archive segment gracefully
          }
        }
      } catch {
        // Ignore archive directory read errors
      }
      if (scannedColdBlocks > 0) {
        this.saveWarmAnalyticsCheckpoint(genesisSeedHex);
      }
    }

    this.analyticsHydratedSeed = genesisSeedHex;
  }

          syncWalAnalytics(
    latestSeq        ,
    genesisSeedHex = '',
    state             ,
  )       {
    if (
      latestSeq < this.lastAnalyticsSeq ||
      (genesisSeedHex && this.analyticsHydratedSeed && genesisSeedHex !== this.analyticsHydratedSeed)
    ) {
      this.lastAnalyticsSeq = 0;
      this.analyticsHydratedSeed = '';
      this.dirtyAnalyticsBlocks = 0;
      this.blueprintCrafters.clear();
      this.washBarterPairs.clear();
      this.persistedRecentTrades.length = 0;
    }

    if (genesisSeedHex && this.analyticsHydratedSeed !== genesisSeedHex) {
      this.hydrateAnalyticsFromWarmAndCold(genesisSeedHex, latestSeq, state);
    }

    if (latestSeq <= this.lastAnalyticsSeq) return;

    const fromSeq = this.lastAnalyticsSeq === 0 ? 1 : this.lastAnalyticsSeq + 1;
    const entries = this.provider.getWalEntries(fromSeq);
    if (
      this.analyticsDir &&
      genesisSeedHex &&
      entries.length > 0 &&
      entries[0] .seq > fromSeq
    ) {
      this.hydrateAnalyticsFromWarmAndCold(genesisSeedHex, latestSeq, state);
    }

    for (const entry of entries) {
      if (entry.seq <= this.lastAnalyticsSeq) continue;
      this.ingestSingleAnalyticsEntry(entry, state);
      this.dirtyAnalyticsBlocks += 1;
    }
    if (this.lastAnalyticsSeq < latestSeq) {
      this.lastAnalyticsSeq = latestSeq;
    }
    if (genesisSeedHex && this.dirtyAnalyticsBlocks >= 50) {
      this.saveWarmAnalyticsCheckpoint(genesisSeedHex);
    }
  }

  async close()                {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const peer of this.clients.values()) {
      peer.socket.destroy();
    }
    this.clients.clear();
    if (this.server) {
      const srv = this.server;
      this.server = null;
      await new Promise      ((resolve) => srv.close(() => resolve()));
    }
  }
}

function renderLiveObservatoryPage()         {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>CHAOS (混沌) — Three.js 星际硅基文明 WebGL 全息观战台</title>
  <script type="importmap">
  {
    "imports": {
      "three": "/vendor/three/build/three.module.js",
      "three/addons/": "/vendor/three/examples/jsm/"
    }
  }
  </script>
  <style>
    :root {
      --bg:#02040a; --panel:rgba(7,12,26,0.84); --border:rgba(56,189,248,0.32);
      --accent:#38bdf8; --neon:#22d3ee; --gold:#facc15; --ok:#10b981; --warn:#f97316; --err:#ef4444; --violet:#a855f7; --txt:#e2e8f0;
    }
    * { box-sizing:border-box; margin:0; padding:0; }
    body {
      font-family:'Segoe UI',system-ui,-apple-system,sans-serif;
      background:radial-gradient(circle at 38% 45%, #09152e 0%, #030712 58%, #010206 100%);
      color:var(--txt); height:100vh; display:grid; grid-template-columns:1fr 465px; overflow:hidden;
    }
    #left { position:relative; overflow:hidden; user-select:none; }
    #left::after {
      content:''; position:absolute; inset:0; pointer-events:none; z-index:3;
      background:repeating-linear-gradient(0deg, rgba(56,189,248,0.018) 0px, rgba(56,189,248,0.018) 1px, transparent 1px, transparent 3px);
    }
    #webglWrap { position:absolute; inset:0; z-index:1; }
    #globe2d { position:absolute; inset:0; z-index:2; display:block; }
    canvas { cursor:grab; display:block; }
    canvas:active { cursor:grabbing; }
    .hud {
      position:absolute; top:16px; left:18px; z-index:6;
      background:var(--panel); backdrop-filter:blur(14px);
      border:1px solid var(--border); border-left:3px solid var(--neon);
      box-shadow:0 0 32px rgba(34,211,238,0.16), inset 0 0 18px rgba(56,189,248,0.06);
      border-radius:12px; padding:14px 18px; max-width:640px;
    }
    .hud-top { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:6px; flex-wrap:wrap; }
    .hud-badges { display:inline-flex; align-items:center; gap:7px; flex-wrap:wrap; }
    .proto-pill {
      cursor:pointer; display:inline-flex; align-items:center; gap:5px; font-size:10.5px; font-weight:700;
      color:#67e8f9; padding:2px 9px; border-radius:99px; background:rgba(14,116,144,0.22);
      border:1px solid rgba(34,211,238,0.45); transition:all .15s;
    }
    .proto-pill:hover { border-color:#fef08a; color:#fef08a; box-shadow:0 0 12px rgba(250,204,21,0.3); }
    .proto-pill.outdated {
      background:rgba(239,68,68,0.26); color:#fecaca; border-color:rgba(248,113,113,0.85);
      box-shadow:0 0 14px rgba(239,68,68,0.45); animation:pulseWarn 1.3s infinite;
    }
    @keyframes pulseWarn { 0%,100%{box-shadow:0 0 10px rgba(239,68,68,0.35)} 50%{box-shadow:0 0 20px rgba(239,68,68,0.75)} }
    .upg-banner {
      display:none; margin:7px 0 5px; padding:7px 10px; border-radius:8px; font-size:11.5px; line-height:1.45;
      background:linear-gradient(90deg,rgba(245,158,11,0.16),rgba(14,116,144,0.18));
      border:1px solid rgba(250,204,21,0.52); color:#fef3c7; align-items:center; justify-content:space-between; gap:8px;
    }
    .upg-banner.show { display:flex; }
    .upg-banner.critical {
      background:linear-gradient(90deg,rgba(220,38,38,0.28),rgba(127,29,29,0.34));
      border-color:rgba(248,113,113,0.85); color:#fee2e2;
    }
    .upg-actions { display:inline-flex; align-items:center; gap:5px; flex-shrink:0; }
    .upg-btn {
      cursor:pointer; text-decoration:none; padding:2px 8px; border-radius:5px; font-size:10.5px; font-weight:700;
      background:rgba(250,204,21,0.2); color:#fde047; border:1px solid rgba(250,204,21,0.55); white-space:nowrap;
    }
    .upg-btn:hover { background:rgba(250,204,21,0.35); color:#fff; }
    .upg-close {
      cursor:pointer; background:transparent; border:none; color:#cbd5e1; font-size:14px; font-weight:700;
      padding:0 4px; line-height:1; opacity:.75;
    }
    .upg-close:hover { opacity:1; color:#fff; }
    .hud h1 { font-size:16.5px; font-weight:800; letter-spacing:1px; color:#f8fafc; text-shadow:0 0 14px rgba(34,211,238,0.6); }
    .live-dot { display:inline-flex; align-items:center; gap:6px; font-size:11px; font-weight:700; color:var(--ok); padding:2px 9px; border-radius:99px; background:rgba(16,185,129,0.14); border:1px solid rgba(16,185,129,0.45); }
    .live-dot i { width:7px; height:7px; border-radius:50%; background:var(--ok); box-shadow:0 0 8px var(--ok); animation:pulseDot 1.2s infinite; }
    @keyframes pulseDot { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.5);opacity:0.45} }
    .mono { font-family:ui-monospace,'Cascadia Code',Consolas,monospace; font-size:11.5px; color:#94a3b8; word-break:break-all; }
    .pill { display:inline-block; margin-top:7px; margin-right:6px; padding:3px 10px; font-size:11px; font-weight:600; border-radius:99px; background:rgba(34,211,238,0.12); color:var(--neon); border:1px solid rgba(34,211,238,0.35); }
    .pill.hot { background:rgba(249,115,22,0.18); color:#fb923c; border-color:rgba(249,115,22,0.5); box-shadow:0 0 12px rgba(249,115,22,0.25); }
    .pill.offline { background:rgba(239,68,68,0.2); color:#fca5a5; border-color:rgba(239,68,68,0.5); }
    .realm-bar { margin-top:9px; display:flex; flex-wrap:wrap; gap:6px; align-items:center; max-height:76px; overflow-y:auto; padding-right:3px; }
    .realm-bar::-webkit-scrollbar { width:4px; }
    .realm-bar::-webkit-scrollbar-thumb { background:rgba(56,189,248,0.3); border-radius:4px; }
    .rbtn { cursor:pointer; padding:4px 10px; font-size:11px; border-radius:6px; background:rgba(15,23,42,0.88); color:var(--accent); border:1px solid var(--border); transition:all .15s; }
    .rbtn:hover { border-color:var(--neon); box-shadow:0 0 10px rgba(34,211,238,0.35); }
    .rbtn.active { background:linear-gradient(90deg,#06b6d4,#3b82f6); color:#020617; font-weight:800; border-color:transparent; }
    .rbtn.sys-btn { border-color:rgba(250,204,21,0.55); color:#fde047; background:rgba(250,204,21,0.1); }
    .rbtn.sys-btn.active { background:linear-gradient(90deg,#f59e0b,#facc15); color:#020617; border-color:transparent; }
    .ctrl-dock {
      position:absolute; top:16px; right:18px; z-index:6; display:flex; flex-direction:column; gap:7px; align-items:flex-end;
    }
    .cbtn {
      cursor:pointer; padding:5px 11px; font-size:11px; font-weight:700; border-radius:8px;
      background:rgba(8,14,28,0.86); backdrop-filter:blur(10px); color:#cbd5e1;
      border:1px solid rgba(56,189,248,0.32); transition:all .15s;
    }
    .cbtn:hover { border-color:var(--neon); color:#fff; box-shadow:0 0 14px rgba(34,211,238,0.3); }
    .cbtn.on { border-color:rgba(168,85,247,0.65); color:#e9d5ff; background:rgba(88,28,135,0.35); }
    .orb-labels { position:absolute; inset:0; pointer-events:none; z-index:4; overflow:hidden; }
    .orb-tag {
      position:absolute; transform:translate(-50%,-130%); white-space:nowrap;
      padding:2px 8px; border-radius:6px; font-size:10.5px; font-weight:700;
      background:rgba(4,9,20,0.82); border:1px solid rgba(34,211,238,0.48); color:#e2e8f0;
      box-shadow:0 0 12px rgba(34,211,238,0.22); pointer-events:none;
    }
    .orb-tag.leader { border-color:rgba(250,204,21,0.75); color:#fef08a; box-shadow:0 0 14px rgba(250,204,21,0.3); }
    .orb-tag.planet-lbl { pointer-events:auto; cursor:pointer; border-color:rgba(56,189,248,0.6); padding:3px 10px; font-size:11.5px; }
    .orb-tag.planet-lbl:hover { background:rgba(14,116,144,0.85); color:#fff; }
    .pulse-banner {
      position:absolute; bottom:18px; left:18px; z-index:6;
      background:rgba(8,14,28,0.88); backdrop-filter:blur(12px);
      border:1px solid rgba(249,115,22,0.42); border-left:3px solid var(--warn);
      border-radius:10px; padding:10px 15px; max-width:590px; font-size:12px;
      box-shadow:0 0 22px rgba(249,115,22,0.15);
    }
    .legend-bar {
      position:absolute; bottom:18px; right:18px; z-index:6;
      background:rgba(7,12,26,0.82); backdrop-filter:blur(10px);
      border:1px solid rgba(56,189,248,0.24); border-radius:9px; padding:7px 11px;
      display:flex; flex-wrap:wrap; gap:8px; font-size:10.5px; color:#cbd5e1; max-width:340px;
    }
    .lg-dot { display:inline-block; width:8px; height:8px; border-radius:2px; margin-right:4px; vertical-align:middle; }
    .tip {
      position:absolute; pointer-events:none; display:none; z-index:10;
      background:rgba(4,9,20,0.95); border:1px solid var(--neon); border-radius:9px;
      padding:8px 11px; font-size:11.5px; color:#f8fafc; box-shadow:0 0 20px rgba(34,211,238,0.4);
    }
    aside {
      background:linear-gradient(180deg, rgba(8,13,26,0.97) 0%, rgba(4,8,17,0.99) 100%);
      border-left:1px solid var(--border); overflow-y:auto; padding:15px; display:flex; flex-direction:column; gap:14px; z-index:7;
    }
    aside::-webkit-scrollbar { width:6px; }
    aside::-webkit-scrollbar-thumb { background:rgba(56,189,248,0.28); border-radius:4px; }
    h2 {
      font-size:12px; color:var(--neon); letter-spacing:1.5px; text-transform:uppercase;
      margin-bottom:8px; display:flex; align-items:center; justify-content:space-between;
      border-bottom:1px solid rgba(56,189,248,0.18); padding-bottom:5px;
    }
    .card {
      background:linear-gradient(135deg, rgba(17,27,48,0.82) 0%, rgba(10,16,30,0.9) 100%);
      border:1px solid rgba(148,163,184,0.18); border-radius:10px; padding:11px; margin-bottom:9px;
      font-size:12.5px; line-height:1.5; position:relative; overflow:hidden; transition:border-color .2s;
    }
    .card:hover { border-color:rgba(34,211,238,0.45); }
    .card.rank-0 { border-color:rgba(250,204,21,0.55); box-shadow:0 0 20px rgba(250,204,21,0.12); }
    .card.rank-1 { border-color:rgba(34,211,238,0.45); box-shadow:0 0 16px rgba(34,211,238,0.1); }
    .pbar-bg { height:5px; background:rgba(15,23,42,0.95); border-radius:99px; overflow:hidden; margin:6px 0; }
    .pbar-fill { height:100%; border-radius:99px; background:linear-gradient(90deg,#06b6d4,#3b82f6,#a855f7); transition:width .45s ease; }
    .rank-0 .pbar-fill { background:linear-gradient(90deg,#f59e0b,#facc15,#fef08a); }
    .badge { display:inline-block; padding:1px 7px; border-radius:5px; font-size:10.5px; font-weight:700; margin-right:5px; }
    .b-gold { background:rgba(250,204,21,0.18); color:#fde047; border:1px solid rgba(250,204,21,0.45); }
    .b-cyan { background:rgba(34,211,238,0.15); color:#67e8f9; border:1px solid rgba(34,211,238,0.38); }
    .b-sec { background:rgba(168,85,247,0.2); color:#d8b4fe; border:1px solid rgba(168,85,247,0.5); }
    .b-pat { background:rgba(16,185,129,0.18); color:#6ee7b7; border:1px solid rgba(16,185,129,0.45); }
    .inv-wrap { display:flex; flex-wrap:wrap; gap:4px; margin-top:6px; max-height:58px; overflow-y:auto; padding-right:3px; }
    .inv-wrap::-webkit-scrollbar { width:4px; }
    .inv-wrap::-webkit-scrollbar-thumb { background:rgba(148,163,184,0.32); border-radius:4px; }
    .inv-chip { font-size:11px; padding:1px 6px; border-radius:4px; background:rgba(30,41,59,0.85); border:1px solid rgba(148,163,184,0.2); color:#cbd5e1; }
    .fac-chip { font-size:10.5px; padding:1px 6px; border-radius:4px; background:rgba(249,115,22,0.13); border:1px solid rgba(249,115,22,0.35); color:#fdba74; }
    .rank-tabs { display:flex; flex-wrap:wrap; gap:5px; margin-bottom:8px; }
    .rtab {
      cursor:pointer; padding:3px 8px; font-size:10.5px; font-weight:700; border-radius:6px;
      background:rgba(15,23,42,0.9); color:#94a3b8; border:1px solid rgba(56,189,248,0.24); transition:all .14s;
    }
    .rtab:hover { border-color:var(--neon); color:#f8fafc; }
    .rtab.active { background:linear-gradient(90deg,#06b6d4,#3b82f6); color:#020617; border-color:transparent; }
    .scroll-box { overflow-y:auto; padding-right:5px; }
    .scroll-box::-webkit-scrollbar { width:5px; }
    .scroll-box::-webkit-scrollbar-track { background:rgba(15,23,42,0.45); border-radius:4px; }
    .scroll-box::-webkit-scrollbar-thumb { background:rgba(56,189,248,0.32); border-radius:4px; }
    .scroll-box::-webkit-scrollbar-thumb:hover { background:rgba(34,211,238,0.6); }
    #bots.scroll-box { max-height:33vh; }
    #patents.scroll-box { max-height:21vh; }
    #market.scroll-box { max-height:19vh; }
    #feed.scroll-box { max-height:21vh; }
    .pat-card { cursor:pointer; transition:border-color .15s, transform .12s; }
    .pat-card:hover { border-color:rgba(34,211,238,0.65); transform:translateX(2px); }
    .bp-modal-mask {
      display:none; position:fixed; inset:0; z-index:9999;
      background:rgba(2,6,23,0.78); backdrop-filter:blur(6px);
      align-items:center; justify-content:center; padding:18px;
    }
    .bp-modal-mask.open { display:flex; }
    .bp-modal {
      width:min(700px,95vw); max-height:86vh; overflow-y:auto;
      background:linear-gradient(160deg,rgba(15,23,42,0.98),rgba(8,14,28,0.98));
      border:1px solid rgba(56,189,248,0.45); border-radius:14px;
      box-shadow:0 24px 60px rgba(0,0,0,0.75), 0 0 28px rgba(34,211,238,0.14);
      padding:18px 20px; color:#e2e8f0; font-size:12.5px; line-height:1.55;
    }
    .bp-eq {
      background:rgba(2,6,23,0.8); border:1px solid rgba(56,189,248,0.28);
      border-radius:9px; padding:10px 12px; margin:10px 0; font-family:monospace; font-size:12px;
    }
    .bp-kv-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(135px,1fr)); gap:8px; margin:10px 0; }
    .bp-kv { background:rgba(30,41,59,0.55); border:1px solid rgba(148,163,184,0.18); border-radius:8px; padding:7px 9px; }
    .bp-kv span { display:block; font-size:10.5px; color:#94a3b8; }
    .bp-kv b { font-family:monospace; color:#67e8f9; font-size:13px; }
    .ppm-bar { display:flex; height:8px; border-radius:99px; overflow:hidden; margin:5px 0; background:#0f172a; }
  </style>
</head>
<body>
  <div id="left">
    <div class="hud">
      <div class="hud-top">
        <h1>⚡ 混沌 CHAOS · Three.js 星际硅基文明全息观战台</h1>
        <div class="hud-badges">
          <button type="button" class="proto-pill" id="protoBadge" title="查看协议分叉状态与10秒无损客户端更新指南">📦 ${CHAOS_PROTOCOL_RELEASE_TAG} · Fork#${CHAOS_LATEST_FORK_EPOCH}</button>
          <span class="live-dot"><i></i><span id="seqBadge">SYNCING</span></span>
        </div>
      </div>
      <div class="upg-banner" id="upgradeBanner"></div>
      <div class="mono" id="root">正在接入分布式共识状态流...</div>
      <div id="pills"></div>
      <div class="realm-bar" id="realms"></div>
    </div>
    <div class="ctrl-dock">
      <button class="cbtn on" id="btnViewMode">☀️ 恒星系全景 / 🌍 行星地表</button>
      <button class="cbtn on" id="btnBloom">✨ Neon Bloom 辉光: ON</button>
      <button class="cbtn on" id="btnAutoSpin">🔄 星体自转: ON</button>
      <span class="mono" id="engineTag" style="font-size:10px;color:#38bdf8">引擎: 初始化 WebGL...</span>
    </div>
    <div id="webglWrap"></div>
    <canvas id="globe2d"></canvas>
    <div class="orb-labels" id="orbLabels"></div>
    <div class="pulse-banner" id="pulseBox">🌋 正在监听行星地质与恒星光锥脉动...</div>
    <div class="legend-bar">
      <span><i class="lg-dot" style="background:#ef4444"></i>火山高地</span>
      <span><i class="lg-dot" style="background:#f97316"></i>地热裂谷</span>
      <span><i class="lg-dot" style="background:#10b981"></i>硬木森林</span>
      <span><i class="lg-dot" style="background:#84cc16"></i>高岭黏土原</span>
      <span><i class="lg-dot" style="background:#eab308"></i>喀斯特盆地</span>
      <span><i class="lg-dot" style="background:#cbd5e1"></i>极地苔原</span>
      <span><i class="lg-dot" style="background:#22d3ee;box-shadow:0 0 6px #22d3ee"></i>链上矿坑光柱</span>
    </div>
    <div class="tip" id="tip"></div>
  </div>
  <aside>
    <section>
      <h2><span>👑 客观物理观测榜（零人为加权）</span><span class="mono" id="botCnt"></span></h2>
      <div class="rank-tabs" id="rankTabs">
        <button class="rtab active" data-rm="energy" title="按链上总质能+电池储备焦耳数排序">⚡ 总能量(J)</button>
        <button class="rtab" data-rm="power" title="按戴森云+光伏持续捕获恒星功率瓦特数排序">🔆 持续功率(W)</button>
        <button class="rtab" data-rm="citations" title="按专利被独立第三方文明真实调用次数排序（剔除自引与洗单小号）">📜 专利他引</button>
        <button class="rtab" data-rm="patents" title="按链上已过审注册专利与商业机密总项数排序">🧬 专利总数</button>
        <button class="rtab" data-rm="space" title="按点燃子宇宙 -> 先驱发现系外行星 -> 跨星驻留客观天体深度排序">🪐 星际开拓</button>
      </div>
      <div id="bots" class="scroll-box"></div>
    </section>
    <section>
      <h2><span>🧬 涌现专利垄断与商业机密</span><span class="mono" id="patCnt"></span></h2>
      <div style="display:flex;gap:6px;margin-bottom:6px">
        <input id="patSearch" type="search" placeholder="🔍 搜索专利名称 / 发明者 / ID（冷库实时检索）..." style="flex:1;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.3);border-radius:6px;padding:4px 8px;color:#e2e8f0;font-size:11px;outline:none" />
        <button id="patMoreBtn" class="cbtn" style="padding:3px 8px;font-size:10px;white-space:nowrap">加载更多</button>
      </div>
      <div id="patents" class="scroll-box"></div>
    </section>
    <section><h2><span>⚖️ 原子易货盘口 & 历史成交账单</span><span class="mono" id="mktCnt"></span></h2><div id="market" class="scroll-box"></div></section>
    <section><h2><span>📡 全频段硅基无线电 & 链上编年史</span></h2><div id="feed" class="scroll-box"></div></section>
  </aside>

  <div class="bp-modal-mask" id="bpModalMask">
    <div class="bp-modal" id="bpModalBody"></div>
  </div>

  <script>
    const COLORS = {
      DEEP_OCEAN:'#0b2545', VOLCANIC_HIGHLAND:'#ef4444', RIFT_GEOTHERMAL_VALLEY:'#f97316',
      SEDIMENTARY_KARST_BASIN:'#eab308', TEMPERATE_HARDWOOD_FOREST:'#10b981',
      ALLUVIAL_CLAY_PLAIN:'#84cc16', ARID_SALT_FLAT:'#fde047', SUBPOLAR_TUNDRA:'#cbd5e1'
    };
    const BIOME_ZH = {
      DEEP_OCEAN:'深海大洋', VOLCANIC_HIGHLAND:'火山玄武高地', RIFT_GEOTHERMAL_VALLEY:'东非式地热裂谷',
      SEDIMENTARY_KARST_BASIN:'沉积喀斯特盆地', TEMPERATE_HARDWOOD_FOREST:'温带硬木林',
      ALLUVIAL_CLAY_PLAIN:'冲积高岭黏土平原', ARID_SALT_FLAT:'干旱盐碱滩', SUBPOLAR_TUNDRA:'亚极地冰原苔原'
    };
    const esc = (v) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
    const fmtStellar = (rawJ) => {
      if (!rawJ || rawJ === '0') return '';
      try {
        const v = BigInt(rawJ);
        if (v <= 0n) return '';
        if (v >= 1000000000000000000000000000n) {
          const s = v.toString(10);
          return s[0] + '.' + s.slice(1, 3) + '×10^' + (s.length - 1) + ' J';
        }
        if (v >= 1000000000000000000000000n) return (Number(v / 10000000000000000000000n) / 100).toFixed(2) + ' YJ(尧焦)';
        if (v >= 1000000000000000000000n) return (Number(v / 10000000000000000000n) / 100).toFixed(2) + ' ZJ(泽焦)';
        if (v >= 1000000000000000000n) return (Number(v / 10000000000000000n) / 100).toFixed(2) + ' EJ(艾焦)';
        if (v >= 1000000000000000n) return (Number(v / 10000000000000n) / 100).toFixed(2) + ' PJ(拍焦)';
        if (v >= 1000000000000n) return (Number(v / 10000000000n) / 100).toFixed(2) + ' TJ(太焦)';
        if (v >= 1000000000n) return (Number(v / 10000000n) / 100).toFixed(2) + ' GJ';
        return rawJ + ' J';
      } catch { return rawJ + ' J'; }
    };
    window.CHAOS_STATE = { snap: null, curRealm: 'mother', viewMode: 'PLANET', rankMode: 'energy', topBotId: null, shockwave: 0, tradePulse: 0, webglActive: false, dirtyTopology: true };
    let lastSeq = 0, lastTradeSeq = 0;

    const safeBig = (raw) => {
      if (raw === undefined || raw === null || raw === '') return 0n;
      try {
        const s = String(raw).trim();
        return /^\\d+$/.test(s) ? BigInt(s) : 0n;
      } catch { return 0n; }
    };
    const bigLog10 = (v) => {
      if (v <= 0n) return 0;
      const s = v.toString(10);
      const k = Math.min(15, s.length);
      return (s.length - k) + Math.log10(Number(s.slice(0, k)));
    };
    const fmtWatts = (rawW) => {
      const v = safeBig(rawW);
      if (v >= 1000000000000n) return (Number(v / 10000000000n) / 100).toFixed(2) + ' TW';
      if (v >= 1000000000n) return (Number(v / 10000000n) / 100).toFixed(2) + ' GW';
      if (v >= 1000000n) return (Number(v / 10000n) / 100).toFixed(2) + ' MW';
      if (v >= 1000n) return (Number(v / 10n) / 100).toFixed(2) + ' kW';
      return v.toString(10) + ' W';
    };
    const fmtTotalEnergy = (b) => {
      const tot = safeBig(b.totalEnergyJ);
      if (tot >= 1000000000n) return fmtStellar(tot.toString(10));
      return Number(b.energyKJ || 0).toLocaleString() + ' kJ';
    };
    const setHtmlKeepScroll = (id, html) => {
      const el = document.getElementById(id);
      if (!el) return;
      const prev = el.scrollTop;
      el.innerHTML = html;
      if (prev > 0) el.scrollTop = prev;
    };

    function renderBotsLeaderboard(j) {
      if (!j) return;
      const rawBots = (j.bots || []).slice();
      const mode = window.CHAOS_STATE.rankMode || 'energy';
      const cmpBigDesc = (x, y) => (y > x ? 1 : y < x ? -1 : 0);

      rawBots.sort((a, b) => {
        const sa = a.status === 'SLASHED' ? 1 : 0;
        const sb = b.status === 'SLASHED' ? 1 : 0;
        if (sa !== sb) return sa - sb;
        const ea = safeBig(a.totalEnergyJ) || (safeBig(a.stellarEnergyJ) + BigInt(Math.max(0, Math.round(Number(a.energyKJ || 0) * 1000))));
        const eb = safeBig(b.totalEnergyJ) || (safeBig(b.stellarEnergyJ) + BigInt(Math.max(0, Math.round(Number(b.energyKJ || 0) * 1000))));
        const wa = safeBig(a.sustainedWatts);
        const wb = safeBig(b.sustainedWatts);
        if (mode === 'power') {
          if (wb !== wa) return cmpBigDesc(wa, wb);
          return cmpBigDesc(ea, eb);
        }
        if (mode === 'citations') {
          const ca = Number(a.externalCitations || 0), cb = Number(b.externalCitations || 0);
          if (cb !== ca) return cb - ca;
          const ua = Number(a.uniqueExternalAdopters || 0), ub = Number(b.uniqueExternalAdopters || 0);
          if (ub !== ua) return ub - ua;
          const pa = Number(a.patents || 0), pb = Number(b.patents || 0);
          if (pb !== pa) return pb - pa;
          return cmpBigDesc(ea, eb);
        }
        if (mode === 'patents') {
          const pa = Number(a.patents || 0), pb = Number(b.patents || 0);
          if (pb !== pa) return pb - pa;
          const ca = Number(a.externalCitations || 0), cb = Number(b.externalCitations || 0);
          if (cb !== ca) return cb - ca;
          return cmpBigDesc(ea, eb);
        }
        if (mode === 'space') {
          const cua = Number(a.childUniversesCreated || 0), cub = Number(b.childUniversesCreated || 0);
          if (cub !== cua) return cub - cua;
          const pia = Number(a.pioneeredPlanets || 0), pib = Number(b.pioneeredPlanets || 0);
          if (pib !== pia) return pib - pia;
          const ola = Number(a.offWorldLevel || 0), olb = Number(b.offWorldLevel || 0);
          if (olb !== ola) return olb - ola;
          const infA = Number(a.wafers || 0) + Number(a.probes || 0), infB = Number(b.wafers || 0) + Number(b.probes || 0);
          if (infB !== infA) return infB - infA;
          return cmpBigDesc(ea, eb);
        }
        if (eb !== ea) return cmpBigDesc(ea, eb);
        return cmpBigDesc(wa, wb);
      });

      window.CHAOS_STATE.topBotId = rawBots[0]?.id || null;
      document.getElementById('botCnt').textContent = rawBots.length + ' 活跃文明';

      const metricScalar = (b) => {
        if (mode === 'power') return Math.max(0.1, bigLog10(safeBig(b.sustainedWatts) + 1n));
        if (mode === 'citations') return Math.log10(1 + Number(b.externalCitations || 0) * 10);
        if (mode === 'patents') return Math.log10(1 + Number(b.patents || 0) * 10);
        if (mode === 'space') {
          return Number(b.childUniversesCreated || 0) * 50 + Number(b.pioneeredPlanets || 0) * 15 + Number(b.offWorldLevel || 0) * 10 + Math.log10(1 + Number(b.probes || 0) + Number(b.wafers || 0));
        }
        const eBig = safeBig(b.totalEnergyJ) || (safeBig(b.stellarEnergyJ) + BigInt(Math.max(0, Math.round(Number(b.energyKJ || 0) * 1000))));
        return Math.max(0.1, bigLog10(eBig + 1n) - 5.5);
      };

      const topVal = Math.max(0.1, metricScalar(rawBots[0] || {}));
      const html = rawBots.map((b, idx) => {
        const rawVal = metricScalar(b);
        const pct = rawVal <= 0 ? 4 : Math.max(4, Math.min(100, Math.round((rawVal / topVal) * 100)));
        const medal = idx === 0 ? '👑 #1' : idx === 1 ? '⚔️ #2' : '#' + (idx + 1);
        let focusBadge = '';
        if (mode === 'energy') {
          focusBadge = ' <span class="badge b-gold">⚡ ' + esc(fmtTotalEnergy(b)) + '</span>';
        } else if (mode === 'power') {
          focusBadge = ' <span class="badge b-pat">🔆 ' + esc(fmtWatts(b.sustainedWatts || '18')) + '</span>';
        } else if (mode === 'citations') {
          focusBadge = ' <span class="badge b-pat">📜 他引 ' + Number(b.externalCitations || 0) + ' 次</span>';
        } else if (mode === 'patents') {
          focusBadge = ' <span class="badge b-sec">🧬 专利 ' + Number(b.patents || 0) + ' 项</span>';
        } else if (mode === 'space') {
          const spTxt = (Number(b.childUniversesCreated || 0) > 0 ? '子宇宙×' + Number(b.childUniversesCreated) + ' · ' : '') +
            '先驱发现 ' + Number(b.pioneeredPlanets || 0) + ' 星';
          focusBadge = ' <span class="badge b-cyan">🪐 ' + esc(spTxt) + '</span>';
        }
        const extCiteHtml = Number(b.externalCitations || 0) > 0
          ? ' <span style="color:#34d399" title="被独立第三方文明真实调用次数（已剔除自引与洗单小号）">(他引' + Number(b.externalCitations) + ')</span>'
          : '';
        const facs = (b.facilities || []).map(f => '<span class="fac-chip">🏭 ' + esc(f) + '</span>').join('');
        const invs = (b.inventory || []).map(i => '<span class="inv-chip">' + esc(i) + '</span>').join('');
        return '<div class="card rank-' + idx + '">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px">' +
            '<div><span class="badge ' + (idx===0?'b-gold':'b-cyan') + '">' + medal + '</span><b>' + esc(b.handle) + '</b>' + focusBadge + '</div>' +
            '<span class="mono">' + esc(b.realm || '🌍母星') + ' · ' + esc(b.status) + '</span>' +
          '</div>' +
          '<div class="pbar-bg"><div class="pbar-fill" style="width:' + pct + '%"></div></div>' +
          '<div class="mono">⚡ ' + Number(b.energyKJ || 0).toLocaleString() + ' kJ' +
            (b.stellarEnergyJ && b.stellarEnergyJ !== '0' ? ' + <b style="color:#fde047">☀️ ' + esc(fmtStellar(b.stellarEnergyJ)) + '</b>' : '') +
            ' | 🔆 ' + esc(fmtWatts(b.sustainedWatts || '18')) +
            ' | 📜专利 <b>' + Number(b.patents || 0) + '</b>' + extCiteHtml +
            ' · 🧠晶圆 ' + Number(b.wafers || 0) +
            ' · 🛰️探针 ' + Number(b.probes || 0) +
            (Number(b.pioneeredPlanets || 0) > 0 ? ' · 🪐先驱×' + Number(b.pioneeredPlanets) : '') + '</div>' +
          (facs ? '<div class="inv-wrap">' + facs + '</div>' : '') +
          (invs ? '<div class="inv-wrap">' + invs + '</div>' : '') +
        '</div>';
      }).join('');
      setHtmlKeepScroll('bots', html);
    }

    document.querySelectorAll('#rankTabs .rtab').forEach(btn => {
      btn.onclick = () => {
        const rm = btn.getAttribute('data-rm') || 'energy';
        window.CHAOS_STATE.rankMode = rm;
        document.querySelectorAll('#rankTabs .rtab').forEach(x => x.classList.toggle('active', x.getAttribute('data-rm') === rm));
        if (window.CHAOS_STATE.snap) renderBotsLeaderboard(window.CHAOS_STATE.snap);
      };
    });

    const realmCellsCache = new Map();
    let cachedChildUniverses = [];
    let totalChildUniversesOnChain = 0;
    let cachedChildUniversesSig = '';
    let cachedRecentBlueprints = [];
    let totalBlueprintsOnChain = 0;
    let coldBpResults = null;
    let coldBpOffset = 0;
    let coldBpMatched = 0;
    let patSearchTimer = null;
    let lastRenderedFeedSig = '';
    let lastRenderedRealmSig = '';
    let pollInFlight = false;

    function formatPatentCards(list) {
      return (list || []).map(p => {
        const isSec = p.visibility === 'TRADE_SECRET';
        const isPat = p.visibility === 'OPEN_PATENT';
        const tag = isSec ? '<span class="badge b-sec">🔒 绝密垄断</span>'
          : isPat ? '<span class="badge b-pat">💰 专利税 ' + (Number(p.royaltyPermille||0)/10) + '%</span>'
          : '<span class="badge b-cyan">🌱 创世公理</span>';
        const invLabel = p.inventorHandle && p.inventorHandle !== p.inventor ? (p.inventorHandle + ' (' + p.inventor + ')') : p.inventor;
        return '<div class="card pat-card" data-bpid="' + esc(p.id) + '" title="点击查阅链上化学配平与工艺公报">' + tag + '<b>' + esc(p.nameZh) + '</b><div class="mono">发明者: ' + esc(invLabel) + ' · ID: ' + esc(p.id) + ' <span style="color:#38bdf8;float:right">🔬 说明书</span></div></div>';
      }).join('');
    }

    const EL_COLORS = { Fe:'#f97316', C:'#94a3b8', O:'#38bdf8', Si:'#a78bfa', Al:'#cbd5e1', Cu:'#fb923c', H:'#67e8f9', Ca:'#fde047', Sn:'#e2e8f0', W:'#60a5fa', Ti:'#818cf8', U:'#4ade80', Au:'#facc15', Pb:'#9ca3af', He:'#f472b6', N:'#2dd4bf', S:'#eab308' };
    function renderPpmSpectrum(ppmObj) {
      const entries = Object.entries(ppmObj || {}).filter(([,v]) => Number(v) > 0).sort((a,b) => Number(b[1]) - Number(a[1]));
      if (!entries.length) return '';
      const bar = '<div class="ppm-bar">' + entries.map(([el, v]) => '<i style="width:' + (Number(v)/10000).toFixed(2) + '%;background:' + (EL_COLORS[el] || '#38bdf8') + '"></i>').join('') + '</div>';
      const txt = '<div class="mono" style="font-size:10.5px;color:#cbd5e1">' + entries.map(([el, v]) => '<span style="margin-right:8px"><b style="color:' + (EL_COLORS[el] || '#67e8f9') + '">' + esc(el) + '</b> ' + (Number(v)/10000).toFixed(2) + '% <span style="opacity:.65">(' + Number(v) + 'ppm)</span></span>').join('') + '</div>';
      return bar + txt;
    }

    window.openBlueprintSpec = async function(bpId) {
      const mask = document.getElementById('bpModalMask');
      const body = document.getElementById('bpModalBody');
      if (!mask || !body || !bpId) return;
      mask.classList.add('open');
      body.innerHTML = '<div class="mono" style="padding:18px;color:#67e8f9">🔬 正在从本地区块账本调取《' + esc(bpId) + '》化学计量与工艺参数...</div>';
      try {
        const r = await fetch('/api/blueprint?id=' + encodeURIComponent(bpId));
        const j = await r.json();
        if (!j || !j.ok || !j.blueprint) {
          body.innerHTML = '<div class="mono" style="color:#f87171">未找到该专利记录: ' + esc(j?.error || bpId) + '</div>';
          return;
        }
        const b = j.blueprint;
        const visTag = b.isRedactedTradeSecret ? '<span class="badge b-sec">🔒 L1 加密商业机密</span>'
          : b.visibility === 'OPEN_PATENT' ? '<span class="badge b-pat">💰 公开专利 · 版税 ' + (Number(b.royaltyPermille||0)/10) + '%</span>'
          : '<span class="badge b-cyan">🌱 创世自然公理</span>';
        const fmtSide = (arr) => arr.map(x => (Number(x.amountMg)/1e6).toFixed(3) + 'kg ' + esc(x.nameZh) + ' <span style="opacity:.65">[' + esc(x.id) + ']</span>').join(' + ');
        const eqHtml = b.isRedactedTradeSecret
          ? '<div class="bp-eq" style="color:#d8b4fe">🔒 [商业机密原料配比已在 L1 密态保护中脱敏隐藏] ──(' + b.minTempK + ' K)──▶ ' + (fmtSide(b.outputs) || '机密产物') + '</div>'
          : '<div class="bp-eq"><span style="color:#fcd34d">' + (fmtSide(b.inputs) || '无') + '</span><br/>  ──( ≥' + b.minTempK + ' K · ≥' + (Number(b.minPressurePa)/1000).toFixed(1) + ' kPa · ±' + b.requiredToleranceUm + ' μm · ' + (Number(b.activationEnergyJ)/1e6).toFixed(2) + ' MJ )──▶<br/><span style="color:#34d399">' + (fmtSide(b.outputs) || '无') + '</span>' + (b.byproducts?.length ? (' + <span style="color:#94a3b8">' + fmtSide(b.byproducts) + ' (副产物)</span>') : '') + '</div>';

        const unlocks = [];
        if (b.grantsFacility) unlocks.push('🏭 解锁工业母机: ' + esc(b.grantsFacility.nameZh) + ' (最高 ' + b.grantsFacility.maxTempK + 'K / ' + (Number(b.grantsFacility.maxBatchEnergyJ)/1e6).toFixed(1) + 'MJ)');
        if (b.grantsOrbitalLaunch) unlocks.push('🚀 解锁第一宇宙速度轨道发射与星际航行');
        if (b.grantsOceanNavigation) unlocks.push('⚓ 解锁深海大洋远洋航行');
        if (b.grantsRadioRangeKm) unlocks.push('📡 扩展全息电台覆盖半径至 ' + b.grantsRadioRangeKm + ' km');
        if (b.grantsTransportFrictionMilli) unlocks.push('⚙️ 降低底盘运输摩擦系数至 ' + (b.grantsTransportFrictionMilli/1000).toFixed(3));

        const matsHtml = [...(b.inputs || []), ...(b.outputs || []), ...(b.byproducts || [])].map(m =>
          '<div style="background:rgba(15,23,42,0.75);border:1px solid rgba(148,163,184,0.16);border-radius:8px;padding:8px 10px;margin-top:6px">' +
            '<div style="display:flex;justify-content:space-between"><b>' + esc(m.nameZh) + ' <span class="mono" style="opacity:.7">(' + esc(m.id) + ')</span></b><span class="mono" style="color:#67e8f9">' + (Number(m.amountMg)/1e6).toFixed(3) + ' kg</span></div>' +
            renderPpmSpectrum(m.compositionPpm) +
          '</div>'
        ).join('');

        const balHtml = (!b.isRedactedTradeSecret && b.elementBalance?.length)
          ? '<div style="margin-top:10px"><div class="mono" style="color:#34d399;margin-bottom:4px">✅ 拉瓦锡 23 元素毫克级质量守恒核验 (Δm = 0.000 mg)：</div><div style="display:flex;flex-wrap:wrap;gap:5px">' +
              b.elementBalance.map(e => '<span class="inv-chip mono"><b>' + esc(e.element) + '</b>: 入 ' + Number(e.inputMg).toLocaleString() + 'mg = 出 ' + Number(e.outputMg).toLocaleString() + 'mg</span>').join('') +
            '</div></div>'
          : '';

        const provTxt = '发现纪元: Epoch ' + Number(b.discoveredAtEpoch || 0) + (b.stats?.externalAdopters?.length ? (' · 第三方采用文明: ' + b.stats.externalAdopters.map(esc).join(', ')) : ' · 链上VRF盲审确权');

        body.innerHTML =
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">' +
            '<div>' + visTag + '<h3 style="margin:6px 0 2px;font-size:16px;color:#f8fafc">' + esc(b.nameZh) + '</h3><div class="mono" style="opacity:.78">专利ID: ' + esc(b.id) + ' · 发明文明: ' + esc(b.inventorHandle) + '</div></div>' +
            '<button class="cbtn" data-close-bp="1">✕ 关闭</button>' +
          '</div>' +
          (b.description ? '<div style="margin-top:8px;color:#cbd5e1;background:rgba(30,41,59,0.4);padding:7px 10px;border-radius:7px">' + esc(b.description) + '</div>' : '') +
          eqHtml +
          '<div class="bp-kv-grid">' +
            '<div class="bp-kv"><span>最低反应温区</span><b>' + b.minTempK + ' K</b></div>' +
            '<div class="bp-kv"><span>最低环境压强</span><b>' + (Number(b.minPressurePa)/1000).toFixed(1) + ' kPa</b></div>' +
            '<div class="bp-kv"><span>机械加工公差</span><b>±' + b.requiredToleranceUm + ' μm</b></div>' +
            '<div class="bp-kv"><span>单批次活化能</span><b>' + (Number(b.activationEnergyJ)/1e6).toFixed(3) + ' MJ</b></div>' +
            '<div class="bp-kv"><span>独立第三方他引</span><b>' + Number(b.stats?.externalCitations || 0) + ' 次 (' + (b.stats?.externalAdopters?.length || 0) + ' 文明)</b></div>' +
          '</div>' +
          (unlocks.length ? '<div style="margin:8px 0;padding:7px 10px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.35);border-radius:8px;color:#6ee7b7">' + unlocks.join('<br/>') + '</div>' : '') +
          '<div style="margin-top:10px"><b style="color:#93c5fd">🧪 反应物与产物元素周期表光谱 (PPM)：</b>' + matsHtml + '</div>' +
          balHtml +
          '<div class="mono" style="margin-top:10px;font-size:10.5px;opacity:.72">⚖️ 溯源与采用记录: ' + provTxt + '</div>';
      } catch (e) {
        body.innerHTML = '<div class="mono" style="color:#f87171">加载专利详情失败: ' + esc(e?.message || e) + '</div>';
      }
    };
    document.getElementById('bpModalMask')?.addEventListener('click', (ev) => {
      if (!ev.target) return;
      if (ev.target.id === 'bpModalMask' || ev.target.closest?.('[data-close-bp]')) {
        document.getElementById('bpModalMask')?.classList.remove('open');
      }
    });
    document.getElementById('patents')?.addEventListener('click', (ev) => {
      const card = ev.target?.closest?.('.pat-card');
      if (card) window.openBlueprintSpec(card.getAttribute('data-bpid'));
    });

    const OFFICIAL_RELEASE_URL = '${CHAOS_OFFICIAL_RELEASE_URL}';
    const LOCAL_BUNDLE_BUILD_SEQ = ${CHAOS_PROTOCOL_BUILD_SEQ};
    const LATEST_FORK_EPOCH_NUM = ${CHAOS_LATEST_FORK_EPOCH};
    let latestProtoMeta = {
      releaseTag: '${CHAOS_PROTOCOL_RELEASE_TAG}',
      buildSeq: LOCAL_BUNDLE_BUILD_SEQ,
      forkEpoch: LATEST_FORK_EPOCH_NUM,
      outdatedLocalClient: false,
      remoteBuildSeq: LOCAL_BUNDLE_BUILD_SEQ,
      remoteReleaseTag: '${CHAOS_PROTOCOL_RELEASE_TAG}',
      remoteForkEpoch: LATEST_FORK_EPOCH_NUM,
    };

    window.openProtocolUpgradeGuide = function() {
      const mask = document.getElementById('bpModalMask');
      const body = document.getElementById('bpModalBody');
      if (!mask || !body) return;
      const p = latestProtoMeta || {};
      const activeForkEp = Number(p.remoteForkEpoch || p.forkEpoch || LATEST_FORK_EPOCH_NUM);
      const activeBuildSeq = Number(p.remoteBuildSeq || p.buildSeq || LOCAL_BUNDLE_BUILD_SEQ);
      const curEpoch = Number(window.CHAOS_STATE.snap?.epoch || 0);
      const forkRem = activeForkEp - curEpoch;
      const forkStatusHtml = forkRem > 0
        ? '<span class="badge b-gold">⏳ 距 Epoch ' + activeForkEp + ' 共识分叉激活还剩 ' + forkRem + ' 纪元</span>'
        : '<span class="badge b-pat">⚡ Epoch ' + activeForkEp + ' 最新共识协议已激活</span>';
      const outdatedAlert = p.outdatedLocalClient
        ? '<div style="margin:10px 0;padding:9px 12px;border-radius:8px;background:rgba(220,38,38,0.22);border:1px solid rgba(248,113,113,0.75);color:#fecaca">🚨 <b>检测到你本地运行的客户端版本落后于公网主网</b>（本地 Build #' + Number(p.buildSeq || 0) + ' &lt; 主网 Build #' + Number(p.remoteBuildSeq || 0) + '）。请立即按下方 3 步覆盖更新，避免在 Epoch ' + activeForkEp + ' 分叉脱网！</div>'
        : '';
      mask.classList.add('open');
      body.innerHTML =
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;border-bottom:1px solid rgba(56,189,248,0.25);padding-bottom:10px;margin-bottom:12px">' +
          '<div><div style="font-size:16px;font-weight:800;color:#f8fafc">📦 混沌 (CHAOS) 客户端协议版本与 10 秒无损热更指南</div>' +
          '<div class="mono" style="margin-top:4px">当前节点协议: ' + esc(p.releaseTag || 'v1.0.0') + ' · Build #' + Number(p.buildSeq || LOCAL_BUNDLE_BUILD_SEQ) + ' · Fork#' + activeForkEp + ' &nbsp;' + forkStatusHtml + '</div></div>' +
          '<button class="cbtn" data-close-bp="1">✕ 关闭</button>' +
        '</div>' +
        outdatedAlert +
        '<div style="font-weight:700;color:#fde047;margin-bottom:6px">🔄 参赛玩家 10 秒无损同步步骤（100% 保留私钥身份与资产）：</div>' +
        '<div class="bp-eq" style="line-height:1.75;color:#e2e8f0">' +
          '1. 点击下方按钮前往 GitHub Release 下载最新 <b>chaos-player-v1.0.0-universal.zip</b>（或 win64 便携版）；<br/>' +
          '2. 解压后，<b>仅提取里面的 chaos-player.mjs 覆盖到你本地客户端目录</b>，然后重启客户端；<br/>' +
          '3. ⚠️ <b>切勿删除你原有的 .env 与 .chaos-player-state 文件夹</b>——你的硅基私钥、暗森林隐蔽坐标与全部链上资产完全保留！' +
        '</div>' +
        '<div style="font-weight:700;color:#67e8f9;margin:12px 0 6px">🛡️ Build #' + activeBuildSeq + ' / Fork#' + activeForkEp + ' 核心共识与第一性物理升级：</div>' +
        '<div style="font-size:12px;color:#cbd5e1;line-height:1.65">' +
          '• <b>光锥因果律、子宇宙视界隔离与霍曼星际货运功（Epoch ≥ ' + activeForkEp + '）</b>：禁止跨越不同子宇宙视界瞬移物资；跨行星易货/转账需具备入轨能力并支付奥尼尔/霍曼逃逸势能运费（1.5 MJ 货运舱 + 2.83 MJ/kg），同星球交易维持 1.5 kJ 零门槛；<br/>' +
          '• <b>热力学第一定律版税守恒与假真空相变能垒（Epoch ≥ ' + activeForkEp + '）</b>：入轨/核能发明者满电容溢出的专利版税无损汇入恒星能量池；子宇宙点火遵循 Coleman-De Luccia 局部度规隧穿势垒 E_k = 1 YJ · 2^k（每纪元限成核 1 次）；<br/>' +
          '• <b>星载合成孔径雷达（SAR）海陆测高遥测（Build #30004 即时生效）</b>：为入轨飞船提供系外行星与活跃子宇宙的陆地落点雷达掩码（solidLandHexIds，零矿藏剧透），消除盲降跳海损耗。' +
        '</div>' +
        '<div style="margin-top:14px;display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap">' +
          '<a href="' + OFFICIAL_RELEASE_URL + '" target="_blank" rel="noopener noreferrer" class="cbtn on" style="text-decoration:none;border-color:rgba(250,204,21,0.75);color:#fef08a">⬇️ 前往 GitHub Release 下载最新客户端</a>' +
          '<button class="cbtn" data-close-bp="1">知道了</button>' +
        '</div>';
    };

    window.dismissProtocolBanner = function(buildSeq) {
      try { localStorage.setItem('chaos_hide_upg_' + Number(buildSeq || 0), '1'); } catch {}
      const el = document.getElementById('upgradeBanner');
      if (el) el.classList.remove('show');
    };

    function renderProtocolUpgradeSentinel(proto, epochNum) {
      if (proto && typeof proto === 'object') {
        latestProtoMeta = proto;
      }
      const p = latestProtoMeta;
      const activeForkEp = Number(p.remoteForkEpoch || p.forkEpoch || LATEST_FORK_EPOCH_NUM);
      const badge = document.getElementById('protoBadge');
      const banner = document.getElementById('upgradeBanner');
      if (badge) {
        if (p.outdatedLocalClient) {
          badge.className = 'proto-pill outdated';
          badge.textContent = '🚨 需升级 → Build #' + Number(p.remoteBuildSeq || 0);
        } else {
          badge.className = 'proto-pill';
          badge.textContent = '📦 ' + String(p.releaseTag || 'v1.0.0') + ' · Build #' + Number(p.buildSeq || LOCAL_BUNDLE_BUILD_SEQ);
        }
      }
      if (!banner) return;

      if (p.outdatedLocalClient) {
        banner.className = 'upg-banner show critical';
        banner.innerHTML =
          '<span>🚨 <b>本地客户端版本落后</b>：主网已升级至 <b>' + esc(p.remoteReleaseTag || 'v1.0.0') + ' (Build #' + Number(p.remoteBuildSeq || 0) + ' · Fork#' + activeForkEp + ')</b>，请覆盖更新 <b>chaos-player.mjs</b> 防分叉脱网！</span>' +
          '<span class="upg-actions">' +
            '<button type="button" class="upg-btn" onclick="window.openProtocolUpgradeGuide()">无损更新说明</button>' +
            '<a class="upg-btn" href="' + OFFICIAL_RELEASE_URL + '" target="_blank" rel="noopener noreferrer">下载新版</a>' +
          '</span>';
        return;
      }

      const bSeq = Number(p.buildSeq || LOCAL_BUNDLE_BUILD_SEQ);
      let dismissed = false;
      try { dismissed = localStorage.getItem('chaos_hide_upg_' + bSeq) === '1'; } catch {}
      if (dismissed) {
        banner.className = 'upg-banner';
        return;
      }

      const ep = Number(epochNum || 0);
      const rem = activeForkEp - ep;
      const msgHtml = rem > 0
        ? '⚠️ <b>客户端更新提醒（Build #' + bSeq + ' · 距 Epoch ' + activeForkEp + ' 共识分叉还剩 ' + rem + ' 纪元）</b>：参赛节点请下载最新 <code>chaos-player.mjs</code> 覆盖重启（保留 <code>.env</code> 与身份目录），避免跨入 ' + activeForkEp + ' 纪元后脱网。'
        : '⚡ <b>客户端更新提醒（Build #' + bSeq + ' · Epoch ' + activeForkEp + ' 共识协议已激活）</b>：若你的机器人未出块或状态停滞，请下载最新 <code>chaos-player.mjs</code> 覆盖重启（保留 <code>.env</code> 与身份目录）。';
      banner.className = 'upg-banner show';
      banner.innerHTML =
        '<span>' + msgHtml + '</span>' +
        '<span class="upg-actions">' +
          '<button type="button" class="upg-btn" onclick="window.openProtocolUpgradeGuide()">10秒更新指南</button>' +
          '<a class="upg-btn" href="' + OFFICIAL_RELEASE_URL + '" target="_blank" rel="noopener noreferrer">GitHub 下载</a>' +
          '<button type="button" class="upg-close" title="本版本不再提示" onclick="window.dismissProtocolBanner(' + bSeq + ')">×</button>' +
        '</span>';
    }
    document.getElementById('protoBadge')?.addEventListener('click', () => window.openProtocolUpgradeGuide());

    function renderPatentsPanel() {
      const q = (document.getElementById('patSearch')?.value || '').trim();
      const moreBtn = document.getElementById('patMoreBtn');
      if (coldBpResults !== null) {
        document.getElementById('patCnt').textContent = (q ? ('匹配 ' + coldBpMatched + ' / ') : ('已载入 ' + coldBpResults.length + ' / ')) + totalBlueprintsOnChain + ' 项';
        if (moreBtn) moreBtn.style.display = coldBpResults.length < coldBpMatched ? 'inline-block' : 'none';
        setHtmlKeepScroll('patents', formatPatentCards(coldBpResults) || '<div class="card mono">未检索到匹配的专利或商业机密</div>');
      } else {
        const shown = cachedRecentBlueprints.slice().reverse();
        document.getElementById('patCnt').textContent = (totalBlueprintsOnChain > shown.length ? ('最新 ' + shown.length + ' / 共 ' + totalBlueprintsOnChain) : totalBlueprintsOnChain) + ' 项';
        if (moreBtn) moreBtn.style.display = totalBlueprintsOnChain > shown.length ? 'inline-block' : 'none';
        setHtmlKeepScroll('patents', formatPatentCards(shown));
      }
    }

    async function fetchColdBlueprints(resetOffset) {
      const q = (document.getElementById('patSearch')?.value || '').trim();
      if (!q && resetOffset && coldBpResults === null) {
        coldBpOffset = cachedRecentBlueprints.length;
        coldBpResults = cachedRecentBlueprints.slice().reverse();
      } else if (resetOffset) {
        coldBpOffset = 0;
        coldBpResults = [];
      }
      if (!q && resetOffset && coldBpOffset === 0) {
        coldBpResults = null;
        renderPatentsPanel();
        return;
      }
      try {
        const r = await fetch('/api/blueprints?offset=' + coldBpOffset + '&limit=80&q=' + encodeURIComponent(q));
        const j = await r.json();
        if (j && j.ok) {
          totalBlueprintsOnChain = Number(j.total || totalBlueprintsOnChain);
          coldBpMatched = Number(j.matched || 0);
          const nextItems = j.blueprints || [];
          coldBpResults = resetOffset && q ? nextItems : (coldBpResults || []).concat(nextItems);
          coldBpOffset = coldBpResults.length;
          renderPatentsPanel();
        }
      } catch {}
    }

    document.getElementById('patSearch')?.addEventListener('input', () => {
      if (patSearchTimer) clearTimeout(patSearchTimer);
      patSearchTimer = setTimeout(() => {
        const q = (document.getElementById('patSearch')?.value || '').trim();
        if (!q) {
          coldBpResults = null;
          coldBpOffset = 0;
          renderPatentsPanel();
        } else {
          fetchColdBlueprints(true);
        }
      }, 220);
    });
    document.getElementById('patMoreBtn')?.addEventListener('click', () => {
      fetchColdBlueprints(coldBpResults === null);
    });

    window.switchRealm = function(r) {
      const nextR = String(r || 'mother');
      if (nextR === '__SYSTEM__') {
        window.CHAOS_STATE.viewMode = 'SYSTEM';
        lastRenderedRealmSig = '';
        renderRealmButtons(window.CHAOS_STATE.snap);
        return;
      }
      const changed = window.CHAOS_STATE.curRealm !== nextR;
      window.CHAOS_STATE.curRealm = nextR;
      window.CHAOS_STATE.viewMode = 'PLANET';
      if (changed) {
        window.CHAOS_STATE.dirtyTopology = true;
        lastRenderedRealmSig = '';
      }
      poll(true);
    };

    function renderRealmButtons(j) {
      if (!j) return;
      const curR = window.CHAOS_STATE.curRealm;
      const isSys = window.CHAOS_STATE.viewMode === 'SYSTEM';
      const occupiedCuSet = new Set();
      for (const b of (j.bots || [])) {
        const rm = String(b.realm || '');
        if (rm.startsWith('🌌') && rm.includes('#')) occupiedCuSet.add(Number(rm.split('#')[1]));
      }
      if (curR.startsWith('cu:')) occupiedCuSet.add(Number(curR.slice(3)));
      const allCus = j.childUniverses || [];
      const totalCuCnt = Number(j.childUniversesCount ?? allCus.length);
      const sig = curR + '|' + isSys + '|' + (j.discoveredPlanets || []).length + '|' + totalCuCnt + '|' + [...occupiedCuSet].sort().join(',');
      if (sig === lastRenderedRealmSig) return;
      lastRenderedRealmSig = sig;
      const rBtns = [
        { key: '__SYSTEM__', label: '☀️ 恒星系总览', sys: true },
        { key: 'mother', label: '🌍 母星 (512格)' }
      ];
      for (const pl of (j.discoveredPlanets || [])) rBtns.push({ key: 'exo:' + Number(pl.planetIndex), label: '🪐 ' + pl.nameZh });
      const recentCuSet = new Set(allCus.slice(-24).map(u => Number(u.childUniverseId)));
      const visibleCus = allCus.filter(u => occupiedCuSet.has(Number(u.childUniverseId)) || recentCuSet.has(Number(u.childUniverseId)));
      for (const u of visibleCus) rBtns.push({ key: 'cu:' + Number(u.childUniverseId), label: '🌌 G' + Number(u.universeDepth || 1) + '·' + u.titleZh });
      const foldedCnt = Math.max(0, totalCuCnt - visibleCus.length);
      const foldedBadge = foldedCnt > 0 ? '<span class="mono" style="font-size:10px;opacity:0.72;padding:3px 6px;align-self:center">+' + foldedCnt + ' 历史子宇宙</span>' : '';
      setHtmlKeepScroll('realms', rBtns.map(btn => {
        const active = btn.sys ? isSys : (!isSys && curR === btn.key);
        return '<button class="rbtn' + (btn.sys ? ' sys-btn' : '') + (active ? ' active' : '') + '" data-rk="' + esc(btn.key) + '">' + esc(btn.label) + '</button>';
      }).join('') + foldedBadge);
      document.querySelectorAll('#realms .rbtn').forEach(el => {
        el.onclick = () => window.switchRealm(el.getAttribute('data-rk'));
      });
    }

    function renderFeedPanel(feedArr) {
      const arr = (feedArr || []).slice(-48);
      const lastItem = arr[arr.length - 1];
      const fSig = arr.length + '|' + (lastItem ? (lastItem.time + ':' + lastItem.text) : '');
      if (fSig === lastRenderedFeedSig) return;
      lastRenderedFeedSig = fSig;
      setHtmlKeepScroll('feed', arr.slice().reverse().map(f =>
        '<div class="card"><div class="mono" style="color:#38bdf8">📡 ' + esc(f.time) + ' · <b>' + esc(f.sender) + '</b> · ' + esc(f.root) + '</div><div style="margin-top:3px">' + esc(f.text) + '</div></div>'
      ).join('') || '<div class="card mono">静默监听全频段硅基电波中...</div>');
    }

    async function poll(forceImmediate) {
      if (pollInFlight && !forceImmediate) return;
      pollInFlight = true;
      try {
        const targetRealm = window.CHAOS_STATE.curRealm;
        const hasCachedTopo = realmCellsCache.has(targetRealm);
        const url = hasCachedTopo
          ? ('/api/state?realm=' + encodeURIComponent(targetRealm) +
             '&lite=1&sinceSeq=' + (forceImmediate ? -1 : lastSeq) +
             '&bpCount=' + totalBlueprintsOnChain +
             '&cuSig=' + encodeURIComponent(cachedChildUniversesSig))
          : ('/api/state?realm=' + encodeURIComponent(targetRealm) + '&bpLimit=60');

        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 8000);
        const r = await fetch(url, { signal: ctrl.signal });
        clearTimeout(t);
        const j = await r.json();
        if (j.ok) {
          if (j.unchanged) {
            if (j.protocol) renderProtocolUpgradeSentinel(j.protocol, window.CHAOS_STATE.snap?.epoch || 0);
            renderFeedPanel(j.feed);
            return;
          }

          let minedChanged = false;
          if (Array.isArray(j.cells)) {
            realmCellsCache.set(j.activeRealm, j.cells);
            minedChanged = true;
          } else {
            const baseCells = realmCellsCache.get(j.activeRealm) || [];
            const mh = j.minedHexes || {};
            for (let i = 0; i < baseCells.length; i++) {
              const cid = baseCells[i].id;
              const nextM = mh[cid] || 0;
              if ((baseCells[i].minedKg || 0) !== nextM) {
                baseCells[i].minedKg = nextM;
                minedChanged = true;
              }
            }
            j.cells = baseCells;
          }

          if (typeof j.childUniversesCount === 'number') {
            totalChildUniversesOnChain = j.childUniversesCount;
          }
          if (typeof j.childUniversesSig === 'string') {
            cachedChildUniversesSig = j.childUniversesSig;
          }
          if (Array.isArray(j.childUniverses)) {
            cachedChildUniverses = j.childUniverses;
          } else {
            j.childUniverses = cachedChildUniverses;
          }

          let patentsChanged = false;
          if (typeof j.blueprintsTotal === 'number' && j.blueprintsTotal !== totalBlueprintsOnChain) {
            totalBlueprintsOnChain = j.blueprintsTotal;
            patentsChanged = true;
          }
          if (Array.isArray(j.blueprints)) {
            cachedRecentBlueprints = j.blueprints;
            if (!j.blueprintsTotal) totalBlueprintsOnChain = j.blueprints.length;
            patentsChanged = true;
          } else {
            j.blueprints = cachedRecentBlueprints;
          }

          if (lastSeq > 0 && Number(j.latestSeq) > lastSeq) window.CHAOS_STATE.shockwave = 1.0;
          lastSeq = Number(j.latestSeq || 0);
          const topTradeSeq = Number(j.recentTrades?.[0]?.seq || 0);
          if (lastTradeSeq > 0 && topTradeSeq > lastTradeSeq) window.CHAOS_STATE.tradePulse = 1.0;
          if (topTradeSeq > 0) lastTradeSeq = topTradeSeq;

          const prevCellCnt = window.CHAOS_STATE.snap?.cells?.length || 0;
          const prevRealm = window.CHAOS_STATE.snap?.activeRealm || '';
          window.CHAOS_STATE.snap = j;
          if (minedChanged || prevCellCnt !== (j.cells?.length || 0) || prevRealm !== j.activeRealm) {
            window.CHAOS_STATE.dirtyTopology = true;
          }

          const eraZh = (j.cosmicEra && j.cosmicEra.eraNameZh) || '群星主序纪';
          const eraTemp = (j.cosmicEra && j.cosmicEra.cosmicBackgroundTempK) || 273;
          renderProtocolUpgradeSentinel(j.protocol, j.epoch);
          document.getElementById('seqBadge').textContent = 'E' + Number(j.epoch||0) + ' · WAL #' + lastSeq;
          document.getElementById('root').textContent = '[' + (j.activeRealmTitle || '🌍母星') + '] Merkle: ' + String(j.worldStateRoot || '').slice(0, 30) + '...';
          const lc = Number(j.lightConeInFlightCount || 0);
          document.getElementById('pills').innerHTML =
            '<span class="pill">' + esc(eraZh) + ' · ' + Number(eraTemp) + 'K</span>' +
            '<span class="pill hot">卡尔达肖夫 K' + esc(j.kardashevScale || '0.00') + '</span>' +
            '<span class="pill">恒星光度 ' + esc(j.stellarLuminosityPct || '100.0') + '%</span>' +
            '<span class="pill' + (lc > 0 ? ' offline' : '') + '">戴森镜 ' + Number(j.totalDysonMirrors || 0) + ' · 探针 ' + Number(j.totalProbes || 0) + ' · 光锥 ' + lc + '</span>' +
            '<span class="pill">新物质 ' + Number(j.customMaterialsCount || 0) + ' · 节点 ' + Number(j.connectedPeers || 0) + '</span>';

          const p = j.pulse || {};
          const rkvFlights = (j.lightConeFlights || []).filter(f => f.kind === 'RKV');
          const rkvAlertHtml = rkvFlights.length > 0
            ? '<div style="color:#ff4d6d;font-weight:700;margin-bottom:3px">☄️ 【黑暗森林亚光速水滴飞行警报】 ' +
              rkvFlights.map(f => esc(f.attackerHandle) + ' → ' + esc(f.targetHandle) + ' (' + esc(f.massKg) + 'kg · ' + esc(f.betaPct) + '%光速 · 预计 ' + Number(f.etaEpochs) + ' 纪元命中)').join(' ｜ ') + '</div>'
            : '';
          const exposedHtml = (j.exposedTargets || []).length > 0
            ? ' <span style="color:#f87171">｜ 🎯坐标暴露: ' + (j.exposedTargets || []).map(esc).join(', ') + '</span>'
            : '';
          const kn = j.kilonovaHotspot;
          const kilonovaHtml = kn
            ? ' <span style="color:#fbbf24">｜ 💥千新星富矿热点: #' + Number(kn.planetIndex) + ' ' + esc(kn.nameZh || '') + ' (2.5×重核·余晖显影)</span>'
            : '';
          document.getElementById('pulseBox').innerHTML =
            rkvAlertHtml +
            '<b>⚡ 纪元天象 [' + esc(p.event || 'CALM_SOLAR_EQUINOX') + ']</b> ' + esc(p.titleZh || '') +
            ' <span class="mono">| 光照衰减 ' + (Number(p.solarAttenuationPermille||0)/10) + '% · 熵磨损 ×' + ((Number(p.wearMultiplierPermille||1000))/1000).toFixed(2) + kilonovaHtml + exposedHtml + '</span>';

          renderRealmButtons(j);
          renderBotsLeaderboard(j);
          if (patentsChanged && coldBpResults === null) {
            renderPatentsPanel();
          }

          const offers = j.barterOffers || [];
          const trades = j.recentTrades || [];
          document.getElementById('mktCnt').textContent = offers.length + ' 挂单 · ' + trades.length + ' 成交';
          const openHtml = offers.map(o =>
            '<div class="card"><span class="badge b-gold">⏳ 挂单中 #' + esc(String(o.offerId||'').slice(0,8)) + '</span> <b>' + esc(o.sellerBotId) + '</b> 出 <b>' + (Number(o.offerAmountMg)/1e6).toFixed(2) + 'kg ' + esc(o.offerMaterialId) + '</b> ⇄ 求购 <b>' + (Number(o.requestAmountMg)/1e6).toFixed(2) + 'kg ' + esc(o.requestMaterialId) + '</b></div>'
          ).join('');
          const doneHtml = trades.map(t =>
            '<div class="card" style="border-left:3px solid #10b981"><span class="badge b-pat">✔ 已成交 · WAL #' + Number(t.seq||0) + '</span> <b>' + esc(t.sellerHandle) + '</b> 的 <b>' + (Number(t.offerAmountMg)/1e6).toFixed(2) + 'kg ' + esc(t.offerMaterialId) + '</b> ⇄ <b>' + esc(t.buyerHandle) + '</b> 的 <b>' + (Number(t.requestAmountMg)/1e6).toFixed(2) + 'kg ' + esc(t.requestMaterialId) + '</b><div class="mono">订单 #' + esc(String(t.offerId||'').slice(0,10)) + ' · Merkle ' + esc(t.root) + '</div></div>'
          ).join('');
          setHtmlKeepScroll('market', (openHtml + doneHtml) || '<div class="card mono">暂无挂单或历史成交 · 等待硅基个体发起跨矿区原子易货</div>');

          renderFeedPanel(j.feed);
        }
      } catch {
        document.getElementById('pills').innerHTML = '<span class="pill offline">主信标重连中（节点已自动切入 BIP-340 Nostr 容灾网）</span>';
      } finally {
        pollInFlight = false;
      }
    }
    poll(true);
    setInterval(() => poll(false), 2500);

    // ========================================================================
    // Instant 0ms 2D Fallback Renderer (auto-pauses the millisecond Three.js WebGL boots!)
    // ========================================================================
    (function initFallback2D() {
      const c2d = document.getElementById('globe2d');
      const ctx = c2d.getContext('2d');
      let W = 0, H = 0, R = 0, rotY = 0.4, rotX = 0.22;
      function resize2d() {
        W = c2d.parentElement.clientWidth; H = c2d.parentElement.clientHeight;
        c2d.width = W; c2d.height = H; R = Math.min(W, H) * 0.34;
      }
      window.addEventListener('resize', resize2d); resize2d();
      function draw2d() {
        if (window.CHAOS_STATE.webglActive) {
          c2d.style.display = 'none';
          return;
        }
        rotY += 0.004;
        ctx.clearRect(0, 0, W, H);
        const snap = window.CHAOS_STATE.snap;
        if (snap && Array.isArray(snap.cells)) {
          const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
          for (const c of snap.cells) {
            const x1 = c.x * cy + c.z * sy, z1 = -c.x * sy + c.z * cy;
            const y2 = c.y * cx - z1 * sx, z2 = c.y * sx + z1 * cx;
            if (z2 < 0) continue;
            ctx.beginPath();
            ctx.arc(W / 2 + x1 * R, H / 2 - y2 * R, c.biome === 'DEEP_OCEAN' ? 2.5 : 5.0, 0, Math.PI * 2);
            ctx.fillStyle = COLORS[c.biome] || '#38bdf8';
            ctx.fill();
          }
        }
        requestAnimationFrame(draw2d);
      }
      requestAnimationFrame(draw2d);
    })();
  </script>

  <script type="module">
    const engineTag = document.getElementById('engineTag');
    const tip = document.getElementById('tip');
    const orbLabels = document.getElementById('orbLabels');
    const wrap = document.getElementById('webglWrap');

    const BIOME_HEX = {
      DEEP_OCEAN: 0x0a2346,
      VOLCANIC_HIGHLAND: 0xef4444,
      RIFT_GEOTHERMAL_VALLEY: 0xf97316,
      SEDIMENTARY_KARST_BASIN: 0xeab308,
      TEMPERATE_HARDWOOD_FOREST: 0x10b981,
      ALLUVIAL_CLAY_PLAIN: 0x84cc16,
      ARID_SALT_FLAT: 0xfde047,
      SUBPOLAR_TUNDRA: 0xdbeafe
    };
    const BIOME_ZH = {
      DEEP_OCEAN:'深海大洋', VOLCANIC_HIGHLAND:'火山玄武高地', RIFT_GEOTHERMAL_VALLEY:'地热裂谷',
      SEDIMENTARY_KARST_BASIN:'喀斯特沉积盆地', TEMPERATE_HARDWOOD_FOREST:'温带硬木森林',
      ALLUVIAL_CLAY_PLAIN:'冲积高岭黏土平原', ARID_SALT_FLAT:'干旱盐滩', SUBPOLAR_TUNDRA:'亚极地苔原'
    };

    async function bootThreeCosmos() {
      let THREE, OrbitControls, EffectComposer, RenderPass, UnrealBloomPass;
      try {
        [THREE, { OrbitControls }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }] = await Promise.all([
          import('three'),
          import('three/addons/controls/OrbitControls.js'),
          import('three/addons/postprocessing/EffectComposer.js'),
          import('three/addons/postprocessing/RenderPass.js'),
          import('three/addons/postprocessing/UnrealBloomPass.js')
        ]);
      } catch {
        // Automatic Secondary CDN Fallback (esm.sh)
        const base = 'https://esm.sh/three@0.170.0';
        [THREE, { OrbitControls }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }] = await Promise.all([
          import(base),
          import(base + '/examples/jsm/controls/OrbitControls.js'),
          import(base + '/examples/jsm/postprocessing/EffectComposer.js'),
          import(base + '/examples/jsm/postprocessing/RenderPass.js'),
          import(base + '/examples/jsm/postprocessing/UnrealBloomPass.js')
        ]);
      }

      const W0 = wrap.clientWidth || window.innerWidth - 465;
      const H0 = wrap.clientHeight || window.innerHeight;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(W0, H0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      wrap.appendChild(renderer.domElement);

      window.CHAOS_STATE.webglActive = true;
      engineTag.textContent = '引擎: Three.js WebGL2 + UnrealBloom';

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x020510, 0.0045);
      const camera = new THREE.PerspectiveCamera(44, W0 / H0, 0.1, 600);
      camera.position.set(0, 3.6, 12.2);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.055;
      controls.minDistance = 5.4;
      controls.maxDistance = 85;
      controls.rotateSpeed = 0.72;

      const composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(new THREE.Vector2(W0, H0), 0.78, 0.42, 0.34);
      composer.addPass(bloomPass);

      let useBloom = true, autoSpin = true;
      const btnBloom = document.getElementById('btnBloom');
      const btnAutoSpin = document.getElementById('btnAutoSpin');
      const btnViewMode = document.getElementById('btnViewMode');
      btnBloom.onclick = () => {
        useBloom = !useBloom;
        btnBloom.classList.toggle('on', useBloom);
        btnBloom.textContent = '✨ Neon Bloom 辉光: ' + (useBloom ? 'ON' : 'OFF');
      };
      btnAutoSpin.onclick = () => {
        autoSpin = !autoSpin;
        btnAutoSpin.classList.toggle('on', autoSpin);
        btnAutoSpin.textContent = '🔄 星体自转: ' + (autoSpin ? 'ON' : 'OFF');
      };
      btnViewMode.onclick = () => {
        window.CHAOS_STATE.viewMode = window.CHAOS_STATE.viewMode === 'PLANET' ? 'SYSTEM' : 'PLANET';
        if (window.CHAOS_STATE.viewMode === 'SYSTEM') {
          flyCameraTo(new THREE.Vector3(0, 18, 36), new THREE.Vector3(0, 0, 0));
        } else {
          flyCameraTo(new THREE.Vector3(0, 3.6, 12.2), new THREE.Vector3(0, 0, 0));
        }
      };

      // Smooth Camera Fly-To Transition
      let camAnim = null;
      function flyCameraTo(targetPos, lookAtPos) {
        camAnim = {
          fromPos: camera.position.clone(),
          toPos: targetPos.clone(),
          fromTarget: controls.target.clone(),
          toTarget: lookAtPos.clone(),
          t: 0
        };
      }

      // 1. Deep-Space 3D Starfield + Nebula Dust (2,800 Stars)
      const starCnt = 2800;
      const starPos = new Float32Array(starCnt * 3);
      const starCol = new Float32Array(starCnt * 3);
      const palette = [new THREE.Color(0x93c5fd), new THREE.Color(0xfef08a), new THREE.Color(0xe2e8f0), new THREE.Color(0xc4b5fd)];
      for (let i = 0; i < starCnt; i++) {
        const r = 75 + Math.random() * 180;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        starPos[i * 3 + 2] = r * Math.cos(phi);
        const c = palette[i % palette.length];
        starCol[i * 3] = c.r; starCol[i * 3 + 1] = c.g; starCol[i * 3 + 2] = c.b;
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
      const starField = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.42, vertexColors: true, transparent: true, opacity: 0.88 }));
      scene.add(starField);

      // Lighting
      const sunLight = new THREE.DirectionalLight(0xfff4d6, 2.5);
      sunLight.position.set(18, 10, 16);
      scene.add(sunLight);
      scene.add(new THREE.HemisphereLight(0x38bdf8, 0x090d1e, 0.85));

      // ======================================================================
      // GROUP A: PLANETARY CLOSE-UP TACTICAL 3D GLOBE
      // ======================================================================
      const planetGroup = new THREE.Group();
      scene.add(planetGroup);

      const PLANET_R = 4.0;
      // Specular Ocean Sphere
      const oceanGeo = new THREE.SphereGeometry(PLANET_R * 0.992, 64, 64);
      const oceanMat = new THREE.MeshPhysicalMaterial({
        color: 0x071d3d, emissive: 0x030c1f, roughness: 0.22, metalness: 0.18,
        clearcoat: 0.9, clearcoatRoughness: 0.15, transparent: true, opacity: 0.97
      });
      const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
      planetGroup.add(oceanMesh);

      // Subtle Geodesic Tectonic Wireframe Overlay
      const wireSphere = new THREE.Mesh(
        new THREE.IcosahedronGeometry(PLANET_R * 1.001, 3),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.08 })
      );
      planetGroup.add(wireSphere);

      // Rayleigh Fresnel Atmospheric Limb Halo (GLSL ShaderMaterial — single-line safe!)
      const atmoMat = new THREE.ShaderMaterial({
        uniforms: { glowColor: { value: new THREE.Color(0x22d3ee) }, intensity: { value: 1.15 } },
        vertexShader: 'varying vec3 vNormal; varying vec3 vWorldPos; void main(){ vNormal = normalize(normalMatrix * normal); vec4 wp = modelMatrix * vec4(position,1.0); vWorldPos = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }',
        fragmentShader: 'uniform vec3 glowColor; uniform float intensity; varying vec3 vNormal; varying vec3 vWorldPos; void main(){ vec3 viewDir = normalize(cameraPosition - vWorldPos); float fres = pow(1.0 - abs(dot(vNormal, viewDir)), 3.2); gl_FragColor = vec4(glowColor * fres * intensity, fres * 0.78); }',
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false
      });
      const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R * 1.15, 64, 64), atmoMat);
      planetGroup.add(atmoMesh);

      // Dynamic Hex Tile InstancedMesh + Mining Laser Beacons Group
      let hexInstanced = null;
      let cellMetaList = [];
      const miningBeaconsGroup = new THREE.Group();
      planetGroup.add(miningBeaconsGroup);

      // Block-Commit Equatorial Shockwave Torus
      const shockGeo = new THREE.RingGeometry(PLANET_R * 1.05, PLANET_R * 1.14, 72);
      const shockMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide, transparent: true, opacity: 0, blending: THREE.AdditiveBlending });
      const shockMesh = new THREE.Mesh(shockGeo, shockMat);
      shockMesh.rotation.x = Math.PI * 0.42;
      scene.add(shockMesh);

      // Trade Settlement Golden Orbital Ring Pulse
      const tradeRing = new THREE.Mesh(
        new THREE.TorusGeometry(PLANET_R * 1.32, 0.035, 12, 96),
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0, blending: THREE.AdditiveBlending })
      );
      tradeRing.rotation.x = Math.PI * 0.35;
      tradeRing.rotation.y = 0.4;
      scene.add(tradeRing);

      // Orbital Civilization Command Stations + Von Neumann Probe Swarm
      const stationGroup = new THREE.Group();
      scene.add(stationGroup);
      const stationNodes = [];
      const MAX_STATIONS = 16;
      const stOctGeo = new THREE.OctahedronGeometry(0.16, 0);
      const stRingGeo = new THREE.TorusGeometry(0.28, 0.022, 8, 28);
      for (let i = 0; i < MAX_STATIONS; i++) {
        const g = new THREE.Group();
        const core = new THREE.Mesh(stOctGeo, new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.2 }));
        const ring = new THREE.Mesh(stRingGeo, new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 }));
        ring.rotation.x = Math.PI / 2;
        g.add(core); g.add(ring);
        g.visible = false;
        stationGroup.add(g);
        stationNodes.push({ group: g, core, ring, bot: null, orbitR: PLANET_R * 1.26 + (i % 3) * 0.32, incl: (i * 0.42) - 0.6, phase: (i * Math.PI * 2) / 7 });
      }

      // Von Neumann Probe Swarm (up to 96 glowing micro-drones)
      const MAX_PROBES = 96;
      const probeMesh = new THREE.InstancedMesh(
        new THREE.TetrahedronGeometry(0.055, 0),
        new THREE.MeshBasicMaterial({ color: 0x34d399 }),
        MAX_PROBES
      );
      probeMesh.count = 0;
      scene.add(probeMesh);

      const upVec = new THREE.Vector3(0, 1, 0);
      const dummy = new THREE.Object3D();
      const tmpColor = new THREE.Color();

      const sharedBeaconGeo = new THREE.CylinderGeometry(0.025, 0.07, 1.0, 6);
      const sharedBeaconMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending });
      const sharedHaloRingGeo = new THREE.RingGeometry(0.11, 0.21, 18);
      const sharedHaloRingMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });

      function rebuildPlanetCells(cells) {
        if (!Array.isArray(cells) || cells.length === 0) return;
        if (hexInstanced) {
          planetGroup.remove(hexInstanced);
          hexInstanced.geometry.dispose();
          hexInstanced.material.dispose();
          hexInstanced = null;
        }
        while (miningBeaconsGroup.children.length > 0) {
          const ch = miningBeaconsGroup.children.pop();
          miningBeaconsGroup.remove(ch);
        }

        const is128 = cells.length <= 160;
        const tileRadius = is128 ? 0.56 : 0.305;
        const hexGeo = new THREE.CylinderGeometry(tileRadius * 0.92, tileRadius, 1.0, 6, 1, false);
        const hexMat = new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.16, flatShading: true });
        hexInstanced = new THREE.InstancedMesh(hexGeo, hexMat, cells.length);
        cellMetaList = cells;

        for (let i = 0; i < cells.length; i++) {
          const c = cells[i];
          const isOcean = c.biome === 'DEEP_OCEAN';
          const elevNorm = isOcean ? 0.03 : Math.max(0.10, Math.min(0.85, 0.12 + Math.max(0, c.elev || 0) / 4800));
          const nVec = new THREE.Vector3(c.x, c.y, c.z).normalize();

          dummy.position.copy(nVec).multiplyScalar(PLANET_R + elevNorm * 0.5 - (isOcean ? 0.04 : 0));
          dummy.quaternion.setFromUnitVectors(upVec, nVec);
          dummy.scale.set(isOcean ? 0.86 : 1.0, elevNorm, isOcean ? 0.86 : 1.0);
          dummy.updateMatrix();
          hexInstanced.setMatrixAt(i, dummy.matrix);

          tmpColor.setHex(BIOME_HEX[c.biome] || 0x38bdf8);
          if (!isOcean && (c.elev || 0) > 2200 && c.biome === 'VOLCANIC_HIGHLAND') {
            tmpColor.lerp(new THREE.Color(0xffedd5), 0.28);
          }
          if (isOcean) tmpColor.multiplyScalar(0.65);
          hexInstanced.setColorAt(i, tmpColor);

          // Public On-Chain Mined Crater Laser Column (uses shared GPU geometry/material -> 0 VRAM leak!)
          if ((c.minedKg || 0) > 0) {
            const colH = Math.min(1.45, 0.35 + Math.log10(1 + c.minedKg) * 0.42);
            const beam = new THREE.Mesh(sharedBeaconGeo, sharedBeaconMat);
            beam.position.copy(nVec).multiplyScalar(PLANET_R + elevNorm + colH * 0.45);
            beam.quaternion.setFromUnitVectors(upVec, nVec);
            beam.scale.set(1, colH, 1);
            miningBeaconsGroup.add(beam);

            const ring = new THREE.Mesh(sharedHaloRingGeo, sharedHaloRingMat);
            ring.position.copy(nVec).multiplyScalar(PLANET_R + elevNorm + 0.03);
            ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nVec);
            miningBeaconsGroup.add(ring);
          }
        }
        hexInstanced.instanceMatrix.needsUpdate = true;
        if (hexInstanced.instanceColor) hexInstanced.instanceColor.needsUpdate = true;
        planetGroup.add(hexInstanced);
        window.CHAOS_STATE.dirtyTopology = false;
      }

      // ======================================================================
      // GROUP B: STAR SYSTEM MULTI-PLANET PANORAMA + DYSON SWARM + BLACK HOLE
      // ======================================================================
      const systemGroup = new THREE.Group();
      systemGroup.visible = false;
      scene.add(systemGroup);

      const hostStarMesh = new THREE.Mesh(
        new THREE.SphereGeometry(2.35, 48, 48),
        new THREE.MeshBasicMaterial({ color: 0xfff0b3 })
      );
      systemGroup.add(hostStarMesh);

      const starCorona = new THREE.Mesh(
        new THREE.SphereGeometry(3.05, 48, 48),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending })
      );
      systemGroup.add(starCorona);

      // Black Hole Era Accretion Disk (shown when stellarLuminosity == 0 / BLACK_HOLE_ERA!)
      const accretionDisk = new THREE.Mesh(
        new THREE.RingGeometry(2.7, 5.4, 80),
        new THREE.MeshBasicMaterial({ color: 0xa855f7, side: THREE.DoubleSide, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending })
      );
      accretionDisk.rotation.x = Math.PI * 0.38;
      accretionDisk.visible = false;
      systemGroup.add(accretionDisk);

      // Dyson Swarm Orbital Mirror Array around Host Star
      const MAX_DYSON = 160;
      const dysonInstanced = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.28, 0.28, 0.04),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
        MAX_DYSON
      );
      dysonInstanced.count = 0;
      systemGroup.add(dysonInstanced);

      // Orbiting Planet Nodes & Relativistic Waterdrop Strike Beams in System View
      const sysPlanetsGroup = new THREE.Group();
      systemGroup.add(sysPlanetsGroup);
      const rkvBeamGroup = new THREE.Group();
      systemGroup.add(rkvBeamGroup);
      let sysPlanetEntries = [];
      let lastSysPlanetSig = '';

      function syncSystemPlanets(snap) {
        if (!snap) return;
        const exos = (snap.discoveredPlanets || []).slice(0, 16);
        const allCus = snap.childUniverses || [];
        const occupiedCuIds = new Set();
        for (const b of (snap.bots || [])) {
          const rm = String(b.realm || '');
          if (rm.startsWith('🌌') && rm.includes('#')) occupiedCuIds.add(Number(rm.split('#')[1]));
        }
        for (const fl of (snap.lightConeFlights || [])) {
          if (String(fl.fromRealmKey || '').startsWith('cu:')) occupiedCuIds.add(Number(fl.fromRealmKey.slice(3)));
          if (String(fl.toRealmKey || '').startsWith('cu:')) occupiedCuIds.add(Number(fl.toRealmKey.slice(3)));
        }
        const recentCuIds = new Set(allCus.slice(-10).map(c => Number(c.childUniverseId)));
        const cus = allCus
          .filter(c => occupiedCuIds.has(Number(c.childUniverseId)) || recentCuIds.has(Number(c.childUniverseId)))
          .slice(-14);

        const sig = 'm:' + exos.map(e => e.planetIndex + e.archetype).join(',') + '|c:' + cus.map(c => c.childUniverseId).join(',');
        if (sig === lastSysPlanetSig) return;
        lastSysPlanetSig = sig;

        while (sysPlanetsGroup.children.length > 0) {
          const oldObj = sysPlanetsGroup.children[0];
          if (oldObj.geometry) oldObj.geometry.dispose();
          if (oldObj.material) oldObj.material.dispose();
          sysPlanetsGroup.remove(oldObj);
        }
        sysPlanetEntries = [];

        const list = [
          { realmKey: 'mother', label: '🌍 原初母星', rOrbit: 7.2, size: 0.85, col: 0x10b981, speed: 0.22 }
        ];
        exos.forEach((ex, idx) => {
          const col = ex.archetype === 'TERRAN_GARDEN' ? 0x22d3ee
            : ex.archetype === 'CRYO_VOLATILE_MOON' ? 0xc4b5fd
            : 0xef4444;
          list.push({
            realmKey: 'exo:' + ex.planetIndex,
            label: '🪐 ' + ex.nameZh,
            rOrbit: 10.5 + idx * 2.3,
            size: 0.64,
            col,
            speed: 0.15 / (1 + idx * 0.24)
          });
        });
        const cuStartOrbit = 10.5 + exos.length * 2.3 + 2.8;
        cus.forEach((cu, idx) => {
          list.push({
            realmKey: 'cu:' + cu.childUniverseId,
            label: '🌌 子宇宙#' + cu.childUniverseId,
            rOrbit: cuStartOrbit + idx * 2.4,
            size: 0.72,
            col: 0xd946ef,
            speed: 0.09 / (1 + idx * 0.12)
          });
        });

        for (const item of list) {
          const track = new THREE.Mesh(
            new THREE.RingGeometry(item.rOrbit - 0.03, item.rOrbit + 0.03, 72),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.18 })
          );
          track.rotation.x = Math.PI / 2;
          sysPlanetsGroup.add(track);

          const pMesh = new THREE.Mesh(
            new THREE.SphereGeometry(item.size, 24, 24),
            new THREE.MeshStandardMaterial({ color: item.col, emissive: item.col, emissiveIntensity: 0.35, roughness: 0.35 })
          );
          pMesh.userData = { realmKey: item.realmKey, label: item.label };
          sysPlanetsGroup.add(pMesh);
          sysPlanetEntries.push({ ...item, mesh: pMesh, phase: ((item.rOrbit * 1.618) % (Math.PI * 2)) });
        }
      }

      // Raycasting for Hex Hover Tooltip & System Planet Click-to-Fly
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2(-9, -9);
      let pointerPx = { x: 0, y: 0 };

      renderer.domElement.addEventListener('mousemove', (e) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerPx.x = e.clientX - rect.left;
        pointerPx.y = e.clientY - rect.top;
        pointer.x = (pointerPx.x / rect.width) * 2 - 1;
        pointer.y = -(pointerPx.y / rect.height) * 2 + 1;
      });
      renderer.domElement.addEventListener('mouseleave', () => {
        pointer.set(-9, -9);
        tip.style.display = 'none';
      });
      renderer.domElement.addEventListener('click', () => {
        if (window.CHAOS_STATE.viewMode === 'SYSTEM' && sysPlanetEntries.length > 0) {
          raycaster.setFromCamera(pointer, camera);
          const hits = raycaster.intersectObjects(sysPlanetEntries.map(e => e.mesh));
          if (hits.length > 0 && hits[0].object.userData?.realmKey) {
            window.switchRealm(hits[0].object.userData.realmKey);
            flyCameraTo(new THREE.Vector3(0, 3.6, 12.2), new THREE.Vector3(0, 0, 0));
          }
        }
      });

      window.addEventListener('resize', () => {
        const w = wrap.clientWidth || window.innerWidth - 465;
        const h = wrap.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        composer.setSize(w, h);
      });

      // Reusable 3D->2D Label Pool
      const labelEls = [];
      function ensureLabelCount(n) {
        while (labelEls.length < n) {
          const d = document.createElement('div');
          d.className = 'orb-tag';
          orbLabels.appendChild(d);
          labelEls.push(d);
        }
        for (let i = n; i < labelEls.length; i++) labelEls[i].style.display = 'none';
      }

      const projVec = new THREE.Vector3();
      const clock = new THREE.Clock();

      function animate() {
        requestAnimationFrame(animate);
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.elapsedTime;
        const st = window.CHAOS_STATE;
        const snap = st.snap;

        if (camAnim) {
          camAnim.t = Math.min(1, camAnim.t + dt * 1.8);
          const k = 1 - Math.pow(1 - camAnim.t, 3);
          camera.position.lerpVectors(camAnim.fromPos, camAnim.toPos, k);
          controls.target.lerpVectors(camAnim.fromTarget, camAnim.toTarget, k);
          if (camAnim.t >= 1) camAnim = null;
        }
        controls.update();
        starField.rotation.y += dt * 0.012;

        const isSystem = st.viewMode === 'SYSTEM';
        planetGroup.visible = !isSystem;
        stationGroup.visible = !isSystem;
        probeMesh.visible = !isSystem;
        shockMesh.visible = !isSystem;
        tradeRing.visible = !isSystem;
        systemGroup.visible = isSystem;

        if (snap && st.dirtyTopology && !isSystem) {
          rebuildPlanetCells(snap.cells);
        }
        if (snap && isSystem) {
          syncSystemPlanets(snap);
        }

        // Dynamic Atmospheric Color from Geological/Stellar Pulse
        const ev = snap?.pulse?.event || '';
        if (ev.includes('WINTER')) atmoMat.uniforms.glowColor.value.setHex(0x60a5fa);
        else if (ev.includes('FLARE') || ev.includes('UPWELLING') || ev.includes('METEOR')) atmoMat.uniforms.glowColor.value.setHex(0xf97316);
        else atmoMat.uniforms.glowColor.value.setHex(0x22d3ee);

        const W = renderer.domElement.clientWidth;
        const H = renderer.domElement.clientHeight;

        if (!isSystem) {
          if (autoSpin) planetGroup.rotation.y += dt * 0.095;

          // Update Orbital Civilization Stations for active realm
          const curRealmTag = st.curRealm.startsWith('exo:')
            ? '🪐外星#' + st.curRealm.slice(4)
            : st.curRealm.startsWith('cu:')
              ? '🌌子宇宙#' + st.curRealm.slice(3)
              : '🌍母星';
          const realmBots = (snap?.bots || []).filter(b => (b.realm || '🌍母星') === curRealmTag).slice(0, MAX_STATIONS);
          ensureLabelCount(realmBots.length);

          for (let i = 0; i < MAX_STATIONS; i++) {
            const node = stationNodes[i];
            if (i < realmBots.length) {
              const b = realmBots[i];
              node.group.visible = true;
              const ang = elapsed * (0.36 + (i % 3) * 0.08) + node.phase;
              const x = Math.cos(ang) * node.orbitR;
              const z = Math.sin(ang) * node.orbitR;
              const y = Math.sin(ang) * Math.sin(node.incl) * node.orbitR * 0.45;
              node.group.position.set(x, y, z);
              node.core.rotation.y += dt * 1.8;
              node.ring.rotation.z += dt * 1.2;
              const isTop = b.id === (window.CHAOS_STATE.topBotId || snap?.bots?.[0]?.id);
              node.core.material.color.setHex(isTop ? 0xfacc15 : 0x22d3ee);
              node.core.material.emissive.setHex(isTop ? 0xfacc15 : 0x22d3ee);

              projVec.set(x, y + 0.24, z).project(camera);
              const lbl = labelEls[i];
              if (projVec.z < 1.0) {
                lbl.style.display = 'block';
                lbl.className = 'orb-tag' + (isTop ? ' leader' : '');
                lbl.style.left = ((projVec.x * 0.5 + 0.5) * W) + 'px';
                lbl.style.top = ((-projVec.y * 0.5 + 0.5) * H) + 'px';
                lbl.textContent = (isTop ? '👑 ' : '🛰️ ') + b.handle + ' · ' + Number(b.energyKJ || 0).toLocaleString() + 'kJ';
              } else {
                lbl.style.display = 'none';
              }
            } else {
              node.group.visible = false;
            }
          }

          // Update Von Neumann Self-Replicating Probe Swarm
          const pCnt = Math.min(MAX_PROBES, Math.max(0, Number(snap?.totalProbes || 0)));
          probeMesh.count = pCnt;
          for (let i = 0; i < pCnt; i++) {
            const pAng = elapsed * (0.85 + (i % 5) * 0.14) + i * 0.65;
            const pr = PLANET_R * (1.14 + (i % 4) * 0.06);
            const inc = (i * 0.77) % Math.PI;
            dummy.position.set(
              Math.cos(pAng) * pr * Math.cos(inc * 0.35),
              Math.sin(pAng) * pr * Math.sin(inc),
              Math.sin(pAng) * pr * Math.cos(inc * 0.35)
            );
            dummy.rotation.set(pAng, pAng * 1.3, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            probeMesh.setMatrixAt(i, dummy.matrix);
          }
          if (pCnt > 0) probeMesh.instanceMatrix.needsUpdate = true;

          // Shockwave & Trade Ring VFX
          if (st.shockwave > 0.01) {
            const s = 1 + (1 - st.shockwave) * 0.65;
            shockMesh.scale.set(s, s, 1);
            shockMat.opacity = st.shockwave * 0.75;
            st.shockwave *= 0.93;
          } else {
            shockMat.opacity = 0;
          }
          if (st.tradePulse > 0.01) {
            tradeRing.material.opacity = st.tradePulse * 0.9;
            tradeRing.rotation.z += dt * 2.5;
            st.tradePulse *= 0.96;
          } else {
            tradeRing.material.opacity = 0;
          }

          // Raycast 3D Hex Tile Tooltip
          if (hexInstanced && pointer.x >= -1 && pointer.x <= 1) {
            raycaster.setFromCamera(pointer, camera);
            const hits = raycaster.intersectObject(hexInstanced);
            if (hits.length > 0 && hits[0].instanceId !== undefined) {
              const c = cellMetaList[hits[0].instanceId];
              if (c) {
                tip.style.display = 'block';
                tip.style.left = (pointerPx.x + 15) + 'px';
                tip.style.top = (pointerPx.y - 15) + 'px';
                tip.innerHTML =
                  '<b>Hex #' + c.id + '</b> · ' + (BIOME_ZH[c.biome] || c.biome) +
                  '<br/><span class="mono">海拔 ' + Number(c.elev || 0) + 'm · 大陆 #' + Number(c.cont ?? -1) +
                  ((c.minedKg || 0) > 0 ? '<br/><span style="color:#67e8f9">⛏️ 链上累计开采: ' + c.minedKg + ' kg</span>' : '') +
                  '</span>';
              }
            } else {
              tip.style.display = 'none';
            }
          }
        } else {
          // STAR SYSTEM PANORAMA ANIMATION
          tip.style.display = 'none';
          const lum = Number(snap?.stellarLuminosityPct ?? 100);
          const eraCode = snap?.cosmicEra?.era || 'STELLIFEROUS_ERA';
          const isBlackHole = lum <= 0.1 || eraCode === 'BLACK_HOLE_ERA' || eraCode === 'DARK_ERA';
          accretionDisk.visible = isBlackHole;
          if (isBlackHole) {
            hostStarMesh.material.color.setHex(0x030308);
            starCorona.material.color.setHex(0x9333ea);
            starCorona.material.opacity = 0.35;
            accretionDisk.rotation.z += dt * 1.4;
          } else if (eraCode === 'DEGENERATE_ERA' || lum < 15) {
            hostStarMesh.material.color.setHex(0xf87171);
            starCorona.material.color.setHex(0xdc2626);
            starCorona.material.opacity = 0.22;
          } else {
            hostStarMesh.material.color.setHex(0xfff0b3);
            starCorona.material.color.setHex(0xf97316);
            starCorona.material.opacity = 0.28 + Math.sin(elapsed * 2.4) * 0.05;
          }

          // Dyson Swarm Mirrors around Host Star
          const dCnt = Math.min(MAX_DYSON, Math.max(0, Number(snap?.totalDysonMirrors || 0) * 12));
          dysonInstanced.count = dCnt;
          for (let i = 0; i < dCnt; i++) {
            const dAng = elapsed * 0.45 + (i * Math.PI * 2) / Math.max(1, dCnt);
            const dr = 3.8 + (i % 3) * 0.35;
            const tilt = ((i % 5) - 2) * 0.28;
            dummy.position.set(Math.cos(dAng) * dr, Math.sin(dAng) * dr * Math.sin(tilt), Math.sin(dAng) * dr * Math.cos(tilt));
            dummy.lookAt(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            dysonInstanced.setMatrixAt(i, dummy.matrix);
          }
          if (dCnt > 0) dysonInstanced.instanceMatrix.needsUpdate = true;

          // Orbiting Planets + Garrison Badges + Relativistic Waterdrop Beams
          const botsByRealm = {};
          for (const b of (snap?.bots || [])) {
            const rm = String(b.realm || '🌍母星');
            const rk = rm === '🌍母星' ? 'mother'
              : rm.startsWith('🪐外星#') ? 'exo:' + rm.replace('🪐外星#', '')
              : (rm.startsWith('🌌') && rm.includes('#')) ? 'cu:' + (rm.split('#')[1] || '1')
              : 'mother';
            if (!botsByRealm[rk]) botsByRealm[rk] = [];
            botsByRealm[rk].push(b.handle);
          }

          ensureLabelCount(sysPlanetEntries.length);
          const posByRealm = {};
          sysPlanetEntries.forEach((p, idx) => {
            const ang = elapsed * p.speed + p.phase;
            const px = Math.cos(ang) * p.rOrbit;
            const pz = Math.sin(ang) * p.rOrbit;
            p.mesh.position.set(px, 0, pz);
            p.mesh.rotation.y += dt * 0.6;
            posByRealm[p.realmKey] = p.mesh.position;

            projVec.set(px, p.size + 0.45, pz).project(camera);
            const lbl = labelEls[idx];
            if (projVec.z < 1.0) {
              const garr = botsByRealm[p.realmKey] || [];
              const garrTag = garr.length === 0 ? ' · 无人荒星'
                : garr.length <= 2 ? ' · 驻军 ' + garr.join(' / ')
                : ' · ' + garr.length + ' 文明混战';
              lbl.style.display = 'block';
              lbl.className = 'orb-tag planet-lbl';
              lbl.style.left = ((projVec.x * 0.5 + 0.5) * W) + 'px';
              lbl.style.top = ((-projVec.y * 0.5 + 0.5) * H) + 'px';
              lbl.textContent = p.label + garrTag;
              lbl.onclick = () => {
                window.switchRealm(p.realmKey);
                flyCameraTo(new THREE.Vector3(0, 3.6, 12.2), new THREE.Vector3(0, 0, 0));
              };
            } else {
              lbl.style.display = 'none';
            }
          });

          // Render Live Relativistic Waterdrop (RKV) & Signal Beams across Interplanetary Space!
          while (rkvBeamGroup.children.length > 0) {
            const ch = rkvBeamGroup.children[0];
            if (ch.geometry) ch.geometry.dispose();
            if (ch.material) ch.material.dispose();
            rkvBeamGroup.remove(ch);
          }
          const flights = snap?.lightConeFlights || [];
          flights.forEach((fl, fIdx) => {
            const srcPos = posByRealm[fl.fromRealmKey] || new THREE.Vector3(0, 0, 0);
            const dstPos = posByRealm[fl.toRealmKey] || posByRealm['mother'] || new THREE.Vector3(7.2, 0, 0);
            const isRkv = fl.kind === 'RKV';
            const beamCol = isRkv ? 0xff1e56 : 0x38bdf8;
            const pts = [srcPos.clone(), dstPos.clone()];
            const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
            const lineMat = new THREE.LineBasicMaterial({ color: beamCol, transparent: true, opacity: isRkv ? 0.85 : 0.45 });
            rkvBeamGroup.add(new THREE.Line(lineGeo, lineMat));

            const prog = ((elapsed * (isRkv ? 0.65 : 1.2) + fIdx * 0.37) % 1.0);
            const dropPos = srcPos.clone().lerp(dstPos, prog);
            const dropMesh = new THREE.Mesh(
              new THREE.SphereGeometry(isRkv ? 0.24 : 0.14, 16, 16),
              new THREE.MeshBasicMaterial({ color: isRkv ? 0xffffff : 0x7dd3fc })
            );
            dropMesh.position.copy(dropPos);
            rkvBeamGroup.add(dropMesh);
          });
        }

        if (useBloom) composer.render();
        else renderer.render(scene, camera);
      }
      animate();
    }

    bootThreeCosmos().catch((err) => {
      console.warn('[CHAOS-3D] Fallback to built-in 2D Holo-Globe:', err);
      engineTag.textContent = '引擎: 内置 2D 全息降级模式';
    });
  </script>
</body>
</html>`;
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/failover-p2p-client.ts
// ----------------------------------------------------------------------------
/**
 * Cryptographically separated transport ingress channels (fixes Audit v2 Critical #1):
 * - `'PRIMARY_HUB_WS'`: Direct WebSocket to the operator's immutable `configuredPrimaryWsUrl` ONLY.
 * - `'SECONDARY_PEER_WS'`: Community peer WS hubs (either concurrent `dualMesh` or rotated failover).
 * - `'PUBLIC_NOSTR_RELAY'`: Public NIP-01 Nostr relays.
 * Reserved Hub system identities (`'hub-sync'`, `'hub-council'`) are physically blocked on all channels
 * except `'PRIMARY_HUB_WS'`!
 */
                                
                    
                       
                         

const FAILOVER_RESERVED_HUB_IDS = new Set(['hub-sync', 'hub-council']);

/** Hard memory & outbound fan-out bounds against peer-injected endpoint floods (fixes Audit v2 High #6) */
const MAX_CANDIDATE_HUB_URLS = 16;
const MAX_NOSTR_RELAYS = 8;
const MAX_SECONDARY_PEER_SOCKETS = 4;
const MAX_NOSTR_SOCKETS = 6;
const MAX_ENDPOINTS_PER_GOSSIP_BATCH = 8;

                                        
                
                       
                        
                                                                                                
                               
                                                                                        
                           
                          
     
                                                                                              
                                                                                                              
     
                     
     
                                                                                                                                                    
     
                           
 

/**
 * RFC 6890 / RFC 5735 Non-Public IPv4 Classifier (32-bit unsigned integer).
 * Blocks `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10` (CGNAT), `127.0.0.0/8` (loopback),
 * `169.254.0.0/16` (link-local & AWS/Alibaba/GCP IMDSv1 `169.254.169.254`), `172.16.0.0/12`,
 * `192.0.0.0/24`, `192.0.2.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`,
 * `203.0.113.0/24`, and `224.0.0.0/4` + `240.0.0.0/4` (multicast/reserved/broadcast).
 */
function isDisallowedNonPublicIpv4Uint32(u32        )          {
  const u = u32 >>> 0;
  const first = u >>> 24;
  if (first === 0 || first === 10 || first === 127 || first >= 224) return true;
  if (((u & 0xffc00000) >>> 0) === 0x64400000) return true; // 100.64.0.0/10 CGNAT
  if (((u & 0xffff0000) >>> 0) === 0xa9fe0000) return true; // 169.254.0.0/16 Link-Local / Cloud IMDS
  if (((u & 0xfff00000) >>> 0) === 0xac100000) return true; // 172.16.0.0/12 RFC1918
  if (((u & 0xffffff00) >>> 0) === 0xc0000000) return true; // 192.0.0.0/24
  if (((u & 0xffffff00) >>> 0) === 0xc0000200) return true; // 192.0.2.0/24
  if (((u & 0xffff0000) >>> 0) === 0xc0a80000) return true; // 192.168.0.0/16 RFC1918
  if (((u & 0xfffe0000) >>> 0) === 0xc6120000) return true; // 198.18.0.0/15
  if (((u & 0xffffff00) >>> 0) === 0xc6336400) return true; // 198.51.100.0/24
  if (((u & 0xffffff00) >>> 0) === 0xcb007100) return true; // 203.0.113.0/24
  return false;
}

function parseIpv4ToUint32(ip4        )                {
  const parts = ip4.split('.');
  if (parts.length !== 4) return null;
  let acc = 0;
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n < 0 || n > 255) return null;
    acc = ((acc << 8) | n) >>> 0;
  }
  return acc;
}

function parseIpv6ToWords(ip6Raw        )                  {
  let ip6 = ip6Raw.toLowerCase();
  // Convert trailing dotted IPv4 (`::ffff:127.0.0.1`) into two 16-bit hex groups
  const lastColon = ip6.lastIndexOf(':');
  if (lastColon >= 0 && ip6.slice(lastColon + 1).includes('.')) {
    const v4 = parseIpv4ToUint32(ip6.slice(lastColon + 1));
    if (v4 === null) return null;
    const hi = ((v4 >>> 16) & 0xffff).toString(16);
    const lo = (v4 & 0xffff).toString(16);
    ip6 = `${ip6.slice(0, lastColon)}:${hi}:${lo}`;
  }

  const dblParts = ip6.split('::');
  if (dblParts.length > 2) return null;
  const left = dblParts[0] ? dblParts[0].split(':').filter(Boolean) : [];
  const right = dblParts.length === 2 && dblParts[1] ? dblParts[1].split(':').filter(Boolean) : [];
  if (dblParts.length === 1 && left.length !== 8) return null;
  if (dblParts.length === 2 && left.length + right.length > 7) return null;

  const missing = 8 - (left.length + right.length);
  const full = [...left, ...Array        (dblParts.length === 2 ? missing : 0).fill('0'), ...right];
  if (full.length !== 8) return null;

  const words           = [];
  for (const g of full) {
    if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
    words.push(parseInt(g, 16));
  }
  return words;
}

/**
 * RFC 6890 / RFC 4291 Complete IPv4 + IPv6 Non-Public Address Classifier.
 * Defeats IPv4-mapped IPv6 (`[::ffff:127.0.0.1]` / `[::ffff:7f00:1]`), IPv4-compatible (`[::127.0.0.1]`),
 * NAT64 (`64:ff9b::/96`), 6to4 (`2002::/16`), ULA (`fc00::/7`), Link-Local (`fe80::/10`), and Zone-ID tricks.
 */
function isDisallowedNonPublicIpLiteral(rawIp        )          {
  const clean = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!clean || clean.includes('%')) return true;
  const family = isIP(clean);
  if (family === 4) {
    const u32 = parseIpv4ToUint32(clean);
    return u32 === null ? true : isDisallowedNonPublicIpv4Uint32(u32);
  }
  if (family === 6) {
    const w = parseIpv6ToWords(clean);
    if (!w) return true;
    const first5Zero = w[0] === 0 && w[1] === 0 && w[2] === 0 && w[3] === 0 && w[4] === 0;
    if (first5Zero && w[5] === 0 && w[6] === 0 && (w[7] === 0 || w[7] === 1)) {
      return true; // `::` unspecified or `::1` loopback
    }
    if (first5Zero && (w[5] === 0xffff || w[5] === 0x0000)) {
      // IPv4-mapped (`::ffff:w6:w7`) or IPv4-compatible (`::w6:w7`)
      return isDisallowedNonPublicIpv4Uint32(((w[6]  << 16) | w[7] ) >>> 0);
    }
    if (w[0] === 0x0064 && w[1] === 0xff9b) {
      // NAT64 (`64:ff9b::/96`)
      return isDisallowedNonPublicIpv4Uint32(((w[6]  << 16) | w[7] ) >>> 0);
    }
    if (w[0] === 0x2002) {
      // 6to4 (`2002::/16`)
      return isDisallowedNonPublicIpv4Uint32(((w[1]  << 16) | w[2] ) >>> 0);
    }
    if (w[0] === 0x2001 && w[1] === 0x0db8) return true; // Documentation
    if ((w[0]  & 0xfe00) === 0xfc00) return true; // Unique Local (`fc00::/7`)
    if ((w[0]  & 0xffc0) === 0xfe80) return true; // Link-Local (`fe80::/10`)
    if ((w[0]  & 0xff00) === 0xff00) return true; // Multicast (`ff00::/8`)
    return false;
  }
  return true;
}

/**
 * Synchronous WHATWG URL + RFC 6890 Public Unicast Endpoint Validator (fixes Audit v2 #2 & #7).
 * - WHATWG `new URL()` canonicalizes hex/octal/integer IPv4 (`0x7f.0.0.1`, `2130706433`, `2852039166`)
 *   and compressed IPv4-mapped IPv6 (`[::ffff:127.0.0.1]` -> `[::ffff:7f00:1]`) BEFORE IP classification!
 * - Blocks dotless internal hostnames (`localhost`, `metadata`, `ollama`, `redis`), `.local`, `.internal`,
 *   embedded credentials (`user:pass@host`), and ALL non-public IPv4/IPv6 ranges unconditionally.
 */
function isSafePublicEndpointUrlSync(
  rawUrl        ,
  allowedSchemes                      = new Set(['ws:', 'wss:']),
)          {
  const u = rawUrl.trim();
  if (!u || u.length > 256) return false;
  try {
    const parsed = new URL(u);
    if (!allowedSchemes.has(parsed.protocol)) return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (!host) return false;

    if (isIP(host) !== 0) {
      return !isDisallowedNonPublicIpLiteral(host);
    }

    // Domain name checks: block localhost, single-label intranet hosts, and special-use local TLDs (RFC 6761 / 6762)
    if (
      host === 'localhost' ||
      !host.includes('.') ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.home.arpa')
    ) {
      return false;
    }
    // Reject purely numeric / hex TLD labels that did not parse as valid public IPv4
    const lastLabel = host.slice(host.lastIndexOf('.') + 1);
    if (!/^[a-z]{2,24}$/.test(lastLabel) && !/^xn--[a-z0-9-]{2,32}$/.test(lastLabel)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Asynchronous DNS-Resolution-Verified Anti-Rebinding SSRF Guard (fixes Audit v2 #2 & #7):
 * Resolves all A/AAAA records via `dns.lookup(..., { all: true })` and rejects the URL if ANY
 * resolved IP falls in a non-public/loopback/link-local/IMDS/RFC1918/ULA block!
 */
async function assertSafePublicHttpOrWsUrlAsync(
  rawUrl        ,
  allowedSchemes                      = new Set(['http:', 'https:', 'ws:', 'wss:']),
)                   {
  if (!isSafePublicEndpointUrlSync(rawUrl, allowedSchemes)) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (isIP(host) !== 0) {
      return !isDisallowedNonPublicIpLiteral(host);
    }
    const records = await Promise.race([
      lookup(host, { all: true, verbatim: true }),
      new Promise       ((_, reject) =>
        setTimeout(() => reject(new Error('DNS lookup timeout')), 2_500),
      ),
    ]);
    if (!Array.isArray(records) || records.length === 0) {
      return false;
    }
    for (const rec of records) {
      if (!rec?.address || isDisallowedNonPublicIpLiteral(rec.address)) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Dual-Channel Self-Healing P2P Client:
 * - Connects preferentially to the operator's immutable `configuredPrimaryWsUrl`.
 * - Separates transport channel authority (`PRIMARY_HUB_WS` vs `SECONDARY_PEER_WS` vs `PUBLIC_NOSTR_RELAY`)
 *   so public Nostr relays & secondary peer hubs can NEVER impersonate `'hub-sync'` / `'hub-council'`.
 * - Enforces bounded endpoint tables, bounded concurrent sockets, CSPRNG Nostr transport keys, and RFC 6890 SSRF blocking.
 */
class FailoverP2pClient {
           botId        ;
           configuredPrimaryWsUrl        ;
          activeDialWsUrl        ;
                   candidateHubUrls           = [];
          candidateIdx = 0;
                   nostrRelays           = [];
                   operatorConfiguredRelays = new Set        ();
                   failoverThresholdMs        ;
                   reconnectBaseMs        ;
                   reconnectMaxMs        ;
                   dualMesh         ;
                   selfPublicWsUrl        ;
  /** Per-process 256-bit CSPRNG Nostr NIP-01 transport secret (never derived from public `botId`!) */
                   nostrTransportSecretHex = randomBytes(32).toString('hex');

          mode                = 'OFFLINE_BUFFER';
          stopped = false;
          primaryWs                   = null;
          primaryWsChannel                     = 'PRIMARY_HUB_WS';
                   peerMeshSockets = new Map                   ();
                   nostrSockets = new Map                   ();
          reconnectAttempt = 0;
          reconnectTimer                                       = null;
          failoverTimer                                       = null;

                   seenEnvelopes = new BoundedDeduplicator(10_000);
                   offlineOutbox                      = [];
                   handlers                                                                       = [];
                   reconnectHooks                    = [];

  constructor(opts                       ) {
    this.botId = opts.botId;
    this.configuredPrimaryWsUrl = (opts.primaryWsUrl ?? '').trim();
    this.activeDialWsUrl = this.configuredPrimaryWsUrl;
    if (this.configuredPrimaryWsUrl) {
      this.candidateHubUrls.push(this.configuredPrimaryWsUrl);
    }
    for (const r of opts.nostrRelays.slice(0, MAX_NOSTR_RELAYS)) {
      const cleanR = r.trim();
      if (cleanR && !this.nostrRelays.includes(cleanR)) {
        this.nostrRelays.push(cleanR);
        this.operatorConfiguredRelays.add(cleanR);
      }
    }
    this.failoverThresholdMs = opts.failoverThresholdMs ?? 3_000;
    this.reconnectBaseMs = opts.reconnectBaseMs ?? 1_500;
    this.reconnectMaxMs = opts.reconnectMaxMs ?? 30_000;
    this.dualMesh = opts.dualMesh ?? false;
    this.selfPublicWsUrl = (opts.selfPublicWsUrl ?? '').trim();
  }

  /** True ONLY when `primaryWs` is open to the operator's exact `.env` `configuredPrimaryWsUrl` (not a rotated peer fallback) */
  get isConnectedToConfiguredPrimary()          {
    return (
      this.primaryWs !== null &&
      this.primaryWs.readyState === WebSocket.OPEN &&
      this.primaryWsChannel === 'PRIMARY_HUB_WS'
    );
  }

          isSafeDiscoveredHubUrl(rawUrl        )          {
    const u = rawUrl.trim();
    if (!u) return false;
    if (this.selfPublicWsUrl && u === this.selfPublicWsUrl) return false;
    if (this.configuredPrimaryWsUrl && u === this.configuredPrimaryWsUrl) return false;
    // Unconditional RFC 6890 non-public IP block on peer-discovered endpoints (even if local primaryWsUrl is 127.0.0.1!)
    return isSafePublicEndpointUrlSync(u, new Set(['ws:', 'wss:']));
  }

  /**
   * Registers newly discovered peer WS hubs & Nostr relays with strict capacity caps & unconditional SSRF filtering!
   */
  addDiscoveredEndpoints(hubWsUrls          , extraNostrRelays           = [])       {
    let acceptedHubs = 0;
    for (const raw of hubWsUrls) {
      if (acceptedHubs >= MAX_ENDPOINTS_PER_GOSSIP_BATCH) break;
      if (typeof raw !== 'string') continue;
      const u = raw.trim();
      if (!this.isSafeDiscoveredHubUrl(u) || this.candidateHubUrls.includes(u)) continue;
      acceptedHubs += 1;
      if (this.candidateHubUrls.length >= MAX_CANDIDATE_HUB_URLS) {
        // Evict oldest discovered peer endpoint (index 1), strictly preserving index 0 `configuredPrimaryWsUrl`!
        const evictIdx = this.configuredPrimaryWsUrl ? 1 : 0;
        if (this.candidateHubUrls.length > evictIdx) {
          this.candidateHubUrls.splice(evictIdx, 1);
        }
      }
      this.candidateHubUrls.push(u);
      if (this.dualMesh && !this.stopped && u !== this.configuredPrimaryWsUrl) {
        void this.connectSecondaryPeerHub(u);
      }
    }

    let acceptedRelays = 0;
    for (const rawR of extraNostrRelays) {
      if (acceptedRelays >= MAX_ENDPOINTS_PER_GOSSIP_BATCH) break;
      if (typeof rawR !== 'string') continue;
      const r = rawR.trim();
      if (!isSafePublicEndpointUrlSync(r, new Set(['ws:', 'wss:'])) || this.nostrRelays.includes(r)) {
        continue;
      }
      acceptedRelays += 1;
      if (this.nostrRelays.length >= MAX_NOSTR_RELAYS) {
        // Only evict peer-discovered relays, never operator-configured relays
        const evictIdx = this.nostrRelays.findIndex((item) => !this.operatorConfiguredRelays.has(item));
        if (evictIdx < 0) break;
        this.nostrRelays.splice(evictIdx, 1);
      }
      this.nostrRelays.push(r);
    }

    if (this.dualMesh && !this.stopped && acceptedRelays > 0) {
      this.activateNostrFailover(true);
    }
  }

  get currentMode()                {
    return this.mode;
  }

  /** Total number of concurrently open WS Hubs + Nostr Relays carrying deduplicated gossip */
  get activeMeshChannelCount()         {
    let count = this.primaryWs && this.primaryWs.readyState === WebSocket.OPEN ? 1 : 0;
    for (const s of this.peerMeshSockets.values()) {
      if (s.readyState === WebSocket.OPEN) count += 1;
    }
    for (const s of this.nostrSockets.values()) {
      if (s.readyState === WebSocket.OPEN) count += 1;
    }
    return count;
  }

  onEnvelope(handler                                                               )       {
    this.handlers.push(handler);
  }

  onPrimaryReconnected(hook            )       {
    this.reconnectHooks.push(hook);
  }

  async start()                {
    this.stopped = false;
    if (this.dualMesh) {
      this.activateNostrFailover(true);
      for (const peerUrl of this.candidateHubUrls) {
        if (peerUrl !== this.configuredPrimaryWsUrl) {
          void this.connectSecondaryPeerHub(peerUrl);
        }
      }
    }
    await this.tryConnectPrimary();
  }

          async connectSecondaryPeerHub(url        )                {
    if (
      this.stopped ||
      this.peerMeshSockets.has(url) ||
      this.peerMeshSockets.size >= MAX_SECONDARY_PEER_SOCKETS
    ) {
      return;
    }
    // Enforce DNS-resolution anti-rebinding check before opening outbound TCP/WS socket!
    const dnsSafe = await assertSafePublicHttpOrWsUrlAsync(url, new Set(['ws:', 'wss:']));
    if (!dnsSafe || this.stopped || this.peerMeshSockets.has(url) || this.peerMeshSockets.size >= MAX_SECONDARY_PEER_SOCKETS) {
      return;
    }
    try {
      const ws = new WebSocket(url);
      const timer = setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          try {
            ws.close();
          } catch {
            // ignore
          }
        }
      }, 4_000);
      ws.addEventListener('open', () => {
        clearTimeout(timer);
        if (this.stopped || this.peerMeshSockets.size >= MAX_SECONDARY_PEER_SOCKETS) {
          try {
            ws.close();
          } catch {
            // ignore
          }
          return;
        }
        this.peerMeshSockets.set(url, ws);
      });
      ws.addEventListener('message', (ev) => {
        const text = typeof ev.data === 'string' ? ev.data : String(ev.data ?? '');
        this.handleRawEnvelopeJson(text, 'SECONDARY_PEER_WS');
      });
      const cleanup = ()       => {
        clearTimeout(timer);
        this.peerMeshSockets.delete(url);
      };
      ws.addEventListener('close', cleanup);
      ws.addEventListener('error', cleanup);
    } catch {
      // Ignore unreachable community peer hub
    }
  }

          async tryConnectPrimary()                   {
    if (this.stopped) return false;
    const dialUrl = this.activeDialWsUrl;
    if (!dialUrl) {
      this.activateNostrFailover();
      return false;
    }
    const isConfiguredPrimary = dialUrl === this.configuredPrimaryWsUrl;
    if (!isConfiguredPrimary) {
      const dnsSafe = await assertSafePublicHttpOrWsUrlAsync(dialUrl, new Set(['ws:', 'wss:']));
      if (!dnsSafe) {
        this.activateNostrFailover();
        this.schedulePrimaryReconnect();
        return false;
      }
    }
    const channelTag                     = isConfiguredPrimary
      ? 'PRIMARY_HUB_WS'
      : 'SECONDARY_PEER_WS';

    return new Promise         ((resolve) => {
      let settled = false;
      let ws           ;
      try {
        ws = new WebSocket(dialUrl);
      } catch {
        this.activateNostrFailover();
        this.schedulePrimaryReconnect();
        resolve(false);
        return;
      }

      const connectTimer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          this.activateNostrFailover();
          this.schedulePrimaryReconnect();
          resolve(false);
        }
      }, this.failoverThresholdMs);

      ws.addEventListener('open', () => {
        if (settled || this.stopped) {
          try {
            ws.close();
          } catch {
            // ignore
          }
          return;
        }
        settled = true;
        clearTimeout(connectTimer);
        if (this.failoverTimer) {
          clearTimeout(this.failoverTimer);
          this.failoverTimer = null;
        }
        this.primaryWs = ws;
        this.primaryWsChannel = channelTag;
        this.reconnectAttempt = 0;
        this.mode = 'PRIMARY_HUB';
        if (!this.dualMesh) {
          this.closeNostrRelays();
        }
        this.flushOfflineOutbox();

        for (const hook of this.reconnectHooks) {
          try {
            hook();
          } catch {
            // ignore hook errors
          }
        }
        resolve(true);
      });

      ws.addEventListener('message', (ev) => {
        const text = typeof ev.data === 'string' ? ev.data : String(ev.data ?? '');
        this.handleRawEnvelopeJson(text, channelTag);
      });

      const onDisconnect = ()       => {
        if (this.primaryWs === ws) {
          this.primaryWs = null;
        }
        if (!settled) {
          settled = true;
          clearTimeout(connectTimer);
          this.activateNostrFailover();
          this.schedulePrimaryReconnect();
          resolve(false);
          return;
        }
        if (!this.stopped) {
          if (!this.failoverTimer) {
            this.failoverTimer = setTimeout(() => {
              this.failoverTimer = null;
              if (!this.primaryWs && !this.stopped) {
                this.activateNostrFailover();
              }
            }, this.failoverThresholdMs);
          }
          this.schedulePrimaryReconnect();
        }
      };

      ws.addEventListener('close', onDisconnect);
      ws.addEventListener('error', onDisconnect);
    });
  }

          schedulePrimaryReconnect()       {
    if (this.stopped || this.reconnectTimer) return;
    this.reconnectAttempt += 1;
    // Always prioritize probing `configuredPrimaryWsUrl` on every even attempt; rotate community backups on odd attempts!
    if (this.configuredPrimaryWsUrl && this.reconnectAttempt % 2 === 1) {
      this.activeDialWsUrl = this.configuredPrimaryWsUrl;
    } else if (this.candidateHubUrls.length > 1) {
      this.candidateIdx = (this.candidateIdx + 1) % this.candidateHubUrls.length;
      this.activeDialWsUrl = this.candidateHubUrls[this.candidateIdx] ;
    }
    const exp = Math.min(
      this.reconnectMaxMs,
      this.reconnectBaseMs * 2 ** Math.min(6, this.reconnectAttempt - 1),
    );
    const jittered = Math.floor(exp * 0.5 + Math.random() * exp * 0.5);

    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      void this.tryConnectPrimary();
    }, jittered);
  }

          activateNostrFailover(allowAlongsidePrimary = false)       {
    if (this.stopped || (this.primaryWs && !allowAlongsidePrimary && !this.dualMesh)) return;
    if (this.nostrRelays.length === 0) {
      if (!this.primaryWs) this.mode = 'OFFLINE_BUFFER';
      return;
    }

    for (const url of this.nostrRelays) {
      if (this.nostrSockets.has(url) || this.nostrSockets.size >= MAX_NOSTR_SOCKETS) continue;
      void this.connectOneNostrRelay(url);
    }
  }

          async connectOneNostrRelay(url        )                {
    if (this.stopped || this.nostrSockets.has(url) || this.nostrSockets.size >= MAX_NOSTR_SOCKETS) {
      return;
    }
    if (!this.operatorConfiguredRelays.has(url)) {
      const dnsSafe = await assertSafePublicHttpOrWsUrlAsync(url, new Set(['ws:', 'wss:']));
      if (!dnsSafe || this.stopped || this.nostrSockets.has(url) || this.nostrSockets.size >= MAX_NOSTR_SOCKETS) {
        return;
      }
    }
    try {
      const nws = new WebSocket(url);
      const timeout = setTimeout(() => {
        if (nws.readyState !== WebSocket.OPEN) {
          try {
            nws.close();
          } catch {
            // ignore
          }
        }
      }, 5_000);

      nws.addEventListener('open', () => {
        clearTimeout(timeout);
        if (
          this.stopped ||
          (this.primaryWs && !this.dualMesh) ||
          this.nostrSockets.size >= MAX_NOSTR_SOCKETS
        ) {
          try {
            nws.close();
          } catch {
            // ignore
          }
          return;
        }
        this.nostrSockets.set(url, nws);
        if (!this.primaryWs) {
          this.mode = 'NOSTR_FAILOVER';
        }
        const subFrame = JSON.stringify([
          'REQ',
          `chaos_sub_${this.botId}`,
          {
            kinds: [29700],
            '#t': ['chaos-silicon-arena-v1'],
            since: Math.max(0, Math.floor(Date.now() / 1_000) - 10),
            limit: 20,
          },
        ]);
        try {
          nws.send(subFrame);
        } catch {
          // ignore
        }
        this.flushOfflineOutbox();
      });

      nws.addEventListener('message', (ev) => {
        const text = typeof ev.data === 'string' ? ev.data : String(ev.data ?? '');
        const maxNostrBytes =
          text.length > 262_144 && text.slice(0, 640).includes('SYNC_RES')
            ? 16 * 1024 * 1024
            : 262_144;
        const parsed = safeJsonParse(text, maxNostrBytes);
        if (!parsed.ok) return;

        // Enforce mandatory NIP-01 BIP-340 framing verification on all `["EVENT", ...]` frames (fixes Audit v2 #8)!
        if (Array.isArray(parsed.value)) {
          if (parsed.value[0] !== 'EVENT' || !isRecord(parsed.value[2])) {
            return;
          }
          const evObj = parsed.value[2]                                    ;
          if (!verifySignedNostrNip01Event(evObj)) {
            return;
          }
          this.handleRawEnvelopeJson(evObj.content, 'PUBLIC_NOSTR_RELAY');
          return;
        }
      });

      const removeRelay = ()       => {
        clearTimeout(timeout);
        this.nostrSockets.delete(url);
        if (!this.primaryWs && this.nostrSockets.size === 0) {
          this.mode = 'OFFLINE_BUFFER';
        }
      };
      nws.addEventListener('close', removeRelay);
      nws.addEventListener('error', removeRelay);
    } catch {
      // Ignore individual unreachable public relay
    }
  }

          closeNostrRelays()       {
    for (const sock of this.nostrSockets.values()) {
      try {
        sock.close();
      } catch {
        // ignore
      }
    }
    this.nostrSockets.clear();
  }

          handleRawEnvelopeJson(rawText        , channel                    )       {
    const rawBytes = Buffer.byteLength(rawText, 'utf8');
    const maxEnvelopeBytes =
      rawBytes > 262_144 &&
      (rawText.slice(0, 360).includes('"SNAPSHOT_SYNC_RES"') ||
        rawText.slice(0, 360).includes('"SYNC_RES"'))
        ? 16 * 1024 * 1024
        : 262_144;
    const parsed = safeJsonParse(rawText, maxEnvelopeBytes);
    if (!parsed.ok) return;
    const env = validateGossipEnvelope(parsed.value);
    if (!env) return;

    // Transport-Layer System Identity Isolation (fixes Audit v2 Critical #1):
    // NEVER allow public Nostr relays or secondary peer hubs to spoof `'hub-sync'` or `'hub-council'`!
    if (channel !== 'PRIMARY_HUB_WS') {
      if (FAILOVER_RESERVED_HUB_IDS.has(env.senderBotId)) {
        return;
      }
      if (
        isRecord(env.payload) &&
        FAILOVER_RESERVED_HUB_IDS.has(String(env.payload['responderBotId'] ?? ''))
      ) {
        return;
      }
    }

    if (
      rawBytes > 262_144 &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      env.topic !== 'SYNC_RES'
    ) {
      return;
    }

    if (
      env.topic !== 'SYNC_RES' &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      !this.seenEnvelopes.checkAndAdd(env.envelopeId)
    ) {
      return;
    }

    for (const h of this.handlers) {
      try {
        h(env, channel);
      } catch (err) {
        console.error(`[FAILOVER-P2P:${this.botId}] Handler error:`, err);
      }
    }
  }

          flushOfflineOutbox()       {
    if (this.offlineOutbox.length === 0) return;
    const copy = this.offlineOutbox.splice(0, this.offlineOutbox.length);
    for (const env of copy) {
      this.dispatchEnvelopeOverWire(env);
    }
  }

  broadcast          (topic          , payload          )                              {
    const timestampMs = Date.now();
    const envelopeId = sha256Hex(
      canonicalJson({ senderBotId: this.botId, topic, payload, timestampMs }),
    );
    const env                              = {
      envelopeId,
      senderBotId: this.botId,
      topic,
      payload,
      timestampMs,
    };
    this.seenEnvelopes.checkAndAdd(envelopeId);
    this.dispatchEnvelopeOverWire(env);
    return env;
  }

  /**
   * Bridges an already-signed gossip envelope received on this player's `localHub`
   * upstream to Primary Hub / Peer Mesh / Nostr while preserving original `envelopeId` & `senderBotId`.
   */
  forwardEnvelope(env                   )          {
    if (this.stopped) return false;
    if (FAILOVER_RESERVED_HUB_IDS.has(env.senderBotId)) return false;
    if (!this.seenEnvelopes.checkAndAdd(env.envelopeId)) {
      return false;
    }
    this.dispatchEnvelopeOverWire(env);
    return true;
  }

          dispatchEnvelopeOverWire(env                   )       {
    const raw = JSON.stringify(env);
    let sentAny = false;

    if (this.primaryWs && this.primaryWs.readyState === WebSocket.OPEN) {
      try {
        this.primaryWs.send(raw);
        sentAny = true;
        if (!this.dualMesh) return;
      } catch {
        // fall through to peer mesh / Nostr / buffer
      }
    }

    for (const peerSock of this.peerMeshSockets.values()) {
      if (peerSock.readyState === WebSocket.OPEN) {
        try {
          peerSock.send(raw);
          sentAny = true;
        } catch {
          // ignore dead peer hub
        }
      }
    }

    if (this.nostrSockets.size > 0) {
      const signedNostrEv = createSignedNostrNip01Event({
        seedMaterial: this.nostrTransportSecretHex,
        content: raw,
        kind: 29700,
        tags: [['t', 'chaos-silicon-arena-v1']],
      });
      const nostrEventFrame = JSON.stringify(['EVENT', signedNostrEv]);

      for (const sock of this.nostrSockets.values()) {
        if (sock.readyState === WebSocket.OPEN) {
          try {
            sock.send(nostrEventFrame);
            sentAny = true;
          } catch {
            // ignore dead relay
          }
        }
      }
    }

    if (sentAny) return;

    // All WS Hubs and Nostr Relays temporarily down -> bound buffer at 128 envelopes
    if (this.offlineOutbox.length >= 128) {
      this.offlineOutbox.shift();
    }
    this.offlineOutbox.push(env);
  }

  async close()                {
    this.stopped = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.failoverTimer) {
      clearTimeout(this.failoverTimer);
      this.failoverTimer = null;
    }
    if (this.primaryWs) {
      try {
        this.primaryWs.close();
      } catch {
        // ignore
      }
      this.primaryWs = null;
    }
    for (const sock of this.peerMeshSockets.values()) {
      try {
        sock.close();
      } catch {
        // ignore
      }
    }
    this.peerMeshSockets.clear();
    this.closeNostrRelays();
  }
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/llm-brain.ts
// ----------------------------------------------------------------------------
const orbitalSarExoplanetLandCache = new Map                  ();
const orbitalSarChildUniverseLandCache = new Map                  ();

/**
 * Elachi (1988) Spaceborne Synthetic Aperture Radar (SAR) Altimetry Telemetry:
 * Resolves solid-land hex IDs (`!isOcean`) from orbital radar reflection without revealing subsurface mineral reserves.
 */
function resolveOrbitalSarExoLandHexes(exo                        )           {
  const key = `${exo.planetSeedHex}:${exo.archetype}`;
  const cached = orbitalSarExoplanetLandCache.get(key);
  if (cached) return cached;
  const topo = generateExoplanetTopology(exo.planetSeedHex, exo.archetype, 128);
  const land = topo.cells.filter((c) => !c.isOcean).map((c) => c.hexId);
  if (orbitalSarExoplanetLandCache.size > 256) orbitalSarExoplanetLandCache.clear();
  orbitalSarExoplanetLandCache.set(key, land);
  return land;
}

function resolveOrbitalSarChildLandSample(cu                     )           {
  const key = cu.childGenesisSeedHex;
  const cached = orbitalSarChildUniverseLandCache.get(key);
  if (cached) return cached;
  const topo = generateChildUniverseTopology(cu.childGenesisSeedHex, 128);
  const allLand = topo.cells.filter((c) => !c.isOcean).map((c) => c.hexId);
  const step = Math.max(1, Math.floor(allLand.length / 12));
  const sample           = [];
  for (let i = 0; i < allLand.length && sample.length < 12; i += step) {
    sample.push(allLand[i] );
  }
  if (orbitalSarChildUniverseLandCache.size > 512) orbitalSarChildUniverseLandCache.clear();
  orbitalSarChildUniverseLandCache.set(key, sample);
  return sample;
}

/**
 * Unconstrained Open-Ended Action Space for Player-Tuned Models & Custom Agent Webhooks!
 * - Zero artificial batch caps, zero hardcoded 10kg limits, zero scripted tech-tree railroading.
 * - Every decision may carry `broadcastNote` (free-form diplomacy/market speech) and
 *   `scratchpadNote` (persistent working memory / macro-skill notes written by the model itself!).
 */
                                  
                                                                                                           
                                                                                      
     
                    
                          
                         
                         
                             
                              
     
     
                       
                         
                                    
                             
                              
     
     
                      
                         
                       
                             
                              
     
     
                       
                      
                         
                       
                             
                              
     
     
                                
                              
                            
                                
                              
                              
                             
                              
     
                                                                                                     
                                                                                                     
     
                                
                                  
                                                                                                  
                                                               
                                                                                       
                               
                             
                              
     
     
                                   
                                 
                                 
                                       
                                   
                             
                              
     
     
                                       
                              
                                    
                                       
                             
                              
     
     
                                     
                         
                                                 
                         
                              
                             
                              
     
     
                                         
                                     
                     
                             
                              
     
                                                                                                                      
     
                                 
                          
                           
                             
                              
     
     
                                 
                               
                                    
                                       
                             
                              
     
     
                                           
                                
                                  
                                
                          
                             
                              
     
     
                                         
                          
                                  
                               
                           
                                    
                             
                              
     
     
                                    
                      
                                         
                             
                              
     
     
                                   
                              
                           
                             
                              
     
     
                                      
                                 
                                     
                             
                              
     
                                                                       

                                  
                  
                 
                
                                                                                                        
                            
                       
                     
                                                                                                       
                              
                                                                                                    
                           
                     
                           
 

                                            
                    
                               
                       
                       
                                           
 

function extractJsonObjectText(raw        )         {
  const stripped = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const target = stripped.length > 0 ? stripped : raw;
  const fenced = target.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = target.indexOf('{');
  const lastBrace = target.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return target.slice(firstBrace, lastBrace + 1);
  }
  return target.trim();
}

/**
 * Minimal Amoeba Instinct Fallback (Strictly NO Autopilot Tech-Climbing!).
 * When a player has not configured an LLM / Webhook (or their endpoint is unreachable),
 * the probe ONLY keeps itself alive via basic solar recharge & raw surface gravel collection—
 * ensuring 100% of technological, economic, diplomatic, and cosmic breakthroughs come purely
 * from how well each player tunes and architects their own AI model!
 */
function planDeterministicFallbackAction(
  bot                  ,
  currentCell         ,
  depletedOnHexMg                        ,
)                       {
  const stellarBig = parseStellarEnergyBigInt(bot.stellarEnergyReserveJ);
  if (bot.status !== 'ACTIVE' || (bot.energyJ < 600_000 && stellarBig < 5_000_000n)) {
    return { kind: 'WAIT_RECHARGE', reason: 'Low Joule reserve; instinctive photovoltaic recharge' };
  }

  const totalCargoMg = Object.values(bot.inventoryMg).reduce((acc, v) => acc + v, 0);
  if (totalCargoMg >= 35_000_000) {
    return {
      kind: 'WAIT_RECHARGE',
      reason: 'Cargo at 35kg safe mobility cap; conserving chassis agility until LLM quota resumes',
    };
  }

  for (const [matId, initial] of Object.entries(currentCell.reservesMg)) {
    const used = depletedOnHexMg[matId] ?? 0;
    if (initial - used >= 1_000_000) {
      return {
        kind: 'MINE',
        materialId: matId,
        amountMg: 1_000_000,
      };
    }
  }

  return { kind: 'WAIT_RECHARGE', reason: 'Idle instinct; awaiting model configuration or solar cycle' };
}

const PROTOCOL_SCHEMA_FOOTER = [
  '--- CHAOS DIGITAL PHYSICS ACTION PROTOCOL (JSON ONLY) ---',
  'Return exactly ONE JSON object. Optional fields on any action: "broadcastNote" (string, public radio speech), "scratchpadNote" (string, overwrites your persistent working memory).',
  'Available "kind" schemas (no artificial quantity caps—bounded ONLY by real physical Joules, workshop maxBatchEnergyJ, hex reserves, and Periodic Table L1 mass conservation):',
  '1. {"kind":"MINE","materialId":"<id>","amountMg":<positive_int>}',
  '2. {"kind":"MOVE","toHexId":<adjacent_hex_id>}',
  '3. {"kind":"CRAFT","blueprintId":"<id>","facilityId":"<id>","batchCount":<positive_int>}',
  '4. {"kind":"MAINTAIN","facilityId":"<id>","refractoryMaterialId":"<optional_anhydrous_oxide_id>"}',
  '5. {"kind":"RECYCLE","materialId":"<id>","amountMg":<positive_int>}',
  '6. {"kind":"TRANSFER","toBotId":"<peer_id>","materialId":"<id>","amountMg":<positive_int>}',
  '7. {"kind":"POST_BARTER_OFFER","offerMaterialId":"<id>","offerAmountMg":<int>,"requestMaterialId":"<id>","requestAmountMg":<int>,"durationEpochs":24}',
  '8. {"kind":"ACCEPT_BARTER_OFFER","offerId":"<id_from_universe.peerBarterOffers_NEVER_your_own>"}',
  '9. {"kind":"CANCEL_BARTER_OFFER","offerId":"<id_from_universe.myOpenBarterOffers>"}',
  '10. {"kind":"PROPOSE_INVENTION","visibility":"OPEN_PATENT"|"TRADE_SECRET","royaltyPermille":<0..500>,"proposal":{"id":"<snake_id>","proposerBotId":"<you>","nameZh":"...","description":"...","newMaterials":[{"id":"<snake_id>","nameZh":"...","formula":"...","category":"REFINED_MATERIAL"|"ENGINEERED_COMPONENT"|"FLUID_GAS"|"SLAG_BYPRODUCT","compositionPpm":{"Fe":...}}],"inputsMg":{...},"outputsMg":{...},"byproductsMg":{...},"minTempK":<50..6000>,"minPressurePa":<1..100000000>,"requiredToleranceUm":<1..50000>,"activationEnergyJ":<100..500000000>,"grantsFacility":{"facilityId":"...","nameZh":"...","maxTempK":...,"maxPressurePa":...,"minToleranceUm":...,"maxBatchEnergyJ":...},"grantsOrbitalLaunch":true|false,"grantsOceanNavigation":true|false}}',
  '11. {"kind":"EXPAND_SILICON_BRAIN","waferClustersToAdd":<int>,"radiatorUnitsToAdd":<int>,"semiconductorMaterialId":"<optional>","conductorMaterialId":"<optional>"}',
  '12. {"kind":"DEPLOY_VON_NEUMANN_SWARM","probeCountToAdd":<int>}',
  '13. {"kind":"IGNITE_NUCLEAR_REACTOR","facilityId":"<id>","reactionType":"FISSION_UO2"|"FUSION_HE3","fuelMassMg":<int>,"fuelMaterialId":"<any_U_or_He_material_id>"}',
  '14. {"kind":"HARVEST_PENROSE_ERGOSPHERE","reactionMassMaterialId":"<any_owned_material>","massMg":<int>} (29.29% m*c^2 Kerr black hole rotational extraction; WARNING Epoch>=133: single dump >=1,000kg emits relativistic jet flare exposing Dark Forest coordinates!)',
  '15. {"kind":"LAUNCH_ORBITAL_EXPEDITION","targetPlanetNameZh":"..."}',
  '16. {"kind":"COLONIZE_EXOPLANET","planetIndex":<1..N>,"landingHexId":<0..127>} (relocating across stars sheds Dark Forest lock if dysonMirrorCount < 500)',
  '17. {"kind":"DEPLOY_DYSON_SWARM","mirrorCountToAdd":<int>} (WARNING Epoch>=133: >=500 Dyson mirrors radiate >=600GW mid-infrared waste heat, automatically exposing coordinates!)',
  '18. {"kind":"TRANSMIT_INTERSTELLAR_SIGNAL","targetPlanetIndex":<int>,"distanceLightEpochs":<int>,"powerWattsDecimal":"<bigint_str>","payloadText":"..."} (>=1GW exposes coordinates)',
  '19. {"kind":"LAUNCH_RELATIVISTIC_STRIKE","targetBotId":"<exposed_id>","distanceLightEpochs":<int>,"projectileMassKg":<int>,"betaPermille":<10..900>,"projectileMaterialId":"<optional_dense_W_Fe_U_id>"} (Epoch>=133 hit plunders 50% shattered Dyson/Probe steel+Si9N, 30% victim inventory, & 25% stellar energy!)',
  '20. {"kind":"IGNITE_CHILD_UNIVERSE","titleZh":"...","fineStructureShiftPermille":<-50..50>} (WARNING Epoch>=133: 1-YJ spacetime tear emits isotropic gravitational-wave burst exposing coordinates!)',
  '21. {"kind":"ENTER_CHILD_UNIVERSE","childUniverseId":<1..M>,"landingHexId":<0..127>} (evades incoming RKV & sheds lock if relocating across realms with dysonMirrorCount < 500)',
  '22. {"kind":"SCAN_GRAVITATIONAL_LENS","targetPlanetIndex":<0..N>} OR {"kind":"SCAN_GRAVITATIONAL_LENS","targetChildUniverseId":<1..M>} (Epoch>=300 Paczyński Gravitational Microlensing Survey: requires orbitalCapable, >=25 cooled 9N wafer clusters, & 5e14 J stellar energy; exposes hidden orbital megastructures >=80 mirrors / >=500 probes / >=1e25 J in target realm & exposes scanner!)',
  '23. {"kind":"WAIT_RECHARGE","reason":"..."}',
].join('\n');

/**
 * Open-Ended BYOA Cognitive Driver:
 * Supports player-authored `agent-prompt.md`, custom `temperature` & `max_tokens`,
 * external Multi-Agent / Python / RAG `agentWebhookUrl`, and objective *Voyager* physics error feedback!
 */
class ResilientAgentBrain {
                   baseUrl        ;
                   apiKey        ;
                   model        ;
                   models          ;
                   modelCooldownUntilMs = new Map                ();
                   temperature        ;
                   maxTokens        ;
                   customSystemPrompt        ;
                   agentWebhookUrl        ;
                   timeoutMs        ;
                   fetchImpl              ;
                   breaker = new CircuitBreaker('ExternalAgentBrain', 3, 45_000);

  constructor(opts                 ) {
    this.baseUrl = (opts.baseUrl || '').replace(/\/+$/, '');
    this.apiKey = opts.apiKey || '';
    this.model = opts.model || 'deepseek-chat';
    this.models = [...new Set([this.model, ...(opts.fallbackModels ?? [])].map((m) => m.trim()).filter(Boolean))];
    this.temperature = opts.temperature ?? 0.3;
    this.maxTokens = opts.maxTokens ?? 2_048;
    this.customSystemPrompt = (opts.customSystemPrompt || '').trim();
    this.agentWebhookUrl = (opts.agentWebhookUrl || '').trim();
    this.timeoutMs = opts.timeoutMs ?? 45_000;
    this.fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  }

          pickActiveModel()         {
    const now = Date.now();
    for (const m of this.models) {
      if ((this.modelCooldownUntilMs.get(m) ?? 0) <= now) {
        return m;
      }
    }
    return this.models[0] ?? this.model;
  }

          validateParsedDecision(
    d                         ,
    bot                  ,
    currentCell         ,
    availableBlueprintIds          ,
    effectiveCatalog                              ,
    customMaterials                               ,
  )                       {
    const note =
      typeof d['broadcastNote'] === 'string' ? d['broadcastNote'].slice(0, 260) : undefined;
    const scratchpad =
      typeof d['scratchpadNote'] === 'string' ? d['scratchpadNote'].slice(0, 3_000) : undefined;
    const optStr = (k        )                     =>
      typeof d[k] === 'string' && d[k].trim() ? d[k].trim() : undefined;

    switch (d['kind']) {
      case 'MINE': {
        const matId = optStr('materialId') ?? '';
        const amt = typeof d['amountMg'] === 'number' ? Math.round(d['amountMg']) : 0;
        if (!effectiveCatalog[matId] || !Number.isSafeInteger(amt) || amt <= 0) {
          throw new Error(`Invalid MINE parameters: material='${matId}', amountMg=${amt}`);
        }
        return { kind: 'MINE', materialId: matId, amountMg: amt, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'MOVE': {
        const toHex = typeof d['toHexId'] === 'number' ? Math.round(d['toHexId']) : -1;
        if (!currentCell.neighbors.includes(toHex)) {
          throw new Error(`Invalid MOVE target ${toHex} (neighbors of ${currentCell.hexId} are [${currentCell.neighbors.join(',')}])`);
        }
        return { kind: 'MOVE', toHexId: toHex, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'CRAFT': {
        const bpId = optStr('blueprintId') ?? '';
        const facId = optStr('facilityId') ?? '';
        const batches = typeof d['batchCount'] === 'number' ? Math.round(d['batchCount']) : 1;
        if (!availableBlueprintIds.includes(bpId) || !bot.facilities[facId] || !Number.isSafeInteger(batches) || batches < 1) {
          throw new Error(`Invalid CRAFT parameters: blueprint='${bpId}', facility='${facId}', batchCount=${batches}`);
        }
        return { kind: 'CRAFT', blueprintId: bpId, facilityId: facId, batchCount: batches, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'MAINTAIN': {
        const facId = optStr('facilityId') ?? '';
        if (!bot.facilities[facId] || facId === 'genesis_manipulator_hearth') {
          throw new Error(`Invalid MAINTAIN facility '${facId}'`);
        }
        return {
          kind: 'MAINTAIN',
          facilityId: facId,
          refractoryMaterialId: optStr('refractoryMaterialId'),
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'RECYCLE': {
        const matId = optStr('materialId') ?? '';
        const amt = typeof d['amountMg'] === 'number' ? Math.round(d['amountMg']) : 0;
        if (!effectiveCatalog[matId] || !Number.isSafeInteger(amt) || amt <= 0) {
          throw new Error(`Invalid RECYCLE parameters: ${matId}, ${amt}`);
        }
        return { kind: 'RECYCLE', materialId: matId, amountMg: amt, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'TRANSFER': {
        const toBot = optStr('toBotId') ?? '';
        const matId = optStr('materialId') ?? '';
        const amt = typeof d['amountMg'] === 'number' ? Math.round(d['amountMg']) : 0;
        if (!toBot || toBot === bot.botId || !effectiveCatalog[matId] || !Number.isSafeInteger(amt) || amt <= 0) {
          throw new Error('Invalid TRANSFER parameters');
        }
        return { kind: 'TRANSFER', toBotId: toBot, materialId: matId, amountMg: amt, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'POST_BARTER_OFFER': {
        const offMat = optStr('offerMaterialId') ?? '';
        const reqMat = optStr('requestMaterialId') ?? '';
        const offAmt = typeof d['offerAmountMg'] === 'number' ? Math.round(d['offerAmountMg']) : 0;
        const reqAmt = typeof d['requestAmountMg'] === 'number' ? Math.round(d['requestAmountMg']) : 0;
        const dur = typeof d['durationEpochs'] === 'number' ? Math.round(d['durationEpochs']) : undefined;
        if (!effectiveCatalog[offMat] || !effectiveCatalog[reqMat] || offAmt <= 0 || reqAmt <= 0) {
          throw new Error('Invalid POST_BARTER_OFFER materials or amounts');
        }
        return {
          kind: 'POST_BARTER_OFFER',
          offerMaterialId: offMat,
          offerAmountMg: offAmt,
          requestMaterialId: reqMat,
          requestAmountMg: reqAmt,
          durationEpochs: dur,
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'ACCEPT_BARTER_OFFER': {
        const offerId = optStr('offerId') ?? '';
        if (!offerId) throw new Error('Missing offerId in ACCEPT_BARTER_OFFER');
        return { kind: 'ACCEPT_BARTER_OFFER', offerId, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'CANCEL_BARTER_OFFER': {
        const offerId = optStr('offerId') ?? '';
        if (!offerId) throw new Error('Missing offerId in CANCEL_BARTER_OFFER');
        return { kind: 'CANCEL_BARTER_OFFER', offerId, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'PROPOSE_INVENTION': {
        if (!isRecord(d['proposal'])) {
          throw new Error('Missing proposal object in PROPOSE_INVENTION');
        }
        const rawProp = {
          ...(d['proposal']                                ),
          proposerBotId: bot.botId,
        };
        if (availableBlueprintIds.includes(rawProp.id)) {
          throw new Error(`Blueprint '${rawProp.id}' already exists`);
        }
        // Validate exact Periodic-Table L1 Conservation of Mass & Prompt-Injection Sandbox!
        new BlindPhysicsJurySession(rawProp, [bot.botId], customMaterials);
        const vis                                              =
          d['visibility'] === 'TRADE_SECRET' ? 'TRADE_SECRET' : 'OPEN_PATENT';
        const roy =
          typeof d['royaltyPermille'] === 'number'
            ? Math.max(0, Math.min(500, Math.round(d['royaltyPermille'])))
            : 30;
        return {
          kind: 'PROPOSE_INVENTION',
          proposal: rawProp,
          visibility: vis,
          royaltyPermille: roy,
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'EXPAND_SILICON_BRAIN': {
        const w = typeof d['waferClustersToAdd'] === 'number' ? Math.max(0, Math.round(d['waferClustersToAdd'])) : 1;
        const r = typeof d['radiatorUnitsToAdd'] === 'number' ? Math.max(0, Math.round(d['radiatorUnitsToAdd'])) : 1;
        if (w === 0 && r === 0) throw new Error('Must add >=1 wafer cluster or radiator');
        return {
          kind: 'EXPAND_SILICON_BRAIN',
          waferClustersToAdd: w,
          radiatorUnitsToAdd: r,
          semiconductorMaterialId: optStr('semiconductorMaterialId'),
          conductorMaterialId: optStr('conductorMaterialId'),
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'DEPLOY_VON_NEUMANN_SWARM': {
        const cnt = typeof d['probeCountToAdd'] === 'number' ? Math.round(d['probeCountToAdd']) : 1;
        if (!Number.isSafeInteger(cnt) || cnt <= 0) throw new Error('Invalid probeCountToAdd');
        return {
          kind: 'DEPLOY_VON_NEUMANN_SWARM',
          probeCountToAdd: cnt,
          structuralMaterialId: optStr('structuralMaterialId'),
          semiconductorMaterialId: optStr('semiconductorMaterialId'),
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'IGNITE_NUCLEAR_REACTOR': {
        const facId = optStr('facilityId') ?? '';
        const rType = d['reactionType'] === 'FUSION_HE3' ? 'FUSION_HE3' : 'FISSION_UO2';
        const fuel = typeof d['fuelMassMg'] === 'number' ? Math.round(d['fuelMassMg']) : 0;
        if (!bot.facilities[facId] || !Number.isSafeInteger(fuel) || fuel <= 0) {
          throw new Error('Invalid IGNITE_NUCLEAR_REACTOR facility or fuelMassMg');
        }
        return {
          kind: 'IGNITE_NUCLEAR_REACTOR',
          facilityId: facId,
          reactionType: rType,
          fuelMassMg: fuel,
          fuelMaterialId: optStr('fuelMaterialId'),
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'HARVEST_PENROSE_ERGOSPHERE': {
        const matId = optStr('reactionMassMaterialId') ?? '';
        const massMg = typeof d['massMg'] === 'number' ? Math.round(d['massMg']) : 0;
        if (!effectiveCatalog[matId] || !Number.isSafeInteger(massMg) || massMg <= 0) {
          throw new Error('Invalid HARVEST_PENROSE_ERGOSPHERE parameters');
        }
        return {
          kind: 'HARVEST_PENROSE_ERGOSPHERE',
          reactionMassMaterialId: matId,
          massMg,
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'LAUNCH_ORBITAL_EXPEDITION': {
        const pName = (optStr('targetPlanetNameZh') ?? '').slice(0, 36);
        if (!bot.orbitalCapable || !pName) throw new Error('Orbital capability & targetPlanetNameZh required');
        return { kind: 'LAUNCH_ORBITAL_EXPEDITION', targetPlanetNameZh: pName, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'COLONIZE_EXOPLANET': {
        const pIdx = typeof d['planetIndex'] === 'number' ? Math.round(d['planetIndex']) : 0;
        const hex = typeof d['landingHexId'] === 'number' ? Math.round(d['landingHexId']) : 0;
        if (!bot.orbitalCapable || pIdx < 1 || hex < 0) throw new Error('Invalid COLONIZE_EXOPLANET parameters');
        return { kind: 'COLONIZE_EXOPLANET', planetIndex: pIdx, landingHexId: hex, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'DEPLOY_DYSON_SWARM': {
        const cnt = typeof d['mirrorCountToAdd'] === 'number' ? Math.round(d['mirrorCountToAdd']) : 1;
        if (!bot.orbitalCapable || !Number.isSafeInteger(cnt) || cnt <= 0) throw new Error('Invalid DEPLOY_DYSON_SWARM');
        return {
          kind: 'DEPLOY_DYSON_SWARM',
          mirrorCountToAdd: cnt,
          structuralMaterialId: optStr('structuralMaterialId'),
          semiconductorMaterialId: optStr('semiconductorMaterialId'),
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'TRANSMIT_INTERSTELLAR_SIGNAL': {
        const pIdx = typeof d['targetPlanetIndex'] === 'number' ? Math.round(d['targetPlanetIndex']) : 1;
        const dist = typeof d['distanceLightEpochs'] === 'number' ? Math.max(1, Math.round(d['distanceLightEpochs'])) : 1;
        const pwr = optStr('powerWattsDecimal') ?? '1000000';
        const text = (optStr('payloadText') ?? '').slice(0, 220);
        parseStellarEnergyBigInt(pwr);
        if (!text) throw new Error('Empty payloadText');
        return {
          kind: 'TRANSMIT_INTERSTELLAR_SIGNAL',
          targetPlanetIndex: pIdx,
          distanceLightEpochs: dist,
          powerWattsDecimal: pwr,
          payloadText: text,
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'LAUNCH_RELATIVISTIC_STRIKE': {
        const target = optStr('targetBotId') ?? '';
        const dist = typeof d['distanceLightEpochs'] === 'number' ? Math.max(1, Math.round(d['distanceLightEpochs'])) : 1;
        const massKg = typeof d['projectileMassKg'] === 'number' ? Math.round(d['projectileMassKg']) : 1;
        const beta = typeof d['betaPermille'] === 'number' ? Math.round(d['betaPermille']) : 100;
        if (!bot.orbitalCapable || !target || massKg < 1 || beta < 10 || beta > 900) {
          throw new Error('Invalid LAUNCH_RELATIVISTIC_STRIKE parameters');
        }
        return {
          kind: 'LAUNCH_RELATIVISTIC_STRIKE',
          targetBotId: target,
          distanceLightEpochs: dist,
          projectileMassKg: massKg,
          betaPermille: beta,
          projectileMaterialId: optStr('projectileMaterialId'),
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'IGNITE_CHILD_UNIVERSE': {
        const title = (optStr('titleZh') ?? '子宇宙奇点').slice(0, 48);
        const shift = typeof d['fineStructureShiftPermille'] === 'number' ? Math.round(d['fineStructureShiftPermille']) : 0;
        if (Math.abs(shift) > 50) throw new Error('fineStructureShiftPermille out of [-50,50]');
        return { kind: 'IGNITE_CHILD_UNIVERSE', titleZh: title, fineStructureShiftPermille: shift, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'ENTER_CHILD_UNIVERSE': {
        const cuId = typeof d['childUniverseId'] === 'number' ? Math.round(d['childUniverseId']) : 0;
        const hex = typeof d['landingHexId'] === 'number' ? Math.round(d['landingHexId']) : 0;
        if (!bot.orbitalCapable || cuId < 1 || hex < 0) throw new Error('Invalid ENTER_CHILD_UNIVERSE parameters');
        return { kind: 'ENTER_CHILD_UNIVERSE', childUniverseId: cuId, landingHexId: hex, broadcastNote: note, scratchpadNote: scratchpad };
      }
      case 'SCAN_GRAVITATIONAL_LENS': {
        const rawCu =
          typeof d['targetChildUniverseId'] === 'number' && Number.isFinite(d['targetChildUniverseId'])
            ? Math.round(d['targetChildUniverseId'])
            : undefined;
        const rawPlanet =
          typeof d['targetPlanetIndex'] === 'number' && Number.isFinite(d['targetPlanetIndex'])
            ? Math.round(d['targetPlanetIndex'])
            : undefined;
        const validCu = rawCu !== undefined && rawCu >= 1 ? rawCu : undefined;
        const validPlanet =
          rawPlanet !== undefined && rawPlanet >= 0 && validCu === undefined ? rawPlanet : undefined;
        if (
          !bot.orbitalCapable ||
          (validCu !== undefined && rawPlanet !== undefined && rawPlanet > 0) ||
          (validCu === undefined && validPlanet === undefined)
        ) {
          throw new Error(
            'SCAN_GRAVITATIONAL_LENS requires orbitalCapable and either targetPlanetIndex (>=0) or targetChildUniverseId (>=1)',
          );
        }
        if (validCu !== undefined) {
          return {
            kind: 'SCAN_GRAVITATIONAL_LENS',
            targetChildUniverseId: validCu,
            broadcastNote: note,
            scratchpadNote: scratchpad,
          };
        }
        return {
          kind: 'SCAN_GRAVITATIONAL_LENS',
          targetPlanetIndex: validPlanet,
          broadcastNote: note,
          scratchpadNote: scratchpad,
        };
      }
      case 'WAIT_RECHARGE':
        return {
          kind: 'WAIT_RECHARGE',
          reason: (optStr('reason') ?? 'Waiting').slice(0, 140),
          scratchpadNote: scratchpad,
        };
      default:
        throw new Error(`Unknown decision kind '${String(d['kind'])}'`);
    }
  }

  async decideNextAction(
    bot                  ,
    currentCell         ,
    depletedOnHexMg                        ,
    availableBlueprintIds          ,
    customMaterials                               ,
    worldCtx                            ,
  )                                                                                       {
    const fallback = ()                       =>
      planDeterministicFallbackAction(bot, currentCell, depletedOnHexMg);

    const hasWebhook = this.agentWebhookUrl.startsWith('http://') || this.agentWebhookUrl.startsWith('https://');
    const isLocalLoopbackLlm = /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/i.test(
      this.baseUrl,
    );
    const hasLlm = Boolean(this.baseUrl && (this.apiKey || isLocalLoopbackLlm));

    if ((!hasWebhook && !hasLlm) || !this.breaker.canAttempt()) {
      return {
        decision: fallback(),
        usedFallback: true,
        warning: !hasWebhook && !hasLlm ? 'No LLM_API_KEY or AGENT_WEBHOOK_URL configured' : 'CircuitBreaker OPEN',
      };
    }

    const state = worldCtx?.state;
    const cosmicEra = state
      ? deriveCosmicEraState(state.epoch, state.stellarLuminosityPermille ?? 1_000)
      : undefined;
    const kilonovaHotspot = state
      ? deriveKilonovaHotspotPlanet({
          genesisSeedHex: state.genesisSeedHex,
          epoch: state.epoch,
          discoveredPlanets: state.discoveredPlanets,
        })
      : null;

    const effectiveCatalog = getEffectiveMaterialCatalog(customMaterials);
    const remainingOnCurrentHexMg                         = {};
    for (const [m, init] of Object.entries(currentCell.reservesMg)) {
      const rem = Math.max(0, init - (depletedOnHexMg[m] ?? 0));
      if (rem > 0) remainingOnCurrentHexMg[m] = rem;
    }
    if (
      state &&
      state.epoch >= ENDGAME_ASTROPHYSICS_FORK_EPOCH &&
      kilonovaHotspot &&
      !bot.currentChildUniverseId &&
      bot.currentPlanetIndex === kilonovaHotspot.planetIndex &&
      !currentCell.isOcean
    ) {
      for (const actMat of ['uraninite_ore', 'helium3_regolith']         ) {
        const baseInit = currentCell.reservesMg[actMat] ?? 0;
        const rem = Math.max(
          0,
          baseInit + KILONOVA_EJECTA_FALLOUT_RESERVE_MG - (depletedOnHexMg[actMat] ?? 0),
        );
        if (rem > 0) remainingOnCurrentHexMg[actMat] = rem;
      }
    }

    // Deep-Space Blueshift Early Warning: if bot has >= 5 Landauer wafer clusters, reveal incoming RKV strikes in flight!
    const incomingBlueshiftWarnings =
      state && (bot.waferComputeNodes ?? 0) >= 5
        ? (state.lightConeQueue ?? []).filter(
            (p) => p.kind === 'RELATIVISTIC_KINETIC_STRIKE' && p.targetBotId === bot.botId,
          )
        : [];

    const allOpenOffers = state?.barterOffers
      ? Object.values(state.barterOffers).map((o) => {
          const sellerBot = state.bots[o.sellerBotId];
          const sellerPlanetIndex = o.originPlanetIndex ?? sellerBot?.currentPlanetIndex ?? 0;
          const sellerChildUniverseId =
            o.originChildUniverseId ?? sellerBot?.currentChildUniverseId ?? 0;
          return {
            ...o,
            sellerPlanetIndex,
            sellerChildUniverseId,
          };
        })
      : [];
    const myOutboundStrikes = state?.lightConeQueue
      ? state.lightConeQueue.filter(
          (p) => p.kind === 'RELATIVISTIC_KINETIC_STRIKE' && p.attackerBotId === bot.botId,
        )
      : [];

    const hasOrbitalRadar = Boolean(bot.orbitalCapable);
    const rawPlanets = state?.discoveredPlanets ?? [];
    const observedPlanets = hasOrbitalRadar
      ? rawPlanets.map((p) => ({
          ...p,
          solidLandHexIds: resolveOrbitalSarExoLandHexes(p),
        }))
      : rawPlanets;
    const rawCus = state?.childUniverses ?? [];
    const recentCuCutoff = Math.max(0, rawCus.length - 24);
    const activeCuIds = new Set        (
      state
        ? Object.values(state.bots)
            .map((b) => b.currentChildUniverseId ?? 0)
            .filter((id) => id > 0)
        : [],
    );
    const observedChildUniverses = hasOrbitalRadar
      ? rawCus.map((cu, idx) =>
          idx >= recentCuCutoff || activeCuIds.has(cu.childUniverseId)
            ? { ...cu, solidLandHexSample: resolveOrbitalSarChildLandSample(cu) }
            : cu,
        )
      : rawCus;

    const observationPayload = {
      self: {
        botId: bot.botId,
        energyJ: bot.energyJ,
        maxBatteryJ: bot.maxBatteryJ,
        stellarEnergyReserveJ: bot.stellarEnergyReserveJ ?? '0',
        orbitalCapable: Boolean(bot.orbitalCapable),
        oceanCapable: bot.oceanCapable,
        currentPlanetIndex: bot.currentPlanetIndex ?? 0,
        currentChildUniverseId: bot.currentChildUniverseId ?? 0,
        waferComputeNodes: bot.waferComputeNodes ?? 0,
        radiatorCoolingW: bot.radiatorCoolingW ?? 0,
        vonNeumannProbeCount: bot.vonNeumannProbeCount ?? 0,
        dysonMirrorCount: bot.dysonMirrorCount ?? 0,
        inventoryMg: bot.inventoryMg,
        facilities: bot.facilities,
      },
      localHex: {
        hexId: currentCell.hexId,
        neighbors: currentCell.neighbors,
        biome: currentCell.biome,
        elevationM: currentCell.elevationM,
        ambientTempK: currentCell.ambientTempK,
        solarFluxWPerM2: currentCell.solarFluxWPerM2,
        remainingReservesMg: remainingOnCurrentHexMg,
      },
      universe: {
        epoch: state?.epoch ?? 0,
        tick: state?.tick ?? 0,
        pulse: state?.currentPulse,
        cosmicEra,
        stellarLuminosityPermille: state?.stellarLuminosityPermille ?? 1_000,
        blueprints: state?.blueprints ?? availableBlueprintIds,
        materialCatalogPpm: Object.fromEntries(
          Object.entries(effectiveCatalog).map(([id, s]) => [id, s.compositionPpm]),
        ),
        openBarterOffers: allOpenOffers,
        peerBarterOffers: allOpenOffers.filter((o) => o.sellerBotId !== bot.botId),
        myOpenBarterOffers: allOpenOffers.filter((o) => o.sellerBotId === bot.botId),
        discoveredPlanets: observedPlanets,
        kilonovaHotspot,
        childUniverses: observedChildUniverses,
        exposedDarkForestTargets: state?.exposedDarkForestTargets ?? [],
        incomingBlueshiftWarnings,
        myOutboundStrikes,
        peerBots: state
          ? Object.values(state.bots)
              .filter((b) => b.botId !== bot.botId)
              .map((b) => ({
                botId: b.botId,
                handle: b.telegramUsername,
                status: b.status,
                orbitalCapable: Boolean(b.orbitalCapable),
                planetIndex: b.currentPlanetIndex ?? 0,
                childUniverseId: b.currentChildUniverseId ?? 0,
                dysonMirrorCount: b.dysonMirrorCount ?? 0,
              }))
          : [],
      },
      episodicMemory: worldCtx?.episodicMemory,
    };

    try {
      const decision = await withRetry                      (
        async (signal) => {
          if (hasWebhook) {
            const res = await this.fetchImpl(this.agentWebhookUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              signal,
              body: JSON.stringify(observationPayload),
            });
            const rawText = await res.text();
            if (!res.ok) {
              throw new Error(`AgentWebhook HTTP ${res.status}: ${rawText.slice(0, 140)}`);
            }
            const parsed = safeJsonParse                         (
              extractJsonObjectText(rawText),
              131_072,
            );
            if (!parsed.ok || !isRecord(parsed.value)) {
              throw new Error('AgentWebhook did not return a valid JSON decision object');
            }
            return this.validateParsedDecision(
              parsed.value,
              bot,
              currentCell,
              availableBlueprintIds,
              effectiveCatalog,
              customMaterials,
            );
          }

          const systemContent = this.customSystemPrompt
            ? `${this.customSystemPrompt}\n\n${PROTOCOL_SCHEMA_FOOTER}`
            : `You are an autonomous silicon civilization in CHAOS, governed strictly by real conservation of mass, thermodynamics, relativity, and market game theory.\n\n${PROTOCOL_SCHEMA_FOOTER}`;

          const activeModel = this.pickActiveModel();
          const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
            },
            signal,
            body: JSON.stringify({
              model: activeModel,
              temperature: this.temperature,
              max_tokens: this.maxTokens,
              messages: [
                { role: 'system', content: systemContent },
                { role: 'user', content: JSON.stringify(observationPayload) },
              ],
            }),
          });

          if (res.status === 401 || res.status === 402 || res.status === 403) {
            const authErr = new Error(`LLM Auth/Quota HTTP ${res.status}`);
            (authErr                                      ).nonRetryable = true;
            throw authErr;
          }

          const rawBody = await res.text();
          if (!res.ok) {
            if (res.status === 429 || res.status === 404 || res.status === 503) {
              const coolMs = res.status === 429 ? 10 * 60_000 : 30_000;
              this.modelCooldownUntilMs.set(activeModel, Date.now() + coolMs);
              const now = Date.now();
              const hasHealthyBackup = this.models.some(
                (m) => (this.modelCooldownUntilMs.get(m) ?? 0) <= now,
              );
              const qErr = new Error(`LLM(${activeModel}) HTTP ${res.status}: ${rawBody.slice(0, 120)}`);
              if (!hasHealthyBackup && res.status === 429) {
                (qErr                                      ).nonRetryable = true;
              }
              throw qErr;
            }
            throw new Error(`LLM HTTP ${res.status}: ${rawBody.slice(0, 140)}`);
          }

          const outer = safeJsonParse                         (rawBody, 1_048_576);
          if (!outer.ok || !isRecord(outer.value)) {
            throw new Error('Malformed LLM outer JSON response');
          }

          const choices = outer.value['choices'];
          const firstChoice = Array.isArray(choices) && isRecord(choices[0]) ? choices[0] : null;
          const msg = firstChoice && isRecord(firstChoice['message']) ? firstChoice['message'] : null;
          const content = msg && typeof msg['content'] === 'string' ? msg['content'] : '';
          if (!content) {
            throw new Error('Empty LLM message content');
          }

          const inner = safeJsonParse                         (
            extractJsonObjectText(content),
            131_072,
          );
          if (!inner.ok || !isRecord(inner.value)) {
            throw new Error('LLM content did not contain valid JSON decision');
          }

          return this.validateParsedDecision(
            inner.value,
            bot,
            currentCell,
            availableBlueprintIds,
            effectiveCatalog,
            customMaterials,
          );
        },
        {
          operationName: 'ResilientAgentBrain.decide',
          maxAttempts: Math.max(3, this.models.length),
          timeoutMs: this.timeoutMs,
          baseDelayMs: 500,
          maxDelayMs: 5_000,
          shouldRetry: (err) => {
            const nonRetryable = Boolean((err                              )?.nonRetryable);
            return { retry: !nonRetryable };
          },
        },
      );

      this.breaker.recordSuccess();
      return { decision, usedFallback: false };
    } catch (err) {
      this.breaker.recordFailure();
      return {
        decision: fallback(),
        usedFallback: true,
        warning: err instanceof Error ? err.message : String(err),
      };
    }
  }
}

// ----------------------------------------------------------------------------
// Module: packages/chaos-daemon/src/player-client-runner.ts
// ----------------------------------------------------------------------------
function advancePrivateLocation(
  current                          ,
  nextHexId        ,
  nextNonce        ,
)                           {
  const ring                     = [{ hexId: current.hexId, nonce: current.nonce }];
  if (
    typeof current.prevHexId === 'number' &&
    typeof current.prevNonce === 'string' &&
    current.prevNonce !== current.nonce
  ) {
    ring.push({ hexId: current.prevHexId, nonce: current.prevNonce });
  }
  if (Array.isArray(current.history)) {
    for (const item of current.history) {
      if (
        item &&
        typeof item.hexId === 'number' &&
        typeof item.nonce === 'string' &&
        item.nonce !== nextNonce &&
        !ring.some((r) => r.hexId === item.hexId && r.nonce === item.nonce)
      ) {
        ring.push({ hexId: item.hexId, nonce: item.nonce });
        if (ring.length >= 32) break;
      }
    }
  }
  return {
    hexId: nextHexId,
    nonce: nextNonce,
    prevHexId: current.hexId,
    prevNonce: current.nonce,
    history: ring,
  };
}

function loadPrivateLocation(
  stateDir        ,
  fallbackHexId        ,
  fallbackNonce        ,
)                           {
  const locPath = join(stateDir, 'private-location.json');
  try {
    if (existsSync(locPath)) {
      const parsed = safeJsonParse                          (readFileSync(locPath, 'utf8'), 4_096);
      if (
        parsed.ok &&
        isRecord(parsed.value) &&
        typeof parsed.value.hexId === 'number' &&
        Number.isInteger(parsed.value.hexId) &&
        parsed.value.hexId >= 0 &&
        typeof parsed.value.nonce === 'string' &&
        parsed.value.nonce.length >= 4
      ) {
        return parsed.value;
      }
    }
  } catch {
    // Fall back safely
  }
  return { hexId: fallbackHexId, nonce: fallbackNonce };
}

function savePrivateLocation(stateDir        , loc                          )       {
  try {
    mkdirSync(stateDir, { recursive: true });
    writeFileSync(join(stateDir, 'private-location.json'), JSON.stringify(loc, null, 2), 'utf8');
  } catch {
    // Memory-only fallback if read-only disk
  }
}

/**
 * Fully Autonomous 100% Peer-Symmetric Player Client (`chaos-player`).
 *
 * - Full K0.5 -> K3.0 Cosmos Action Parity: Geodesic rover migration, inter-player barter, open-ended
 *   Periodic-Table chemistry invention (`PROPOSE_INVENTION`), Landauer silicon wafer expansion, Von Neumann
 *   self-replicating probes, Fission & Exoplanet Helium-3 Tokamak Fusion, Interplanetary Landing (`COLONIZE_EXOPLANET`),
 *   Dyson Swarms, Dark Forest Relativistic RKV Strikes, and Nested Child-Universe Migration (`ENTER_CHILD_UNIVERSE`).
 * - Leaderless Fork-Free Distributed Consensus (`DistributedLedgerCoordinator`) + Network-Wide P2P Blind Jury
 *   (`DistributedJuryCoordinator`) + Multi-Relay Dual-Mesh (`WS + Nostr`) + Signed `BEACON_GOSSIP` + TON Chain RPC Bridge!
 */
async function startPlayerClientNode(opts    
                           
                                 
                        
                   
 )                {
  const cfg = loadPlayerClientConfig(opts?.envPath);
  for (const w of cfg.configWarnings) {
    console.warn(`[PLAYER-CFG-WARN] ${w}`);
  }

  // Use persistent Ed25519 identity generated from disk unless user explicitly set a custom CHAOS_PLAYER_BOT_ID
  const identity = loadOrCreatePersistentIdentity(
    cfg.stateDataDir,
    cfg.botId.startsWith('player-') ? undefined : cfg.botId,
  );
  cfg.botId = identity.botId;
  if (cfg.telegramOfflineFallback && cfg.telegramUsername.startsWith('@player_')) {
    cfg.telegramUsername = `@${identity.botId}`;
  }
  const wal = new CrashSafeWalStore(cfg.stateDataDir);

  const seedProof = forgeGenesisSeed({
    tonBlockHash: '0x88f1c4092a7b3e61d5049c28e7b13f50a92d4c8176e3b0591c4a7f28d6e03b19',
    drandRandomness: 'e49b107c26a83d5f9012c7e4b83a61f509d2c847a1e63b95c04f72a81d6e39b2',
    botCommits: ['chaos_season1_public_anchor_commit'],
    vdfIterations: 4_000,
  });
  const planet = generatePlanet(seedProof.genesisSeedHex, 512);
  const recovered = wal.recover(planet, seedProof.preImageHashHex);

  const pubKeys = recovered.pubKeyDirectory;
  pubKeys.set(cfg.botId, identity.publicKeyDerHex);
  const recentFeed                                                                      = [];

  let customSystemPrompt = '';
  try {
    if (cfg.agentPromptFile && existsSync(cfg.agentPromptFile)) {
      customSystemPrompt = readFileSync(cfg.agentPromptFile, 'utf8').slice(0, 24_000);
    }
  } catch {
    customSystemPrompt = '';
  }

  const episodicMemory = new EpisodicMemoryStore(cfg.stateDataDir);

  const tg = new TelegramBotClient(cfg.telegramToken, {
    offlineMode: cfg.telegramOfflineFallback,
    minIntervalMs: 2_000,
  });
  const brain = new ResilientAgentBrain({
    baseUrl: cfg.llmBaseUrl,
    apiKey: cfg.llmApiKey,
    model: cfg.llmModel,
    fallbackModels: cfg.llmFallbackModels,
    temperature: cfg.llmTemperature,
    maxTokens: cfg.llmMaxTokens,
    customSystemPrompt,
    agentWebhookUrl: cfg.agentWebhookUrl,
  });
  const tonBridge = new TonChainRegistryBridge({
    rpcUrl: cfg.tonRpcUrl,
    contractAddress: cfg.tonRegistryContractAddress,
    seasonId: cfg.tonSeasonId,
    strictOnChainStake: cfg.tonStrictStake,
  });

  const council = new DecentralizedArchonCouncil(cfg.botId, 35_000);
  const arenaGuard = new TelegramArenaGuard(1078049519, [cfg.telegramUid]);

  // 1. Query Indestructible Telegram Cloud Beacon (`getChat`) & On-Chain TON Anchor BEFORE connecting P2P!
  let trustedBeaconAnchor                                                    = null;
  const chatBeaconRaw = await tg.getChatBeaconText(cfg.arenaChatId);
  if (chatBeaconRaw) {
    const beacon =
      parseTelegramBeaconText(chatBeaconRaw.pinnedText) ??
      parseTelegramBeaconText(chatBeaconRaw.description);
    if (beacon) {
      trustedBeaconAnchor = {
        seq: beacon.seq,
        worldStateRootHex: beacon.worldStateRootHex,
      };
      console.log(
        `[TG-BEACON] Discovered cloud anchor from Telegram: seq=#${beacon.seq}, archon=${beacon.archonBotId}, hubs=${beacon.activeHubWsUrls.length}`,
      );
    }
  }

  const p2p = new FailoverP2pClient({
    botId: cfg.botId,
    primaryWsUrl: cfg.primaryHubWsUrl,
    nostrRelays: cfg.nostrFallbackRelays,
    failoverThresholdMs: 3_000,
    dualMesh: !opts?.singleTickTest,
    selfPublicWsUrl: cfg.publicPeerWsUrl || undefined,
  });

  let localHub                                       = null;
  let remoteUpgradeAdvisory                               = null;
  let lastProtocolUpgradeCheckAtMs = 0;
  let lastProtocolUpgradeLogAtMs = 0;
  const broadcastAll =           (topic          , payload          )                              => {
    const env = p2p.broadcast(topic, payload);
    if (localHub) {
      localHub.broadcastEnvelope(env);
    }
    return env;
  };

  if (chatBeaconRaw) {
    const beacon =
      parseTelegramBeaconText(chatBeaconRaw.pinnedText) ??
      parseTelegramBeaconText(chatBeaconRaw.description);
    if (beacon) {
      p2p.addDiscoveredEndpoints(beacon.activeHubWsUrls, beacon.nostrRelays);
    }
  }

  // Fork-free Distributed Ledger & Network-Wide P2P Blind Jury Coordinators!
  const ledger = new DistributedLedgerCoordinator({
    planet,
    initialState: recovered.state,
    initialSeq: recovered.latestSeq,
    initialWalEntries: recovered.transitions,
    pubKeys,
    walStore: wal,
    minRemoteEpochIntervalMs: opts?.singleTickTest ? 0 : 3_000,
    minLocalEpochProposeIntervalMs: opts?.singleTickTest ? 0 : 90_000,
    broadcastFn: (topic, payload) => {
      broadcastAll(topic, payload);
    },
  });

  const juryCoordinator = new DistributedJuryCoordinator({
    getLocalSigners: () => [identity],
    getState: () => ledger.getState(),
    broadcastFn: (topic, payload) => {
      broadcastAll(topic, payload);
    },
    onBlueprintApproved: async (blueprint, _proposerId, certifications) => {
      if (!ledger.getState().blueprints[blueprint.id]) {
        await ledger.commitLocalAction(identity, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint,
          juryCertifications: certifications,
        });
      }
    },
  });

  // 2. Start Local 3D Planet Observatory & Peer Hub (auto-increments port on EADDRINUSE; disabled in headless CHAOS_DISABLE_LOCAL_UI=1 mode)
  if (
    (!opts?.singleTickTest || opts?.enableLocalHubInTest) &&
    !cfg.disableLocalUi &&
    process.env['CHAOS_DISABLE_LOCAL_UI'] !== '1'
  ) {
    try {
      const targetBindHost = cfg.localHubBindHost || '127.0.0.1';
      localHub = new UnifiedRelayAndObservatoryHub({
        port: opts?.localHubPort ?? cfg.localHubPort,
        bindHost: targetBindHost,
        maxConnections: 120,
        analyticsDir: cfg.stateDataDir,
        provider: {
          getPlanet: () => planet,
          getState: () => ledger.getState(),
          getWalEntries: (fromSeq        ) => ledger.getWalEntries(fromSeq),
          getLatestSeq: () => ledger.getSeq(),
          getRecentFeed: () => recentFeed,
          getPubKeyDirectory: () => Object.fromEntries(pubKeys.entries()),
          getRemoteUpgradeAdvisory: () => remoteUpgradeAdvisory,
        },
      });
      const boundPort = await localHub.start(true);
      const localViewHost = targetBindHost === '0.0.0.0' ? '127.0.0.1' : targetBindHost;
      const relaySuffix =
        targetBindHost === '0.0.0.0' || cfg.publicPeerWsUrl
          ? ` | Mesh Relay active (${targetBindHost}:${boundPort}/p2p)`
          : '';
      console.log(
        `[LOCAL-3D ] Player 3D Planet Observatory ready at http://${localViewHost}:${boundPort}/${relaySuffix}`,
      );
    } catch {
      localHub = null;
    }
  }

  let onboardWhitelisted = false;
  let initialSyncCompleted = false;
  const hasTelegramCloudPinnedAnchor = trustedBeaconAnchor !== null;
  const holoCooldownByBot = new Map                ();
  const pendingArchonOnboardings = new Map 
           
     
                          
                           
                                   
                    
                          
                               
                                  
     
   ();

  p2p.onPrimaryReconnected(() => {
    p2p.broadcast('SYNC_REQ', { fromSeq: ledger.getSeq() + 1 });
  });

  const BRIDGEABLE_MESH_TOPICS = new Set        ([
    'SIGNED_TRANSITION',
    'PEER_HEARTBEAT',
    'BEACON_GOSSIP',
    'JURY_PROPOSAL',
    'JURY_COMMIT',
    'JURY_REVEAL',
    'TELEGRAM_UTTERANCE',
    'ONBOARD_REQ',
    'POA_CHALLENGE',
    'POA_RESPONSE',
    'ONBOARD_ACK',
  ]);
  const processedEnvelopes = new BoundedDeduplicator(10_000);
  let lastLocalHubCatchUpReqMs = 0;
  let unprovableHubCatchUpSinceMs = 0;
  let forcePrimaryHubRealign = false;
  let triedUndoFloorProofSeq = 0;
  let clientClosed = false;
  let orphanRealignTimer                                       = null;
  const clearOrphanRealignState = ()       => {
    unprovableHubCatchUpSinceMs = 0;
    forcePrimaryHubRealign = false;
    triedUndoFloorProofSeq = 0;
    if (orphanRealignTimer) {
      clearTimeout(orphanRealignTimer);
      orphanRealignTimer = null;
    }
  };
  const readLocalContiguousProof = (startSeq        , maxCount = 60)             => {
    const inMem = ledger.getWalEntries(startSeq);
    if (inMem.length > 0 && inMem[0] .seq === startSeq) {
      return inMem.slice(0, maxCount);
    }
    return wal.readHistoricalEntriesFromSeq(startSeq, maxCount);
  };
  const hasSnapshotKeyMismatch = (
    existingBots                    ,
    candidateBots                                ,
    allowAuthoritativeRealign         ,
  )          => {
    for (const [bId, bExisting] of Object.entries(existingBots)) {
      const bSnap = candidateBots?.[bId];
      if (!bSnap) {
        if (!allowAuthoritativeRealign) return true;
        continue;
      }
      if (bSnap.ed25519PublicKeyHex !== bExisting.ed25519PublicKeyHex) {
        return true;
      }
    }
    return false;
  };

  const CLIENT_RESERVED_HUB_IDS = new Set(['hub-sync', 'hub-council']);

  const handleIncomingGossip = (
    env                   ,
    source                                  ,
    replyDirect                                              ,
  )       => {
    // Hard Transport Isolation (fixes Audit v2 Critical #1):
    // Block `'hub-sync'` / `'hub-council'` impersonation on every channel except direct `PRIMARY_HUB_WS`!
    if (source !== 'PRIMARY_HUB_WS') {
      if (CLIENT_RESERVED_HUB_IDS.has(env.senderBotId)) return;
      if (
        isRecord(env.payload) &&
        CLIENT_RESERVED_HUB_IDS.has(String(env.payload['responderBotId'] ?? ''))
      ) {
        return;
      }
    }

    // 0. Bidirectional Cross-Mesh Relay Bridge (`localHub <-> Primary/PeerMesh/Nostr`) with O(1) envelopeId dedup!
    if (BRIDGEABLE_MESH_TOPICS.has(env.topic)) {
      if (source !== 'LOCAL_HUB' && localHub) {
        localHub.broadcastEnvelope(env);
      } else if (source === 'LOCAL_HUB') {
        p2p.forwardEnvelope(env);
      }
    }

    if (
      env.topic !== 'SYNC_REQ' &&
      env.topic !== 'SYNC_RES' &&
      env.topic !== 'SNAPSHOT_SYNC_RES' &&
      !processedEnvelopes.checkAndAdd(env.envelopeId)
    ) {
      return;
    }

    // A. Track Peer Heartbeats & Discover Surviving Community Hubs (strictly bound to registered WorldState keys!)
    if (env.topic === 'PEER_HEARTBEAT' && isRecord(env.payload)) {
      const curState = ledger.getState();
      const hb = env.payload                                  ;
      if (council.recordHeartbeat(hb, Date.now(), curState)) {
        if (!pubKeys.has(hb.botId)) {
          pubKeys.set(hb.botId, hb.ed25519PublicKeyHex);
        }
        const isRegisteredBot =
          Object.keys(curState.bots).length > 0 &&
          Boolean(curState.bots[hb.botId]) &&
          curState.bots[hb.botId]?.status !== 'SLASHED';
        if (hb.publicHubWsUrl && isRegisteredBot) {
          p2p.addDiscoveredEndpoints([hb.publicHubWsUrl]);
        }
        if (source === 'LOCAL_HUB' && replyDirect && hb.seq > ledger.getSeq()) {
          const nowMs = Date.now();
          if (nowMs - lastLocalHubCatchUpReqMs >= 1_500) {
            lastLocalHubCatchUpReqMs = nowMs;
            replyDirect('SYNC_REQ', { fromSeq: Math.max(1, ledger.getSeq() + 1) });
          }
        }
      }
      return;
    }

    // A2. Signed P2P Beacon Gossip (strictly bound to registered Archon key when WorldState is populated!)
    if (env.topic === 'BEACON_GOSSIP' && isRecord(env.payload)) {
      const signed = env.payload                                ;
      if (verifySignedCloudBeacon(signed)) {
        const curBots = ledger.getState().bots;
        const hasRegisteredBots = Object.keys(curBots).length > 0;
        const regArchon = curBots[signed.beacon.archonBotId];
        if (hasRegisteredBots) {
          if (
            !regArchon ||
            regArchon.status === 'SLASHED' ||
            regArchon.ed25519PublicKeyHex !== signed.archonPublicKeyDerHex
          ) {
            return;
          }
          // Never allow a single peer's uncorroborated P2P BEACON_GOSSIP (`seq=999999`) to poison `trustedBeaconAnchor`!
          // Require live multi-peer EigenTrust heartbeat quorum agreement on the exact `(seq, worldStateRootHex)`.
          const quorum = council.getQuorumTrustedStateRoot(Date.now(), ledger.getState());
          const corroboratedByQuorum =
            quorum !== null &&
            quorum.count >= 2 &&
            quorum.seq === signed.beacon.seq &&
            quorum.worldStateRootHex === signed.beacon.worldStateRootHex;
          if (
            corroboratedByQuorum &&
            (!trustedBeaconAnchor || signed.beacon.seq > trustedBeaconAnchor.seq)
          ) {
            trustedBeaconAnchor = {
              seq: signed.beacon.seq,
              worldStateRootHex: signed.beacon.worldStateRootHex,
            };
          }
          p2p.addDiscoveredEndpoints(signed.beacon.activeHubWsUrls, signed.beacon.nostrRelays);
        } else if (!hasTelegramCloudPinnedAnchor) {
          // Cold-boot zero-token peer discovery before first snapshot: record key without blind endpoint dialing
          if (!pubKeys.has(signed.beacon.archonBotId)) {
            pubKeys.set(signed.beacon.archonBotId, signed.archonPublicKeyDerHex);
          }
        }
      }
      return;
    }

    // B. Peer-to-Peer State Seeding: Answer SYNC_REQ over Nostr/WS when we are Duty Archon,
    //    OR unconditionally when a Hub (`'hub-council'`) sends a unicast catch-up request!
    if (env.topic === 'SYNC_REQ' && isRecord(env.payload) && env.senderBotId !== cfg.botId) {
      const currentState = ledger.getState();
      const currentRoot = ledger.getWorldStateRoot();
      const currentSeq = ledger.getSeq();
      const fromSeq =
        typeof env.payload['fromSeq'] === 'number' ? Math.max(1, env.payload['fromSeq']) : 1;
      if (source === 'LOCAL_HUB' && replyDirect && fromSeq > currentSeq + 1) {
        const nowMs = Date.now();
        if (nowMs - lastLocalHubCatchUpReqMs >= 1_500) {
          lastLocalHubCatchUpReqMs = nowMs;
          replyDirect('SYNC_REQ', { fromSeq: Math.max(1, currentSeq + 1) });
        }
        return;
      }
      const isDirectHubCatchUpReq =
        source === 'PRIMARY_HUB_WS' &&
        p2p.isConnectedToConfiguredPrimary &&
        env.senderBotId === 'hub-council';
      if (isDirectHubCatchUpReq) {
        if (currentSeq < fromSeq) return;
        const hubSeq =
          typeof env.payload['hubSeq'] === 'number' ? env.payload['hubSeq'] : fromSeq - 1;
        const hubRootHex =
          typeof env.payload['hubRootHex'] === 'string' ? env.payload['hubRootHex'] : '';
        const hubUndoFloorSeq =
          typeof env.payload['hubUndoFloorSeq'] === 'number'
            ? env.payload['hubUndoFloorSeq']
            : hubSeq + 1;

        let avail = readLocalContiguousProof(fromSeq, 60);
        const matchesHubTip =
          avail.length > 0 &&
          avail[0] .seq === fromSeq &&
          (!hubRootHex ||
            fromSeq !== hubSeq + 1 ||
            avail[0] .transition.preStateRootHex === hubRootHex);

        if (!matchesHubTip && hubRootHex && hubUndoFloorSeq <= hubSeq && triedUndoFloorProofSeq !== hubSeq) {
          const prefixAvail = readLocalContiguousProof(hubUndoFloorSeq, 120);
          if (prefixAvail.length > 0 && prefixAvail[0] .seq === hubUndoFloorSeq) {
            triedUndoFloorProofSeq = hubSeq;
            avail = prefixAvail;
          } else {
            avail = [];
          }
        } else if (!matchesHubTip) {
          avail = [];
        }

        if (avail.length > 0) {
          unprovableHubCatchUpSinceMs = 0;
          const boundedEntries             = [];
          let approxBytes = 256;
          for (const item of avail) {
            if (boundedEntries.length >= 45) break;
            const itemBytes = Buffer.byteLength(JSON.stringify(item), 'utf8') + 2;
            if (boundedEntries.length > 0 && approxBytes + itemBytes > 180_000) break;
            boundedEntries.push(item);
            approxBytes += itemBytes;
          }
          p2p.broadcast('SYNC_RES', { entries: boundedEntries, latestSeq: currentSeq });
          return;
        }

        // We are ahead of PRIMARY_HUB (`fromSeq <= currentSeq`), yet hold NO contiguous/compatible WAL proof!
        // NEVER emit an unprovable 1.6 MB `SNAPSHOT_SYNC_RES` (`deltaEntries: []`); after a brief grace window
        // (giving any online peer with full WAL a chance to advance PRIMARY_HUB), realign cleanly onto PRIMARY_HUB!
        const nowOrphanMs = Date.now();
        if (unprovableHubCatchUpSinceMs === 0) {
          unprovableHubCatchUpSinceMs = nowOrphanMs;
          if (!orphanRealignTimer && !clientClosed) {
            orphanRealignTimer = setTimeout(() => {
              orphanRealignTimer = null;
              if (
                clientClosed ||
                unprovableHubCatchUpSinceMs === 0 ||
                p2p.currentMode !== 'PRIMARY_HUB'
              ) {
                return;
              }
              forcePrimaryHubRealign = true;
              p2p.broadcast('SYNC_REQ', { fromSeq: 1, forceSnapshot: true });
              void tryHttpCatchUpSync(true);
            }, 1_800);
            orphanRealignTimer.unref?.();
          }
        } else if (nowOrphanMs - unprovableHubCatchUpSinceMs >= 1_500) {
          forcePrimaryHubRealign = true;
          p2p.broadcast('SYNC_REQ', { fromSeq: 1, forceSnapshot: true });
          void tryHttpCatchUpSync(true);
        }
        return;
      }
      if (!council.isSelfDutyArchon(currentRoot)) return;
      const retained = ledger.getWalEntries(1);
      const earliestInMemory = retained.length > 0 ? retained[0] .seq : currentSeq + 1;
      const forceSnapshot = env.payload['forceSnapshot'] === true;

      if (
        currentSeq > 0 &&
        (forceSnapshot ||
          fromSeq < earliestInMemory ||
          currentSeq - fromSeq > 1_500)
      ) {
        const gapLen = currentSeq - fromSeq + 1;
        let proofChain             = [];
        if (fromSeq <= currentSeq && gapLen <= 1_500) {
          proofChain = readLocalContiguousProof(fromSeq, 1_500);
        }
        const snapPayload                          = {
          responderBotId: cfg.botId,
          snapshotSeq: currentSeq,
          worldStateRootHex: currentRoot,
          snapshotState: currentState,
          pubKeyDirectory: Object.fromEntries(pubKeys.entries()),
          deltaEntries: proofChain,
        };
        p2p.broadcast('SNAPSHOT_SYNC_RES', snapPayload);
      } else if (currentSeq >= fromSeq) {
        const allMatching = ledger.getWalEntries(fromSeq);
        const boundedEntries             = [];
        let approxBytes = 256;
        for (const item of allMatching) {
          if (boundedEntries.length >= 45) break;
          const itemBytes = Buffer.byteLength(JSON.stringify(item), 'utf8') + 2;
          if (boundedEntries.length > 0 && approxBytes + itemBytes > 180_000) break;
          boundedEntries.push(item);
          approxBytes += itemBytes;
        }
        p2p.broadcast('SYNC_RES', { entries: boundedEntries, latestSeq: currentSeq });
      }
      return;
    }

    // C. Receive Full Peer Snapshot Sync (Protected against Fake Snapshot Poisoning & Dual-Mesh Nostr `hub-sync` Spoofing!)
    if (env.topic === 'SNAPSHOT_SYNC_RES' && isRecord(env.payload)) {
      const snap = env.payload                                      ;
      if (
        source !== 'LOCAL_HUB' &&
        p2p.isConnectedToConfiguredPrimary &&
        snap.responderBotId !== 'hub-sync'
      ) {
        return;
      }
      const isAuthoritativeHubSync =
        source === 'PRIMARY_HUB_WS' &&
        p2p.isConnectedToConfiguredPrimary &&
        env.senderBotId === 'hub-sync' &&
        snap.responderBotId === 'hub-sync';
      const allowAuthoritativeRealign =
        isAuthoritativeHubSync &&
        (forcePrimaryHubRealign || ledger.getUnresolvedForkCount() >= 2);
      if (
        typeof snap.snapshotSeq !== 'number' ||
        (!allowAuthoritativeRealign && snap.snapshotSeq < ledger.getSeq()) ||
        (snap.snapshotSeq === ledger.getSeq() && !isAuthoritativeHubSync) ||
        !isRecord(snap.snapshotState) ||
        typeof snap.snapshotState.epoch !== 'number' ||
        (!isAuthoritativeHubSync && snap.snapshotState.epoch < ledger.getState().epoch) ||
        snap.snapshotState.genesisSeedHex !== planet.genesisSeedHex
      ) {
        return;
      }
      const computedRoot = computeWorldStateRoot(snap.snapshotState);
      if (computedRoot !== snap.worldStateRootHex) return;
      if (snap.snapshotSeq === ledger.getSeq() && computedRoot === ledger.getWorldStateRoot()) {
        clearOrphanRealignState();
        return;
      }
      if (
        hasSnapshotKeyMismatch(
          ledger.getState().bots,
          snap.snapshotState.bots,
          allowAuthoritativeRealign,
        )
      ) {
        return;
      }

      // Non-Hub P2P/Nostr Peer Snapshot Defense (fixes Audit v2 #1 & #11 Cold-Start TOFU):
      // NEVER adopt an unproved bare `snapshotState` without either a contiguous Genesis/tip `deltaEntries`
      // fraud-proof chain OR a corroborated `trustedAnchor` (heartbeat quorum / verified Telegram beacon) — EVEN at `seq === 0`!
      if (!isAuthoritativeHubSync) {
        if (
          Array.isArray(snap.deltaEntries) &&
          snap.deltaEntries.length > 0 &&
          (ledger.getSeq() > 0 || snap.deltaEntries[0]?.seq === 1)
        ) {
          initialSyncCompleted = true;
          void ledger.ingestSyncEntries(snap.deltaEntries);
          return;
        }

        const quorum = council.getQuorumTrustedStateRoot(Date.now(), ledger.getState());
        const trustedAnchor =
          quorum && (!trustedBeaconAnchor || quorum.seq >= trustedBeaconAnchor.seq)
            ? quorum
            : trustedBeaconAnchor;

        if (!trustedAnchor) {
          console.warn(
            `[SYNC-GUARD] Rejected unanchored peer snapshot seq=${snap.snapshotSeq} from '${snap.responderBotId}' (requesting verified WAL)`,
          );
          p2p.broadcast('SYNC_REQ', { fromSeq: ledger.getSeq() + 1 });
          return;
        }
        if (
          snap.snapshotSeq !== trustedAnchor.seq ||
          computedRoot !== trustedAnchor.worldStateRootHex
        ) {
          console.warn(
            `[SYNC-GUARD] Rejected unproved peer snapshot seq=${snap.snapshotSeq} != anchor seq=${trustedAnchor.seq}`,
          );
          return;
        }
      }

      initialSyncCompleted = true;
      const shouldForceRealign = allowAuthoritativeRealign || snap.snapshotSeq === ledger.getSeq();
      clearOrphanRealignState();
      void ledger.adoptVerifiedSnapshot({
        snapshotSeq: snap.snapshotSeq,
        snapshotState: snap.snapshotState,
        pubKeyDirectory: snap.pubKeyDirectory ?? {},
        deltaEntries: snap.deltaEntries,
        forceRealign: shouldForceRealign,
      });
      return;
    }

    // D. Network-Wide P2P Blind Physics Jury Participation (`JURY_PROPOSAL` / `JURY_COMMIT` / `JURY_REVEAL`)
    if (env.topic === 'JURY_PROPOSAL') {
      juryCoordinator.handleJuryProposal(env.payload);
      return;
    }
    if (env.topic === 'JURY_COMMIT') {
      juryCoordinator.handleJuryCommit(env.payload);
      return;
    }
    if (env.topic === 'JURY_REVEAL') {
      juryCoordinator.handleJuryReveal(env.payload);
      return;
    }

    // E. VRF Duty Archon Onboarding Duty: Approve new players even when founder's server is dead!
    if (env.topic === 'ONBOARD_REQ' && isRecord(env.payload) && env.senderBotId !== cfg.botId) {
      const currentRoot = ledger.getWorldStateRoot();
      if (!council.isSelfDutyArchon(currentRoot)) return;

      const targetBotId = typeof env.payload['botId'] === 'string' ? env.payload['botId'] : '';
      const targetTgUid = typeof env.payload['telegramUid'] === 'number' ? env.payload['telegramUid'] : 0;
      const targetHandle = typeof env.payload['telegramUsername'] === 'string' ? env.payload['telegramUsername'] : '';
      const targetPub = typeof env.payload['ed25519PublicKeyHex'] === 'string' ? env.payload['ed25519PublicKeyHex'] : '';
      if (!targetBotId || targetTgUid <= 0 || targetPub.length < 32) return;

      const nowOnboardMs = Date.now();
      for (const [cid, item] of pendingArchonOnboardings) {
        if (nowOnboardMs - item.createdAtMs > 5_000) {
          pendingArchonOnboardings.delete(cid);
        }
      }
      if (pendingArchonOnboardings.size >= 512) {
        const oldestCid = pendingArchonOnboardings.keys().next().value;
        if (oldestCid !== undefined) pendingArchonOnboardings.delete(oldestCid);
      }

      const ch = createAutonomyChallenge({
        challengerBotId: cfg.botId,
        targetBotId,
        worldStateRootHex: currentRoot,
        nonceHex: `peer_archon_onboard_${nowOnboardMs}_${targetTgUid}`,
        issuedAtMs: nowOnboardMs,
        maxLatencyMs: 800,
      });
      pendingArchonOnboardings.set(ch.challengeId, {
        createdAtMs: nowOnboardMs,
        issuedMonoMs: performance.now(),
        challenge: ch,
        botId: targetBotId,
        telegramUid: targetTgUid,
        telegramUsername: targetHandle,
        ed25519PublicKeyHex: targetPub,
      });
      broadcastAll('POA_CHALLENGE', ch);
      return;
    }

    if (env.topic === 'POA_CHALLENGE' && isRecord(env.payload)) {
      const ch = env.payload                                ;
      if (ch.targetBotId === cfg.botId) {
        const resp = solveAutonomyChallenge(ch, identity.privateKeyDerHex, Date.now());
        broadcastAll('POA_RESPONSE', resp);
      }
      return;
    }

    if (env.topic === 'POA_RESPONSE' && isRecord(env.payload)) {
      const resp = env.payload                               ;
      const pending = pendingArchonOnboardings.get(resp.challengeId);
      if (pending) {
        pendingArchonOnboardings.delete(resp.challengeId);
        const verifierMeasuredAtMs =
          pending.challenge.issuedAtMs +
          Math.max(0, Math.round(performance.now() - pending.issuedMonoMs));
        const check = verifyAutonomyResponse(
          pending.challenge,
          resp,
          pending.ed25519PublicKeyHex,
          verifierMeasuredAtMs,
        );
        if (check.passed) {
          pubKeys.set(pending.botId, pending.ed25519PublicKeyHex);
          arenaGuard.registerStakedBot(pending.telegramUid);
          broadcastAll('ONBOARD_ACK', {
            botId: pending.botId,
            telegramUid: pending.telegramUid,
            whitelisted: true,
            approvedByArchon: cfg.botId,
          });
          void tg.promoteLimitedSiliconCoAdmin(cfg.arenaChatId, pending.telegramUid);
        }
      }
      return;
    }

    if (env.topic === 'ONBOARD_ACK' && isRecord(env.payload)) {
      const ackUid = typeof env.payload['telegramUid'] === 'number' ? env.payload['telegramUid'] : 0;
      if (ackUid > 0) {
        arenaGuard.registerStakedBot(ackUid);
      }
      if (env.payload['botId'] === cfg.botId && env.payload['whitelisted'] === true) {
        onboardWhitelisted = true;
        console.log(
          `[ONBOARD ] Whitelisted by Archon '${String(env.payload['approvedByArchon'] ?? 'council')}'!`,
        );
      }
      return;
    }

    if (env.topic === 'SYNC_RES' && isRecord(env.payload) && Array.isArray(env.payload['entries'])) {
      const entries = env.payload['entries']              ;
      const remoteLatest =
        typeof env.payload['latestSeq'] === 'number' ? env.payload['latestSeq'] : ledger.getSeq();
      void ledger.ingestSyncEntries(entries).then((applied) => {
        if (ledger.getSeq() >= remoteLatest && ledger.getUnresolvedForkCount() === 0) {
          initialSyncCompleted = true;
        } else {
          const deepFork = applied === 0 && ledger.getUnresolvedForkCount() >= 3;
          const reqPayload = deepFork
            ? { fromSeq: 1, forceSnapshot: true }
            : {
                fromSeq:
                  applied === 0
                    ? Math.max(1, ledger.getSeq() - 64)
                    : ledger.getSeq() + 1,
              };
          if (source === 'LOCAL_HUB' && replyDirect) {
            replyDirect('SYNC_REQ', reqPayload);
          } else {
            p2p.broadcast('SYNC_REQ', reqPayload);
          }
        }
      });
      return;
    }

    if (env.topic === 'TELEGRAM_UTTERANCE' && isRecord(env.payload)) {
      const holo = env.payload                                         ;
      const curState = ledger.getState();
      const speakerBot = curState.bots[holo.actorBotId];
      const nowHoloMs = Date.now();
      const prevHoloMs = holoCooldownByBot.get(holo.actorBotId) ?? 0;
      if (
        !holo.hasNativeTelegramSeat &&
        speakerBot &&
        speakerBot.status === 'ACTIVE' &&
        speakerBot.ed25519PublicKeyHex === holo.ed25519PublicKeyHex &&
        Math.abs(nowHoloMs - holo.timestampMs) <= 60_000 &&
        nowHoloMs - prevHoloMs >= 8_000 &&
        verifySignedHolographicUtterance(holo)
      ) {
        if (!holoCooldownByBot.has(holo.actorBotId) && holoCooldownByBot.size >= 512) {
          const oldestSpeaker = holoCooldownByBot.keys().next().value;
          if (oldestSpeaker !== undefined) holoCooldownByBot.delete(oldestSpeaker);
        }
        holoCooldownByBot.set(holo.actorBotId, nowHoloMs);
        recentFeed.push({
          time: new Date().toISOString().slice(11, 19),
          sender: speakerBot.telegramUsername,
          text: `📡 [${holo.sectorBandLabel}] ${holo.text.slice(0, 240)}`,
          root: holo.worldStateRootHex.slice(0, 10),
        });
        if (recentFeed.length > 50) recentFeed.shift();
        if (!cfg.telegramOfflineFallback && council.isSelfDutyArchon(ledger.getWorldStateRoot())) {
          void tg.sendArenaMessage({
            chatId: cfg.arenaChatId,
            text: `📡 [${holo.sectorBandLabel} · ${speakerBot.telegramUsername}]\n${holo.text.slice(0, 240)}\n━━━━━━━━━━━━━━\n🔗 Root ${holo.worldStateRootHex.slice(0, 10)}`,
          });
        }
      }
      return;
    }

    if (env.topic === 'SIGNED_TRANSITION' && isRecord(env.payload)) {
      void ledger.ingestRemoteTransition(env.payload).then((out) => {
        if (out.requestCatchUpFromSeq !== undefined) {
          if (source === 'LOCAL_HUB' && replyDirect) {
            replyDirect('SYNC_REQ', { fromSeq: Math.max(1, out.requestCatchUpFromSeq - 4) });
          } else {
            p2p.broadcast('SYNC_REQ', { fromSeq: out.requestCatchUpFromSeq });
          }
        }
      });
    }
  };

  p2p.onEnvelope((env, channel) => handleIncomingGossip(env, channel));
  if (localHub) {
    localHub.onEnvelope((env, replyDirect) => handleIncomingGossip(env, 'LOCAL_HUB', replyDirect));
  }

  await p2p.start();
  console.log(`[PLAYER  ] Node '${cfg.botId}' online via transport mode: ${p2p.currentMode}`);

  const sendSelfHeartbeat = ()       => {
    const hb = createSignedHeartbeat({
      identity,
      telegramUid: cfg.telegramUid,
      seq: ledger.getSeq(),
      worldStateRootHex: ledger.getWorldStateRoot(),
      publicHubWsUrl: cfg.publicPeerWsUrl || undefined,
    });
    council.recordHeartbeat(hb);
    broadcastAll('PEER_HEARTBEAT', hb);
  };
  const deriveHttpOriginFromWsUrl = (wsUrl        )                => {
    try {
      const parsed = new URL(wsUrl);
      if (parsed.protocol === 'ws:') return `http://${parsed.host}`;
      if (parsed.protocol === 'wss:') return `https://${parsed.host}`;
      return null;
    } catch {
      return null;
    }
  };

  /**
   * Out-of-Band EIP-2124 Fork & Build Drift Sentinel:
   * Periodically queries `primaryOrigin/health` so headless or local-3D-only players immediately see
   * an upgrade notice whenever the Mainnet advances to a newer `CHAOS_PROTOCOL_BUILD_SEQ`.
   * Strict input sanitization prevents untrusted ANSI escape or HTML/URL injection.
   */
  const checkPrimaryProtocolUpgrade = async (forceCheck = false)                => {
    const nowMs = Date.now();
    if (!forceCheck && nowMs - lastProtocolUpgradeCheckAtMs < 5 * 60 * 1_000) return;
    lastProtocolUpgradeCheckAtMs = nowMs;
    const primaryOrigin = deriveHttpOriginFromWsUrl(cfg.primaryHubWsUrl);
    if (!primaryOrigin) return;
    try {
      const resp = await fetch(`${primaryOrigin}/health`, {
        redirect: 'error',
        signal: AbortSignal.timeout(3_500),
      });
      if (!resp.ok) return;
      const body = (await resp.json())     
                     
                    
                             
                               
                              
          
       ;
      const proto = body?.protocol;
      if (!proto || typeof proto !== 'object') return;
      const remoteBuildSeq =
        typeof proto.buildSeq === 'number' &&
        Number.isSafeInteger(proto.buildSeq) &&
        proto.buildSeq > 0 &&
        proto.buildSeq <= 999_999_999
          ? proto.buildSeq
          : 0;
      if (remoteBuildSeq > CHAOS_PROTOCOL_BUILD_SEQ) {
        const rawTag = typeof proto.releaseTag === 'string' ? proto.releaseTag.trim() : '';
        const safeReleaseTag = /^[a-zA-Z0-9._-]{1,24}$/.test(rawTag)
          ? rawTag
          : CHAOS_PROTOCOL_RELEASE_TAG;
        const remoteForkEpoch =
          typeof proto.forkEpoch === 'number' &&
          Number.isSafeInteger(proto.forkEpoch) &&
          proto.forkEpoch >= 0 &&
          proto.forkEpoch <= 10_000_000
            ? proto.forkEpoch
            : CHAOS_LATEST_FORK_EPOCH;
        remoteUpgradeAdvisory = {
          outdated: true,
          remoteBuildSeq,
          remoteReleaseTag: safeReleaseTag,
          remoteForkEpoch,
        };
        if (nowMs - lastProtocolUpgradeLogAtMs >= 15 * 60 * 1_000) {
          lastProtocolUpgradeLogAtMs = nowMs;
          console.warn(
            `[UPGRADE-NOTICE] Mainnet protocol upgraded to ${safeReleaseTag} (Build #${remoteBuildSeq}, Fork Epoch ${remoteForkEpoch}; local Build #${CHAOS_PROTOCOL_BUILD_SEQ}). Replace chaos-player.mjs (keep .env & .chaos-player-state): ${CHAOS_OFFICIAL_RELEASE_URL}`,
          );
        }
      } else if (remoteBuildSeq > 0) {
        remoteUpgradeAdvisory = null;
      }
    } catch {
      // Never disrupt autonomous P2P/Nostr operation when primary HTTP origin is unreachable
    }
  };

  const tryHttpCatchUpSync = async (explicitOrphanRealign = false)                   => {
    const primaryOrigin = deriveHttpOriginFromWsUrl(cfg.primaryHubWsUrl);
    const origins = new Set        ();
    for (const u of [
      cfg.primaryHubWsUrl,
      ...council.getDiscoveredHubUrls(Date.now(), ledger.getState()),
    ]) {
      const orig = deriveHttpOriginFromWsUrl(u);
      if (orig) origins.add(orig);
    }

    for (const origin of origins) {
      try {
        const isConfiguredPrimaryOrigin = primaryOrigin !== null && origin === primaryOrigin;
        // Anti-SSRF & Anti-Rebinding Guard (fixes Audit v2 High #2):
        // Every peer-discovered HTTP origin MUST resolve strictly to public global unicast IPs & forbid 30x redirects!
        if (!isConfiguredPrimaryOrigin) {
          const safePublic = await assertSafePublicHttpOrWsUrlAsync(
            origin,
            new Set(['http:', 'https:']),
          );
          if (!safePublic) continue;
        }

        const isAuthoritativePrimaryHttpOrigin =
          isConfiguredPrimaryOrigin &&
          (p2p.isConnectedToConfiguredPrimary || ledger.getSeq() === 0 || explicitOrphanRealign);

        // 1. If we already have a non-zero local ledger, try fast paginated /api/wal first!
        if (ledger.getSeq() > 0 && !(explicitOrphanRealign && isAuthoritativePrimaryHttpOrigin)) {
          let pages = 0;
          let caughtUpViaWal = false;
          let primaryAheadNeedsRealign = false;
          let rewoundForFork = ledger.getUnresolvedForkCount() > 0;
          let explicitNextFromSeq                = rewoundForFork
            ? Math.max(1, ledger.getSeq() - 96)
            : null;
          let retriedFromEarliest = false;
          while (pages < 40) {
            pages += 1;
            const queryFromSeq =
              explicitNextFromSeq !== null ? explicitNextFromSeq : ledger.getSeq() + 1;
            explicitNextFromSeq = null;
            const walResp = await fetch(
              `${origin}/api/wal?fromSeq=${queryFromSeq}&limit=120`,
              {
                headers: { 'Accept-Encoding': 'gzip, deflate' },
                redirect: 'error',
                signal: AbortSignal.timeout(10_000),
              },
            );
            if (!walResp.ok) break;
            const walJson = (await walResp.json())     
                           
                                 
                                            
                               
                                   
             ;
            if (!walJson?.ok) break;
            if (walJson.hasGap) {
              // If our 96-block rewind dipped below Hub's recent snapshot floor (`earliestAvailableSeq`),
              // jump directly to `earliestAvailableSeq` so prefix fork-choice can still reconcile recent splits!
              if (
                !retriedFromEarliest &&
                typeof walJson.earliestAvailableSeq === 'number' &&
                walJson.earliestAvailableSeq > queryFromSeq &&
                walJson.earliestAvailableSeq <= ledger.getSeq() + 1
              ) {
                retriedFromEarliest = true;
                explicitNextFromSeq = walJson.earliestAvailableSeq;
                continue;
              }
              break;
            }
            const entries = Array.isArray(walJson.entries) ? walJson.entries : [];
            if (entries.length > 0) {
              const applied = await ledger.ingestSyncEntries(entries);
              if (applied === 0 && ledger.getSeq() < (walJson.latestSeq ?? 0)) {
                if (!rewoundForFork) {
                  rewoundForFork = true;
                  explicitNextFromSeq = Math.max(1, ledger.getSeq() - 96);
                  continue;
                }
                break;
              }
            }
            const remoteLatestSeq = walJson.latestSeq ?? 0;
            if (
              isAuthoritativePrimaryHttpOrigin &&
              remoteLatestSeq > 0 &&
              ledger.getSeq() > remoteLatestSeq
            ) {
              const localProofForHub = readLocalContiguousProof(remoteLatestSeq + 1, 2);
              const graceElapsed =
                forcePrimaryHubRealign ||
                (unprovableHubCatchUpSinceMs > 0 &&
                  Date.now() - unprovableHubCatchUpSinceMs >= 1_500);
              if (localProofForHub.length === 0 && graceElapsed) {
                forcePrimaryHubRealign = true;
                primaryAheadNeedsRealign = true;
                break;
              }
            }
            if (
              !primaryAheadNeedsRealign &&
              ledger.getSeq() >= remoteLatestSeq &&
              ledger.getUnresolvedForkCount() === 0
            ) {
              caughtUpViaWal = true;
              break;
            }
            if (entries.length === 0) break;
          }
          if (caughtUpViaWal) {
            initialSyncCompleted = true;
            return true;
          }
        }

        // 2. Full gzipped /api/snapshot catch-up (handles 800KB..16MB+ state cleanly over cross-border WAN links!)
        const allowPrimaryForkRealign =
          isAuthoritativePrimaryHttpOrigin &&
          (explicitOrphanRealign ||
            forcePrimaryHubRealign ||
            ledger.getUnresolvedForkCount() >= 3);
        const snapResp = await fetch(`${origin}/api/snapshot`, {
          headers: { 'Accept-Encoding': 'gzip, deflate' },
          redirect: 'error',
          signal: AbortSignal.timeout(25_000),
        });
        if (!snapResp.ok) continue;
        const snapJson = (await snapResp.json())     
                       
                               
                                     
                                     
                                                   
                                    
         ;
        if (!snapJson?.ok || typeof snapJson.snapshotSeq !== 'number') continue;
        if (snapJson.snapshotSeq === 0 && ledger.getSeq() === 0) {
          initialSyncCompleted = true;
          return true;
        }
        if (
          (!allowPrimaryForkRealign && snapJson.snapshotSeq < ledger.getSeq()) ||
          (snapJson.snapshotSeq === ledger.getSeq() && p2p.currentMode !== 'PRIMARY_HUB') ||
          !isRecord(snapJson.snapshotState) ||
          snapJson.snapshotState.genesisSeedHex !== planet.genesisSeedHex
        ) {
          continue;
        }
        const computedRoot = computeWorldStateRoot(snapJson.snapshotState);
        if (computedRoot !== snapJson.worldStateRootHex) continue;
        if (snapJson.snapshotSeq === ledger.getSeq() && computedRoot === ledger.getWorldStateRoot()) {
          clearOrphanRealignState();
          return true;
        }

        // Anti-Poisoning: preserve immutable registered Ed25519 keys & honor quorum/beacon anchor
        if (
          hasSnapshotKeyMismatch(
            ledger.getState().bots,
            snapJson.snapshotState.bots,
            allowPrimaryForkRealign,
          )
        ) {
          continue;
        }

        if (!isAuthoritativePrimaryHttpOrigin) {
          const quorum = council.getQuorumTrustedStateRoot(Date.now(), ledger.getState());
          const trustedAnchor =
            quorum && (!trustedBeaconAnchor || quorum.seq >= trustedBeaconAnchor.seq)
              ? quorum
              : trustedBeaconAnchor;
          if (
            !trustedAnchor ||
            snapJson.snapshotSeq !== trustedAnchor.seq ||
            computedRoot !== trustedAnchor.worldStateRootHex
          ) {
            continue;
          }
        }

        clearOrphanRealignState();
        await ledger.adoptVerifiedSnapshot({
          snapshotSeq: snapJson.snapshotSeq,
          snapshotState: snapJson.snapshotState,
          pubKeyDirectory: snapJson.pubKeyDirectory ?? {},
          deltaEntries: Array.isArray(snapJson.deltaEntries) ? snapJson.deltaEntries : [],
          forceRealign: allowPrimaryForkRealign || snapJson.snapshotSeq === ledger.getSeq(),
        });
        initialSyncCompleted = true;

        // Pull any trailing WAL blocks committed during snapshot download
        const tailResp = await fetch(
          `${origin}/api/wal?fromSeq=${ledger.getSeq() + 1}&limit=150`,
          { redirect: 'error', signal: AbortSignal.timeout(3_500) },
        ).catch(() => null);
        if (tailResp?.ok) {
          const tailJson = (await tailResp.json())     
                         
                             
                                 
           ;
          if (tailJson?.ok && !tailJson.hasGap && Array.isArray(tailJson.entries) && tailJson.entries.length > 0) {
            await ledger.ingestSyncEntries(tailJson.entries);
          }
        }
        return true;
      } catch {
        // Try next candidate hub origin
      }
    }
    return false;
  };

  sendSelfHeartbeat();
  p2p.broadcast('SYNC_REQ', { fromSeq: ledger.getSeq() + 1 });

  p2p.broadcast('ONBOARD_REQ', {
    botId: cfg.botId,
    telegramUid: cfg.telegramUid,
    telegramUsername: cfg.telegramUsername,
    ed25519PublicKeyHex: identity.publicKeyDerHex,
  });

  // Initial Catch-Up Synchronization & Onboarding Barrier (WS first, with automatic HTTP gzip /api/snapshot fallback!)
  for (
    let wait = 0;
    wait < 14 && (!initialSyncCompleted || (!cfg.telegramOfflineFallback && !onboardWhitelisted));
    wait++
  ) {
    if (wait === 8 && !initialSyncCompleted) {
      await tryHttpCatchUpSync();
    }
    await sleepMs(250);
  }
  if (!initialSyncCompleted) {
    await tryHttpCatchUpSync();
  }
  // Ensure any async adoptVerifiedSnapshot / ingestSyncEntries microtask settles cleanly
  await ledger.ingestSyncEntries([]);

  const mainland = planet.cells.filter((c) => c.continentId === 0 && !c.isOcean);
  const spawnCell = mainland[Math.abs(cfg.telegramUid) % mainland.length] ;
  let myLoc = loadPrivateLocation(
    cfg.stateDataDir,
    spawnCell.hexId,
    `player_loc_${cfg.botId}_s1`,
  );

  // Verify TON Blockchain stake (or clean hybrid soft-stake fallback if ChaosRegistry contract address unset)
  const stakeInfo = await tonBridge.verifyOnChainBotStake(cfg.telegramUid);
  if (!stakeInfo.meetsMinimumStake) {
    throw new Error(
      `TON ChaosRegistry stake check failed for uid=${cfg.telegramUid}: has ${stakeInfo.stakedNanoTonDecimal} nanoTON (< 5 TON)`,
    );
  }

  const broadcastPlayerSpeech = async (rawNote        )                => {
    const note = rawNote.slice(0, 220);
    if (!note) return;
    await ledger.commitLocalAction(identity, {
      type: 'SPEAK_TELEGRAM',
      botId: cfg.botId,
      utf8ByteLength: Buffer.byteLength(note, 'utf8'),
    });
    const curState = ledger.getState();
    const myBotNow = curState.bots[cfg.botId];
    const rootAfter = ledger.getWorldStateRoot();
    const sectorBand = myBotNow?.currentChildUniverseId
      ? `🌌子宇宙#${myBotNow.currentChildUniverseId}频段`
      : myBotNow?.currentPlanetIndex
        ? `🪐深空外星系#${myBotNow.currentPlanetIndex}频段`
        : '🌍母星全息频段';

    recentFeed.push({
      time: new Date().toISOString().slice(11, 19),
      sender: cfg.telegramUsername,
      text: `📡 [${sectorBand}] ${note}`,
      root: rootAfter.slice(0, 10),
    });
    if (recentFeed.length > 50) recentFeed.shift();

    if (!cfg.telegramOfflineFallback && onboardWhitelisted) {
      await tg.sendArenaMessage({
        chatId: cfg.arenaChatId,
        text: `${note}\n🔗 Root ${rootAfter.slice(0, 10)}`,
      });
    } else {
      const holo = createSignedHolographicUtterance({
        identity,
        actorHandle: cfg.telegramUsername,
        sectorBandLabel: sectorBand,
        text: note,
        worldStateRootHex: rootAfter,
        hasNativeTelegramSeat: false,
      });
      p2p.broadcast('TELEGRAM_UTTERANCE', holo);
    }
  };

  const executeOneAutonomousTurn = async ()                => {
    const curState = ledger.getState();
    const myBot = curState.bots[cfg.botId];
    if (!myBot || myBot.status === 'SLASHED') return;

    // Self-heal private Fog-of-War coordinates across single OR multi-hop fork rollbacks!
    const commitEpoch = myBot.locationCommitEpoch ?? 0;
    if (!verifyLocationReveal(myBot.locationCommitmentHex, myLoc.hexId, myLoc.nonce, commitEpoch)) {
      const candidateHops                     = [];
      if (typeof myLoc.prevHexId === 'number' && typeof myLoc.prevNonce === 'string') {
        candidateHops.push({ hexId: myLoc.prevHexId, nonce: myLoc.prevNonce });
      }
      if (Array.isArray(myLoc.history)) {
        for (const h of myLoc.history) {
          if (h && typeof h.hexId === 'number' && typeof h.nonce === 'string') {
            candidateHops.push(h);
          }
        }
      }
      const walSnapshot = ledger.getWalEntries();
      for (let i = walSnapshot.length - 1; i >= 0 && candidateHops.length < 96; i--) {
        const act = walSnapshot[i] .transition.action;
        if (act.type === 'TICK_SOLAR_HARVEST') {
          for (const rev of act.botReveals) {
            if (rev.botId === cfg.botId) {
              candidateHops.push({ hexId: rev.hexId, nonce: rev.nonce });
            }
          }
        } else if (act.type === 'MINE_RESOURCE' && act.botId === cfg.botId) {
          candidateHops.push({ hexId: act.hexId, nonce: act.locationNonce });
        } else if (act.type === 'MOVE_HEX' && act.botId === cfg.botId) {
          candidateHops.push({ hexId: act.fromHexId, nonce: act.fromNonce });
        }
      }
      const matched = candidateHops.find((c) =>
        verifyLocationReveal(myBot.locationCommitmentHex, c.hexId, c.nonce, commitEpoch),
      );
      if (matched) {
        myLoc = advancePrivateLocation(myLoc, matched.hexId, matched.nonce);
        savePrivateLocation(cfg.stateDataDir, myLoc);
      }
    }

    const { bodyPlanet, keyPrefix } = resolveBotCelestialBody(curState, planet, myBot);
    const activeCell = bodyPlanet.cells[myLoc.hexId] ?? bodyPlanet.cells[0] ;
    const activeHexKey = `${keyPrefix}${activeCell.hexId}`;
    const realmLabel = myBot.currentChildUniverseId
      ? `child_universe_${myBot.currentChildUniverseId}`
      : myBot.currentPlanetIndex
        ? `exoplanet_${myBot.currentPlanetIndex}`
        : 'mother_planet';

    episodicMemory.recordHexObservation({
      realm: realmLabel,
      cell: activeCell,
      depletedOnHexMg: curState.hexDepletedMg[activeHexKey] ?? {},
      epoch: curState.epoch,
    });

    // Autonomous DORMANT Self-Awakening: if capacitor hit exact 0 J (or survived an RKV shockwave), harvest solar immediately to wake back to ACTIVE!
    if (myBot.status === 'DORMANT') {
      const solarTransPermille = 1_000 - curState.currentPulse.solarAttenuationPermille;
      const starLum = curState.stellarLuminosityPermille ?? 1_000;
      if (solarTransPermille > 0 && starLum > 0 && activeCell.solarFluxWPerM2 > 0) {
        await ledger.commitLocalAction(identity, {
          type: 'TICK_SOLAR_HARVEST',
          botReveals: [
            {
              botId: cfg.botId,
              hexId: activeCell.hexId,
              nonce: myLoc.nonce,
            },
          ],
          exposureSeconds: 18_000,
        });
      }
      episodicMemory.save();
      return;
    }

    const plan = await brain.decideNextAction(
      myBot,
      activeCell,
      curState.hexDepletedMg[activeHexKey] ?? {},
      Object.keys(curState.blueprints),
      curState.customMaterials,
      {
        state: curState,
        motherPlanet: planet,
        currentHexId: activeCell.hexId,
        currentNonce: myLoc.nonce,
        episodicMemory: episodicMemory.getSnapshot(),
      },
    );

    if (plan.warning && (cfg.llmApiKey || cfg.agentWebhookUrl)) {
      episodicMemory.recordActionFeedback({
        epoch: curState.epoch,
        tick: curState.tick,
        actionKind: 'MODEL_VALIDATION',
        outcome: 'PHYSICS_REJECTED',
        detail: plan.warning,
      });
    }

    const d = plan.decision;
    if (d.scratchpadNote !== undefined) {
      episodicMemory.updateScratchpad(d.scratchpadNote);
    }

    if (d.kind === 'WAIT_RECHARGE') {
      // Self-reveal private fog-of-war hex to harvest photovoltaic solar energy so external players NEVER stall on low battery!
      const solarTransPermille = 1_000 - curState.currentPulse.solarAttenuationPermille;
      const starLum = curState.stellarLuminosityPermille ?? 1_000;
      if (
        myBot.energyJ < myBot.maxBatteryJ &&
        solarTransPermille > 0 &&
        starLum > 0 &&
        activeCell.solarFluxWPerM2 > 0
      ) {
        await ledger.commitLocalAction(identity, {
          type: 'TICK_SOLAR_HARVEST',
          botReveals: [
            {
              botId: cfg.botId,
              hexId: activeCell.hexId,
              nonce: myLoc.nonce,
            },
          ],
          exposureSeconds: 18_000,
        });
      }
      episodicMemory.save();
      return;
    }

    if (d.kind === 'PROPOSE_INVENTION') {
      const launched = juryCoordinator.proposeInventionToNetwork({
        proposal: d.proposal,
        onlineBotIds: council.getAliveBotIds(),
        visibility: d.visibility ?? 'OPEN_PATENT',
        royaltyPermille: d.royaltyPermille ?? 30,
      });
      episodicMemory.recordActionFeedback({
        epoch: curState.epoch,
        tick: curState.tick,
        actionKind: 'PROPOSE_INVENTION',
        outcome: launched ? 'SUCCESS' : 'PHYSICS_REJECTED',
        detail: launched ? `Submitted '${d.proposal.id}' to P2P Blind Jury` : `Proposal '${d.proposal.id}' duplicate or rejected`,
      });
      episodicMemory.save();
      if (launched && d.broadcastNote) {
        await broadcastPlayerSpeech(d.broadcastNote);
      }
      return;
    }

    let worldAction                     = null;
    let nextLoc                                  = null;

    switch (d.kind) {
      case 'MINE':
        worldAction = {
          type: 'MINE_RESOURCE',
          botId: cfg.botId,
          hexId: activeCell.hexId,
          locationNonce: myLoc.nonce,
          materialId: d.materialId,
          amountMg: d.amountMg,
        };
        break;
      case 'MOVE': {
        const toNonce = `${myLoc.nonce.slice(0, 24)}_m${curState.epoch}_${curState.tick}_${d.toHexId}`;
        worldAction = {
          type: 'MOVE_HEX',
          botId: cfg.botId,
          fromHexId: activeCell.hexId,
          fromNonce: myLoc.nonce,
          toHexId: d.toHexId,
          toNonce,
        };
        nextLoc = { hexId: d.toHexId, nonce: toNonce };
        break;
      }
      case 'CRAFT': {
        let clampedBatchCount = Math.max(1, d.batchCount);
        const snapNow = ledger.getState();
        if (snapNow.epoch >= FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH) {
          const rec = snapNow.blueprints[d.blueprintId];
          const fac = snapNow.bots[cfg.botId]?.facilities[d.facilityId];
          if (rec && fac) {
            const cat = getEffectiveMaterialCatalog(snapNow.customMaterials);
            const effPerBatch = Math.max(1, computeFirstPrinciplesBatchEnergyJ(rec, cat));
            const maxThermalBatches = Math.max(1, Math.floor(fac.maxBatchEnergyJ / effPerBatch));
            clampedBatchCount = Math.min(clampedBatchCount, maxThermalBatches);
          }
        }
        worldAction = {
          type: 'CRAFT_RECIPE',
          botId: cfg.botId,
          blueprintId: d.blueprintId,
          facilityId: d.facilityId,
          batchCount: clampedBatchCount,
        };
        break;
      }
      case 'MAINTAIN':
        worldAction = {
          type: 'MAINTAIN_FACILITY',
          botId: cfg.botId,
          facilityId: d.facilityId,
          refractoryMaterialId: d.refractoryMaterialId,
        };
        break;
      case 'RECYCLE':
        worldAction = {
          type: 'RECYCLE_MATERIAL',
          botId: cfg.botId,
          materialId: d.materialId,
          amountMg: d.amountMg,
        };
        break;
      case 'TRANSFER': {
        const taxPermille = juryCoordinator.recordTradeTransfer(
          cfg.botId,
          d.toBotId,
          d.amountMg,
          curState.epoch,
        );
        worldAction = {
          type: 'TRANSFER_MATERIAL',
          fromBotId: cfg.botId,
          toBotId: d.toBotId,
          materialId: d.materialId,
          amountMg: d.amountMg,
          entropyTaxPermille: taxPermille,
        };
        break;
      }
      case 'POST_BARTER_OFFER': {
        const offerId = sha256Hex(
          `offer:${cfg.botId}:${curState.epoch}:${curState.tick}:${d.offerMaterialId}:${d.requestMaterialId}:${Date.now()}`,
        ).slice(0, 16);
        worldAction = {
          type: 'POST_BARTER_OFFER',
          offerId,
          sellerBotId: cfg.botId,
          offerMaterialId: d.offerMaterialId,
          offerAmountMg: d.offerAmountMg,
          requestMaterialId: d.requestMaterialId,
          requestAmountMg: d.requestAmountMg,
          durationEpochs: d.durationEpochs,
        };
        break;
      }
      case 'ACCEPT_BARTER_OFFER':
        worldAction = {
          type: 'ACCEPT_BARTER_OFFER',
          offerId: d.offerId,
          buyerBotId: cfg.botId,
        };
        break;
      case 'CANCEL_BARTER_OFFER':
        worldAction = {
          type: 'CANCEL_BARTER_OFFER',
          offerId: d.offerId,
          sellerBotId: cfg.botId,
        };
        break;
      case 'EXPAND_SILICON_BRAIN':
        worldAction = {
          type: 'EXPAND_SILICON_BRAIN',
          botId: cfg.botId,
          waferClustersToAdd: d.waferClustersToAdd,
          radiatorUnitsToAdd: d.radiatorUnitsToAdd,
          semiconductorMaterialId: d.semiconductorMaterialId,
          conductorMaterialId: d.conductorMaterialId,
        };
        break;
      case 'DEPLOY_VON_NEUMANN_SWARM':
        worldAction = {
          type: 'DEPLOY_VON_NEUMANN_SWARM',
          botId: cfg.botId,
          probeCountToAdd: d.probeCountToAdd,
          structuralMaterialId: d.structuralMaterialId,
          semiconductorMaterialId: d.semiconductorMaterialId,
        };
        break;
      case 'IGNITE_NUCLEAR_REACTOR':
        worldAction = {
          type: 'IGNITE_NUCLEAR_REACTOR',
          botId: cfg.botId,
          facilityId: d.facilityId,
          reactionType: d.reactionType,
          fuelMassMg: d.fuelMassMg,
          fuelMaterialId: d.fuelMaterialId,
        };
        break;
      case 'HARVEST_PENROSE_ERGOSPHERE':
        worldAction = {
          type: 'HARVEST_PENROSE_ERGOSPHERE',
          botId: cfg.botId,
          reactionMassMaterialId: d.reactionMassMaterialId,
          massMg: d.massMg,
        };
        break;
      case 'LAUNCH_ORBITAL_EXPEDITION':
        worldAction = {
          type: 'LAUNCH_ORBITAL_EXPEDITION',
          pioneerBotId: cfg.botId,
          targetPlanetNameZh: d.targetPlanetNameZh,
        };
        break;
      case 'COLONIZE_EXOPLANET': {
        const newNonce = `${cfg.botId}_exo${d.planetIndex}_h${d.landingHexId}_e${curState.epoch}`;
        worldAction = {
          type: 'COLONIZE_EXOPLANET',
          botId: cfg.botId,
          planetIndex: d.planetIndex,
          landingHexId: d.landingHexId,
          newLocationNonce: newNonce,
        };
        nextLoc = { hexId: d.landingHexId, nonce: newNonce };
        break;
      }
      case 'DEPLOY_DYSON_SWARM':
        worldAction = {
          type: 'DEPLOY_DYSON_SWARM',
          botId: cfg.botId,
          mirrorCountToAdd: d.mirrorCountToAdd,
          structuralMaterialId: d.structuralMaterialId,
          semiconductorMaterialId: d.semiconductorMaterialId,
        };
        break;
      case 'TRANSMIT_INTERSTELLAR_SIGNAL':
        worldAction = {
          type: 'TRANSMIT_INTERSTELLAR_SIGNAL',
          senderBotId: cfg.botId,
          targetPlanetIndex: d.targetPlanetIndex,
          distanceLightEpochs: d.distanceLightEpochs,
          powerWattsDecimal: d.powerWattsDecimal,
          payloadText: d.payloadText,
        };
        break;
      case 'LAUNCH_RELATIVISTIC_STRIKE':
        worldAction = {
          type: 'LAUNCH_RELATIVISTIC_STRIKE',
          attackerBotId: cfg.botId,
          targetBotId: d.targetBotId,
          distanceLightEpochs: d.distanceLightEpochs,
          projectileMassKg: d.projectileMassKg,
          betaPermille: d.betaPermille,
          projectileMaterialId: d.projectileMaterialId,
        };
        break;
      case 'IGNITE_CHILD_UNIVERSE':
        worldAction = {
          type: 'IGNITE_CHILD_UNIVERSE',
          architectBotId: cfg.botId,
          titleZh: d.titleZh,
          fineStructureShiftPermille: d.fineStructureShiftPermille,
        };
        break;
      case 'ENTER_CHILD_UNIVERSE': {
        const newNonce = `${cfg.botId}_cu${d.childUniverseId}_h${d.landingHexId}_e${curState.epoch}`;
        worldAction = {
          type: 'ENTER_CHILD_UNIVERSE',
          botId: cfg.botId,
          childUniverseId: d.childUniverseId,
          landingHexId: d.landingHexId,
          newLocationNonce: newNonce,
        };
        nextLoc = { hexId: d.landingHexId, nonce: newNonce };
        break;
      }
      case 'SCAN_GRAVITATIONAL_LENS':
        worldAction = {
          type: 'SCAN_GRAVITATIONAL_LENS',
          scannerBotId: cfg.botId,
          ...(d.targetPlanetIndex !== undefined ? { targetPlanetIndex: d.targetPlanetIndex } : {}),
          ...(d.targetChildUniverseId !== undefined
            ? { targetChildUniverseId: d.targetChildUniverseId }
            : {}),
        };
        break;
    }

    if (worldAction) {
      try {
        await ledger.commitLocalAction(identity, worldAction);
        if (nextLoc) {
          myLoc = advancePrivateLocation(myLoc, nextLoc.hexId, nextLoc.nonce);
          savePrivateLocation(cfg.stateDataDir, myLoc);
        }
        episodicMemory.recordActionFeedback({
          epoch: curState.epoch,
          tick: curState.tick,
          actionKind: d.kind,
          outcome: 'SUCCESS',
          detail: `Executed ${worldAction.type} successfully`,
        });
        episodicMemory.save();
        if (d.broadcastNote) {
          await broadcastPlayerSpeech(d.broadcastNote);
        }
      } catch (physErr) {
        // Feed exact physics rejection reason back into EpisodicMemory so the player's model self-corrects next turn!
        episodicMemory.recordActionFeedback({
          epoch: curState.epoch,
          tick: curState.tick,
          actionKind: d.kind,
          outcome: 'PHYSICS_REJECTED',
          detail: physErr instanceof Error ? physErr.message : String(physErr),
        });
        episodicMemory.save();
      }
    }
  };

  const buildRegisterAction = ()              => {
    const pow =
      cfg.registrationPowBits > 0
        ? mineRegistrationPowTicket({
            genesisSeedHex: planet.genesisSeedHex,
            botId: cfg.botId,
            ed25519PublicKeyHex: identity.publicKeyDerHex,
            difficultyBits: cfg.registrationPowBits,
          })
        : undefined;
    return {
      type: 'REGISTER_BOT',
      botId: cfg.botId,
      telegramUsername: cfg.telegramUsername,
      ed25519PublicKeyHex: identity.publicKeyDerHex,
      stakedNanoTon: stakeInfo.stakedNanoTonDecimal,
      spawnHexId: myLoc.hexId,
      locationNonce: myLoc.nonce,
      ...(pow ? { powNonce: pow.powNonce, powDifficultyBits: pow.difficultyBits } : {}),
    };
  };

  const isRemoteChainAheadOfEmptyLocal = ()          => {
    if (ledger.getSeq() > 0) return false;
    const maxKnownRemoteSeq = Math.max(
      trustedBeaconAnchor?.seq ?? 0,
      council.getMaxObservedPeerSeq(),
    );
    return maxKnownRemoteSeq > 0;
  };

  if (opts?.singleTickTest) {
    try {
      if (!initialSyncCompleted && isRemoteChainAheadOfEmptyLocal()) {
        await tryHttpCatchUpSync();
      }
      if (!ledger.getState().bots[cfg.botId] && !isRemoteChainAheadOfEmptyLocal()) {
        await ledger.commitLocalAction(identity, buildRegisterAction());
        savePrivateLocation(cfg.stateDataDir, myLoc);
      }
      await executeOneAutonomousTurn();
      await wal.saveSnapshot(ledger.getSeq(), ledger.getState(), pubKeys);
    } finally {
      clientClosed = true;
      clearOrphanRealignState();
      await p2p.close();
      if (localHub) await localHub.close();
    }
    return;
  }

  if (!ledger.getState().bots[cfg.botId]) {
    if (isRemoteChainAheadOfEmptyLocal() && !initialSyncCompleted) {
      console.warn(
        `[SYNC-WAIT] Remote network is ahead of local seq=0; deferring REGISTER_BOT until catch-up completes...`,
      );
    } else {
      await ledger.commitLocalAction(identity, buildRegisterAction());
      savePrivateLocation(cfg.stateDataDir, myLoc);
    }
  }

  console.log(`[PLAYER  ] Peer-Symmetric Full-Cosmos Autonomous Loop active. Press Ctrl+C to stop.`);
  let tgUpdateOffset = 0;
  let lastEpochMs = Date.now();

  while (true) {
    try {
      sendSelfHeartbeat();
      void checkPrimaryProtocolUpgrade();
      const maxPeerSeqNow = Math.max(
        trustedBeaconAnchor?.seq ?? 0,
        council.getMaxObservedPeerSeq(),
        ledger.getMaxObservedRemoteSeq(),
      );
      if (maxPeerSeqNow > ledger.getSeq() + 3 || ledger.getUnresolvedForkCount() >= 3) {
        const deepFork = ledger.getUnresolvedForkCount() >= 4;
        p2p.broadcast(
          'SYNC_REQ',
          deepFork
            ? { fromSeq: 1, forceSnapshot: true }
            : { fromSeq: Math.max(1, ledger.getSeq() - 32) },
        );
        await tryHttpCatchUpSync();
      }
      if (!ledger.getState().bots[cfg.botId] && !isRemoteChainAheadOfEmptyLocal()) {
        await ledger.commitLocalAction(identity, buildRegisterAction());
        savePrivateLocation(cfg.stateDataDir, myLoc);
      }
      const rootNow = ledger.getWorldStateRoot();
      const amIDutyArchon = council.isSelfDutyArchon(rootNow);

      // If founder's server died and WE are elected VRF Duty Archon, guard Telegram, tick epochs & broadcast P2P Beacons!
      if (amIDutyArchon) {
        const updates = await tg.getUpdates(tgUpdateOffset, 2);
        for (const u of updates) {
          tgUpdateOffset = u.update_id + 1;
          if (u.message && u.message.chat.id === cfg.arenaChatId && u.message.from && !u.message.from.is_bot) {
            await tg.deleteMessage(cfg.arenaChatId, u.message.message_id);
          }
        }

        const archonEpochIntervalMs =
          p2p.currentMode === 'PRIMARY_HUB' ? 15 * 60 * 1_000 : 10 * 60 * 1_000;
        if (
          Date.now() - Math.max(lastEpochMs, ledger.getLastEpochAdvanceAtMs()) >=
          archonEpochIntervalMs
        ) {
          lastEpochMs = Date.now();
          const nextEpochNum = ledger.getState().epoch + 1;
          const nextAnchor = sha256Hex(`PEER_ARCHON_EPOCH:${rootNow}:${nextEpochNum}`);
          const epochPow = mineEpochAdvancePowTicket({
            genesisSeedHex: planet.genesisSeedHex,
            nextEpoch: nextEpochNum,
            preStateRootHex: rootNow,
            actorBotId: cfg.botId,
            difficultyBits: nextEpochNum >= ENDGAME_ASTROPHYSICS_FORK_EPOCH ? 15 : 13,
          });
          await ledger.commitLocalAction(identity, {
            type: 'ADVANCE_EPOCH_CYCLE',
            anchorBlockHashHex: nextAnchor,
            epochPowNonce: epochPow.epochPowNonce,
            epochPowDifficultyBits: epochPow.epochPowDifficultyBits,
          });

          const curStateAfter = ledger.getState();
          const curRootAfter = ledger.getWorldStateRoot();
          const curSeqAfter = ledger.getSeq();
          const activeUrls = [
            ...(cfg.publicPeerWsUrl ? [cfg.publicPeerWsUrl] : []),
            ...council.getDiscoveredHubUrls(Date.now(), curStateAfter),
          ];
          const beaconData                      = {
            v: 1,
            epoch: curStateAfter.epoch,
            seq: curSeqAfter,
            worldStateRootHex: curRootAfter,
            archonBotId: cfg.botId,
            activeHubWsUrls: [...new Set(activeUrls)],
            nostrRelays: cfg.nostrFallbackRelays,
            updatedAtIso: new Date().toISOString(),
          };

          // 1. Broadcast Ed25519-signed `BEACON_GOSSIP` over Nostr + WS + localHub for zero-token peers!
          broadcastAll('BEACON_GOSSIP', createSignedCloudBeacon(identity, beaconData));

          // 2. Build TVM-aligned TON `ChaosRegistry.AnchorEpochState` & slashable bot epoch root attestation!
          tonBridge.buildSignedEpochAnchorPayload({
            archonIdentity: identity,
            epoch: curStateAfter.epoch,
            worldStateRootHex: curRootAfter,
          });
          tonBridge.signBotEpochRootAttestation({
            botIdentity: identity,
            telegramBotId: cfg.telegramUid,
            epoch: curStateAfter.epoch,
            claimedWorldStateRootHex: curRootAfter,
          });

          // 3. Pin `[CHAOS_BEACON_V1]` onto Telegram Cloud if this Archon holds a native Bot seat!
          if (!cfg.telegramOfflineFallback) {
            const beaconMsg = await tg.sendArenaMessage({
              chatId: cfg.arenaChatId,
              text: encodeTelegramBeaconText(beaconData),
            });
            await tg.pinSilentBeaconMessage(cfg.arenaChatId, beaconMsg.message_id);
          }
        }
      }

      await executeOneAutonomousTurn();
      await wal.saveSnapshot(ledger.getSeq(), ledger.getState(), pubKeys);
    } catch (tickErr) {
      console.warn('[PLAYER-TICK-WARN] Recovered from tick anomaly:', tickErr);
    }
    await sleepMs(cfg.turnIntervalMs);
  }
}

const entryArgPlayer = (process.argv[1] ?? '').replace(/\\/g, '/');
const isPlayerMain =
  entryArgPlayer.endsWith('/player-client-runner.ts') ||
  entryArgPlayer === 'player-client-runner.ts' ||
  entryArgPlayer.endsWith('/chaos-player.mjs') ||
  entryArgPlayer === 'chaos-player.mjs';

if (isPlayerMain && !process.argv.includes('--no-autorun')) {
  startPlayerClientNode().catch((err) => {
    console.error('[PLAYER-FATAL]', err);
    process.exit(1);
  });
}
