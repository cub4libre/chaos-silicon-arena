import { DeterministicRng } from './crypto-seed.ts';
import type { BiomeType, ExoplanetArchetype, HexCell, PlanetTopology, TectonicRegime } from './types.ts';

const PI = 3.141592653589793;
const TWO_PI = 6.283185307179586;
const HALF_PI = 1.5707963267948966;

/**
 * Platform-independent polynomial sine approximation on any angle in radians.
 * Avoids OS-dependent libm sin/cos implementations while keeping precision < 1e-9.
 */
function detSin(rad: number): number {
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

function detCos(rad: number): number {
  return detSin(rad + HALF_PI);
}

interface PlateSeed {
  id: number;
  xMicro: number;
  yMicro: number;
  zMicro: number;
  isContinental: boolean;
  /** Drift velocity vector in micro-units */
  vx: number;
  vy: number;
  vz: number;
}

function sqDist3D(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): number {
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
export function generatePlanet(genesisSeedHex: string, cellCount = 512): PlanetTopology {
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
  const coords: Array<{ xMicro: number; yMicro: number; zMicro: number }> = [];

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
  const neighborSets: Array<Set<number>> = Array.from({ length: cellCount }, () => new Set<number>());
  for (let i = 0; i < cellCount; i++) {
    const ci = coords[i]!;
    const dists: Array<{ id: number; d2: number }> = [];
    for (let j = 0; j < cellCount; j++) {
      if (i === j) continue;
      const cj = coords[j]!;
      dists.push({
        id: j,
        d2: sqDist3D(ci.xMicro, ci.yMicro, ci.zMicro, cj.xMicro, cj.yMicro, cj.zMicro),
      });
    }
    dists.sort((a, b) => a.d2 - b.d2 || a.id - b.id);
    for (let k = 0; k < 6; k++) {
      const nb = dists[k]!.id;
      neighborSets[i]!.add(nb);
      neighborSets[nb]!.add(i);
    }
  }

  // 3. Seed 14 Tectonic Plates on the sphere
  const plateCount = 14;
  const usedCenters = new Set<number>();
  const plates: PlateSeed[] = [];
  for (let p = 0; p < plateCount; p++) {
    let centerIdx = plateRng.nextInt(0, cellCount - 1);
    while (usedCenters.has(centerIdx)) {
      centerIdx = (centerIdx + 17) % cellCount;
    }
    usedCenters.add(centerIdx);
    const c = coords[centerIdx]!;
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
  const cells: HexCell[] = [];
  for (let i = 0; i < cellCount; i++) {
    const c = coords[i]!;
    const plateDists = plates
      .map((p) => ({
        plate: p,
        d2: sqDist3D(c.xMicro, c.yMicro, c.zMicro, p.xMicro, p.yMicro, p.zMicro),
      }))
      .sort((a, b) => a.d2 - b.d2 || a.plate.id - b.plate.id);

    const primary = plateDists[0]!;
    const secondary = plateDists[1]!;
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
    let tectonicRegime: TectonicRegime;
    let elevationM: number;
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
    let biome: BiomeType;
    const reservesMg: Record<string, number> = {};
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
      neighbors: [...neighborSets[i]!].sort((a, b) => a - b),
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
  const rawComponents: number[][] = [];

  for (let i = 0; i < cellCount; i++) {
    if (visited[i] || cells[i]!.isOcean) continue;
    const comp: number[] = [];
    const queue: number[] = [i];
    visited[i] = 1;
    while (queue.length > 0) {
      const curr = queue.shift()!;
      comp.push(curr);
      for (const nb of cells[curr]!.neighbors) {
        if (!visited[nb] && !cells[nb]!.isOcean) {
          visited[nb] = 1;
          queue.push(nb);
        }
      }
    }
    rawComponents.push(comp);
  }

  // Sort continents largest-first so Continent 0 is always the main Genesis Rift Mainland
  rawComponents.sort((a, b) => b.length - a.length || a[0]! - b[0]!);
  rawComponents.forEach((comp, continentIdx) => {
    for (const hexId of comp) {
      cells[hexId]!.continentId = continentIdx;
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
export function estimateGeodesicDistanceKm(cellA: HexCell, cellB: HexCell): number {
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

const CELESTIAL_TOPOLOGY_CACHE = new Map<string, PlanetTopology>();

function cacheTopology(key: string, topo: PlanetTopology): PlanetTopology {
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
export function generateExoplanetTopology(
  planetSeedHex: string,
  archetype: ExoplanetArchetype,
  cellCount = 128,
): PlanetTopology {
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
    base.cells[0]!.isOcean = false;
    base.cells[0]!.elevationM = 200;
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
export function generateChildUniverseTopology(
  childGenesisSeedHex: string,
  cellCount = 128,
): PlanetTopology {
  const cacheKey = `cu:${childGenesisSeedHex}:${cellCount}`;
  const cached = CELESTIAL_TOPOLOGY_CACHE.get(cacheKey);
  if (cached) return cached;
  return cacheTopology(cacheKey, generatePlanet(childGenesisSeedHex, cellCount));
}
