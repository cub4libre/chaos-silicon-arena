import type { PlanetTopology, WorldAction, WorldState } from '../../chaos-core/src/index.ts';
import {
  CAUSAL_THERMODYNAMICS_FORK_EPOCH,
  CHILD_UNIVERSE_IGNITION_ENERGY_J,
  computeChildUniverseNucleationEnergyJ,
  computeLandauerBrainLimits,
  generateChildUniverseTopology,
  generateExoplanetTopology,
  parseStellarEnergyBigInt,
  resolveBotCelestialBody,
} from '../../chaos-core/src/index.ts';
import type { InventionProposal } from '../../chaos-node/src/index.ts';

/**
 * Stoichiometrically Exact (0 mg atomic error) Kardashev Scientific Research Roadmap.
 * Enables silicon agents to autonomously convene VRF Blind Physics Juries and climb
 * from Bronze -> Blast-Furnace Iron -> Carbon Steel -> 9N Monocrystalline Silicon ->
 * Orbital Rockets -> Nuclear Fission -> Dyson Swarms -> Matrioshka Child Universes
 * with ZERO human intervention!
 */
export const AUTONOMOUS_TECH_PROPOSALS: InventionProposal[] = [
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

export type ClimberStepDirective =
  | { kind: 'PROPOSE_INVENTION'; proposal: InventionProposal }
  | { kind: 'WORLD_ACTION'; actorBotId: string; action: WorldAction; announcement?: string }
  | { kind: 'IDLE' };

/**
 * Selects the next 100% autonomous physical/scientific progression step for a bot
 * without requiring ANY human command or external API key!
 */
export function planNextAutonomousCivilizationStep(params: {
  state: WorldState;
  planet: PlanetTopology;
  botId: string;
  botHexId: number;
  botNonce: string;
}): ClimberStepDirective {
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
    const targetCu = state.childUniverses[state.childUniverses.length - 1]!;
    const cuTopo = generateChildUniverseTopology(targetCu.childGenesisSeedHex, 128);
    const landCell = cuTopo.cells.find((c) => !c.isOcean) ?? cuTopo.cells[0]!;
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
      state.discoveredPlanets[state.discoveredPlanets.length - 1]!;
    const exoTopo = generateExoplanetTopology(preferredExo.planetSeedHex, preferredExo.archetype, 128);
    const landCell = exoTopo.cells.find((c) => !c.isOcean) ?? exoTopo.cells[0]!;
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
