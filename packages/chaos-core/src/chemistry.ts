import { canonicalJson, sha256Hex } from './crypto-seed.ts';
import { ELEMENT_SYMBOLS } from './types.ts';
import type { ElementSymbol, MaterialSpec, RecipeBlueprint } from './types.ts';

const ELEMENT_SET = new Set<string>(ELEMENT_SYMBOLS);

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
export function ownProp<T>(
  record: Record<string, T> | undefined | null,
  key: string,
): T | undefined {
  if (!record || typeof key !== 'string' || FORBIDDEN_OBJECT_KEYS.has(key)) {
    return undefined;
  }
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export function assertSafeObjectKey(key: string, label: string): void {
  if (typeof key !== 'string' || key.length === 0 || FORBIDDEN_OBJECT_KEYS.has(key)) {
    throw new Error(`Forbidden or prototype-polluting identifier '${String(key)}' in ${label}`);
  }
}

function gcdInt(a: number, b: number): number {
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
export function computeCanonicalReactionFingerprint(
  bp: Pick<
    RecipeBlueprint,
    'inputsMg' | 'outputsMg' | 'byproductsMg' | 'grantsFacility' | 'grantsOrbitalLaunch' | 'grantsOceanNavigation'
  >,
): string {
  const positivePairs = (m: Record<string, number>): Array<[string, number]> =>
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
export const MATERIAL_CATALOG: Record<string, MaterialSpec> = {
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
export function getEffectiveMaterialCatalog(
  customMaterials?: Record<string, MaterialSpec>,
): Record<string, MaterialSpec> {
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
export function validateDynamicMaterialSpec(
  spec: MaterialSpec,
  existingCatalog: Record<string, MaterialSpec> = MATERIAL_CATALOG,
): { valid: boolean; reason?: string } {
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
export function computeAtomicRecyclingYield(
  spec: MaterialSpec,
  inputMassMg: number,
): Record<string, number> {
  const RECOVERY_RATIO = 0.85;
  const reclaimedMg: Record<string, number> = {};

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

export interface StoichiometryVerificationResult {
  valid: boolean;
  reason?: string;
  totalInputMassMg: number;
  totalOutputMassMg: number;
  inputElementsMg: Partial<Record<ElementSymbol, number>>;
  outputElementsMg: Partial<Record<ElementSymbol, number>>;
}

export function computeElementMassVector(
  bundleMg: Record<string, number>,
  catalog: Record<string, MaterialSpec> = MATERIAL_CATALOG,
): { totalMassMg: number; elementsMg: Record<ElementSymbol, number> } {
  const elementsMg = Object.fromEntries(ELEMENT_SYMBOLS.map((el) => [el, 0])) as Record<
    ElementSymbol,
    number
  >;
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
    for (const [el, ppm] of Object.entries(spec.compositionPpm) as Array<[ElementSymbol, number]>) {
      elementsMg[el] += Math.round((massMg * ppm) / 1_000_000);
    }
  }

  return { totalMassMg, elementsMg };
}

/**
 * L1 Law of Conservation of Mass & Atomic Stoichiometry Verifier.
 */
export function verifyStoichiometricConservation(
  inputsMg: Record<string, number>,
  outputsMg: Record<string, number>,
  byproductsMg: Record<string, number>,
  catalog: Record<string, MaterialSpec> = MATERIAL_CATALOG,
): StoichiometryVerificationResult {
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

    const combinedBundle: Record<string, number> = {};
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

export const GENESIS_PUBLIC_BLUEPRINTS: Record<string, RecipeBlueprint> = {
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
