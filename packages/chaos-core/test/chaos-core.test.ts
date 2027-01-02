import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CAUSAL_THERMODYNAMICS_FORK_EPOCH,
  CHILD_UNIVERSE_IGNITION_ENERGY_J,
  DARK_FOREST_THERMODYNAMIC_FORK_EPOCH,
  DYSON_INFRARED_EXPOSURE_MIRRORS,
  ENDGAME_ASTROPHYSICS_FORK_EPOCH,
  FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
  GENESIS_CORE_FACILITY,
  GENESIS_PUBLIC_BLUEPRINTS,
  GRAVITATIONAL_LENS_SCAN_ENERGY_J,
  MATERIAL_CATALOG,
  PENROSE_QUASAR_JET_EXPOSURE_MG,
  applyWorldAction,
  canonicalJson,
  cloneWorldStateCow,
  computeChildUniverseNucleationEnergyJ,
  computeInterplanetaryHohmannFreightJ,
  computeSynchrotronRadiativeDecayJ,
  computeTransportEnergyJ,
  computeWorldStateRoot,
  createInitialWorldState,
  deriveCosmicEraState,
  deriveKilonovaHotspotPlanet,
  forgeGenesisSeed,
  freezeWorldStateCatalogs,
  generateChildUniverseTopology,
  generateExoplanetTopology,
  generatePlanet,
  mineRegistrationPowTicket,
  parseStellarEnergyBigInt,
  verifyGenesisSeed,
  verifyProcessEnvelope,
  verifyStoichiometricConservation,
} from '../src/index.ts';

describe('CHAOS Core — Phase 1 Deterministic Genesis & Physics Engine', () => {
  it('canonicalJson produces identical output regardless of object key insertion order', () => {
    const a = { z: 1, a: { d: 4, c: [3, { y: 2, x: 1 }] } };
    const b = { a: { c: [3, { x: 1, y: 2 }], d: 4 }, z: 1 };
    assert.equal(canonicalJson(a), canonicalJson(b));
    assert.throws(() => canonicalJson({ bad: Number.NaN }));
  });

  it('forges unbiasable VDF Genesis Seed deterministically independent of commit arrival order', () => {
    const paramsA = {
      tonBlockHash: '0x9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a',
      drandRandomness: 'aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899',
      botCommits: ['commit_vulcan', 'commit_aegis', 'commit_gaia'],
      vdfIterations: 2_000,
    };
    const paramsB = {
      ...paramsA,
      botCommits: ['commit_gaia', 'commit_vulcan', 'commit_aegis'],
    };

    const proofA = forgeGenesisSeed(paramsA);
    const proofB = forgeGenesisSeed(paramsB);

    assert.equal(proofA.genesisSeedHex, proofB.genesisSeedHex);
    assert.equal(proofA.genesisSeedHex.length, 64);
    assert.equal(verifyGenesisSeed(paramsA, proofA), true);
    assert.equal(
      verifyGenesisSeed({ ...paramsA, tonBlockHash: '0x00' }, proofA),
      false,
    );
  });

  it('generates a closed 512-cell spherical geodesic planet with Goldschmidt geochemical coupling', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'ton_block_1024',
      drandRandomness: 'drand_round_88888',
      botCommits: ['c1', 'c2', 'c3', 'c4'],
      vdfIterations: 500,
    });

    const planet1 = generatePlanet(seed.genesisSeedHex, 512);
    const planet2 = generatePlanet(seed.genesisSeedHex, 512);

    assert.equal(planet1.cells.length, 512);
    assert.equal(canonicalJson(planet1), canonicalJson(planet2));
    assert.ok(planet1.continentCount >= 1);

    let volcanicMalachiteCells = 0;
    let sedimentaryLimestoneCells = 0;

    for (const cell of planet1.cells) {
      // Every cell has at least 6 symmetric geodesic neighbors
      assert.ok(cell.neighbors.length >= 6);
      for (const nb of cell.neighbors) {
        assert.ok(
          planet1.cells[nb]!.neighbors.includes(cell.hexId),
          `Neighbor symmetry broken between ${cell.hexId} and ${nb}`,
        );
      }

      if (cell.tectonicRegime === 'CONVERGENT_VOLCANIC' && !cell.isOcean) {
        assert.ok((cell.reservesMg['malachite_ore'] ?? 0) > 0);
        assert.ok((cell.reservesMg['cassiterite_ore'] ?? 0) > 0);
        volcanicMalachiteCells += 1;
      }
      if (cell.tectonicRegime === 'SEDIMENTARY_BASIN' && !cell.isOcean) {
        assert.ok((cell.reservesMg['limestone'] ?? 0) > 0);
        sedimentaryLimestoneCells += 1;
      }
    }

    assert.ok(volcanicMalachiteCells > 0, 'Planet must feature volcanic chalcophile ore belts');
    assert.ok(sedimentaryLimestoneCells > 0, 'Planet must feature sedimentary carbonate basins');
  });

  it('enforces Periodic Table ppm normalization and exact L1 conservation of mass', () => {
    for (const [id, spec] of Object.entries(MATERIAL_CATALOG)) {
      const sumPpm = Object.values(spec.compositionPpm).reduce((acc, v) => acc + (v ?? 0), 0);
      assert.equal(sumPpm, 1_000_000, `Material '${id}' ppm must sum to 1_000_000`);
    }

    // Valid Genesis recipes pass conservation
    for (const bp of Object.values(GENESIS_PUBLIC_BLUEPRINTS)) {
      const res = verifyStoichiometricConservation(bp.inputsMg, bp.outputsMg, bp.byproductsMg);
      assert.equal(res.valid, true, `Genesis blueprint '${bp.id}' failed: ${res.reason}`);
    }

    // Impossible alchemy: transmuting Hardwood Timber into Copper Ingot MUST fail
    const alchemy = verifyStoichiometricConservation(
      { hardwood_timber: 1_000_000 },
      { copper_ingot: 1_000_000 },
      {},
    );
    assert.equal(alchemy.valid, false);
    assert.match(alchemy.reason ?? '', /Alchemy violation: element 'Cu'/);
  });

  it('enforces thermodynamic Process Envelope and Joule economy dormancy rules', () => {
    // Open brushfire hearth (950 K) cannot smelt Copper (requires >= 1358 K)
    const copperCheck = verifyProcessEnvelope(
      {
        ...GENESIS_PUBLIC_BLUEPRINTS['charcoal_pyrolysis']!,
        id: 'copper_smelt_test',
        minTempK: 1380,
      },
      GENESIS_CORE_FACILITY,
      2_000_000,
    );
    assert.equal(copperCheck.valid, false);
    assert.match(copperCheck.reason ?? '', /Temperature deficit/);

    // Wheeled cart drastically reduces mechanical Joule cost compared to walking
    const walkJ = computeTransportEnergyJ({
      cargoMassMg: 200_000_000, // 200 kg ore
      chassisMassMg: 45_000_000,
      distanceKm: 10,
      elevationGainM: 0,
      frictionCoeffMilli: 350,
    });
    const cartJ = computeTransportEnergyJ({
      cargoMassMg: 200_000_000,
      chassisMassMg: 45_000_000,
      distanceKm: 10,
      elevationGainM: 0,
      frictionCoeffMilli: 60,
    });
    assert.ok(cartJ < walkJ / 5);
  });

  it('recomputes identical Merkle WorldStateRoot across independent state replays', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'block_abc',
      drandRandomness: 'drand_xyz',
      botCommits: ['k1', 'k2'],
      vdfIterations: 200,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 128);
    const mainlandHex = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;

    let stateA = createInitialWorldState(seed.genesisSeedHex, 'anchor_0');
    stateA = applyWorldAction(stateA, planet, {
      type: 'REGISTER_BOT',
      botId: 'bot_alpha',
      telegramUsername: '@AlphaChaosBot',
      ed25519PublicKeyHex: 'aa'.repeat(32),
      stakedNanoTon: '5000000000',
      spawnHexId: mainlandHex.hexId,
      locationNonce: 'secret_alpha_nonce',
    });
    stateA = applyWorldAction(stateA, planet, {
      type: 'SPEAK_TELEGRAM',
      botId: 'bot_alpha',
      utf8ByteLength: 120,
    });

    let stateB = createInitialWorldState(seed.genesisSeedHex, 'anchor_0');
    stateB = applyWorldAction(stateB, planet, {
      type: 'REGISTER_BOT',
      botId: 'bot_alpha',
      telegramUsername: '@AlphaChaosBot',
      ed25519PublicKeyHex: 'aa'.repeat(32),
      stakedNanoTon: '5000000000',
      spawnHexId: mainlandHex.hexId,
      locationNonce: 'secret_alpha_nonce',
    });
    stateB = applyWorldAction(stateB, planet, {
      type: 'SPEAK_TELEGRAM',
      botId: 'bot_alpha',
      utf8ByteLength: 120,
    });

    assert.equal(computeWorldStateRoot(stateA), computeWorldStateRoot(stateB));
    assert.ok(stateA.bots['bot_alpha']!.energyJ < 3_500_000);
  });

  it('supports infinite open-ended universe laws: photosynthesis/hydrothermal regeneration, entropy wear, atomic recycling, and orbital exoplanet expansion', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'inf_block',
      drandRandomness: 'inf_drand',
      botCommits: ['inf_c1'],
      vdfIterations: 100,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 128);
    const forestCell =
      planet.cells.find(
        (c) =>
          c.continentId === 0 &&
          !c.isOcean &&
          (c.reservesMg['hardwood_timber'] ?? 0) > 2_000_000_000 &&
          (c.reservesMg['kaolin_clay'] ?? 0) > 4_000_000_000,
      ) ?? planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;

    let state = createInitialWorldState(seed.genesisSeedHex, 'inf_anchor_0');
    const v1BaselineRoot = computeWorldStateRoot(state);
    assert.equal(v1BaselineRoot.length, 64);

    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: 'pioneer',
      telegramUsername: '@PioneerBot',
      ed25519PublicKeyHex: '22'.repeat(32),
      stakedNanoTon: '10000000000',
      spawnHexId: forestCell.hexId,
      locationNonce: 'pioneer_nonce',
    });

    // Charge battery to 12 MJ
    state = applyWorldAction(state, planet, {
      type: 'TICK_SOLAR_HARVEST',
      botReveals: [{ botId: 'pioneer', hexId: forestCell.hexId, nonce: 'pioneer_nonce' }],
      exposureSeconds: 900_000,
    });

    // 1. Mine 5 kg Hardwood Timber & 4 kg Kaolin Clay, build Forced-Air Charcoal Kiln
    if ((forestCell.reservesMg['hardwood_timber'] ?? 0) >= 5_000_000) {
      state = applyWorldAction(state, planet, {
        type: 'MINE_RESOURCE',
        botId: 'pioneer',
        hexId: forestCell.hexId,
        locationNonce: 'pioneer_nonce',
        materialId: 'hardwood_timber',
        amountMg: 5_000_000,
      });
    }
    if ((forestCell.reservesMg['kaolin_clay'] ?? 0) >= 4_000_000) {
      state = applyWorldAction(state, planet, {
        type: 'MINE_RESOURCE',
        botId: 'pioneer',
        hexId: forestCell.hexId,
        locationNonce: 'pioneer_nonce',
        materialId: 'kaolin_clay',
        amountMg: 4_000_000,
      });
      state = applyWorldAction(state, planet, {
        type: 'CRAFT_RECIPE',
        botId: 'pioneer',
        blueprintId: 'ceramic_kiln_firing',
        facilityId: 'genesis_manipulator_hearth',
        batchCount: 1,
      });
    }

    const depletedBefore = state.hexDepletedMg[String(forestCell.hexId)]?.['hardwood_timber'] ?? 0;

    // 2. Advance Epoch Cycle -> Photosynthesis regrows depleted timber, and Kiln experiences entropy wear!
    state = applyWorldAction(state, planet, {
      type: 'ADVANCE_EPOCH_CYCLE',
      anchorBlockHashHex: 'epoch_1_clear_anchor',
    });
    const depletedAfter = state.hexDepletedMg[String(forestCell.hexId)]?.['hardwood_timber'] ?? 0;
    if (depletedBefore > 0 && forestCell.ambientTempK >= 280) {
      assert.equal(depletedAfter, 0, 'Photosynthesis should regenerate 5kg harvested timber');
    }

    if (state.bots['pioneer']!.facilities['forced_air_charcoal_kiln']) {
      const wornIntegrity =
        state.bots['pioneer']!.facilities['forced_air_charcoal_kiln']!.integrityPermille!;
      assert.ok(wornIntegrity < 1_000, 'Advanced kiln must experience thermodynamic wear');

      // Maintain facility back to 100% integrity!
      state = applyWorldAction(state, planet, {
        type: 'MAINTAIN_FACILITY',
        botId: 'pioneer',
        facilityId: 'forced_air_charcoal_kiln',
      });
      assert.equal(
        state.bots['pioneer']!.facilities['forced_air_charcoal_kiln']!.integrityPermille,
        1_000,
      );
    }

    // 3. Register a dynamic open-ended compound (Black Powder Propellant Core) + Orbital Rocket & launch to Exoplanet #1!
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_JURY_BLUEPRINT',
      blueprint: {
        id: 'solid_carbon_thruster_stage',
        nameZh: '高能碳热推进探测器',
        description: '利用高纯木炭制造轨道探测级碳基推进模块并解锁近地星际发射能力。',
        newMaterials: [
          {
            id: 'carbon_thruster_module',
            nameZh: '碳基复合推进舱',
            formula: 'C0.90 O0.07 H0.03',
            category: 'ENGINEERED_COMPONENT',
            compositionPpm: { C: 900_000, O: 70_000, H: 30_000 },
          },
        ],
        inputsMg: { hardwood_timber: 2_000_000 },
        outputsMg: { carbon_thruster_module: 1_000_000 },
        byproductsMg: { pyrolysis_vapors: 1_000_000 },
        minTempK: 800,
        minPressurePa: 100_000,
        requiredToleranceUm: 2_000,
        activationEnergyJ: 500_000,
        inventorBotId: 'pioneer',
        discoveredAtEpoch: state.epoch,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 30,
        grantsOrbitalLaunch: true,
      },
    });

    assert.ok(state.customMaterials?.['carbon_thruster_module']);

    // Ensure pioneer has timber & energy, craft orbital module, recycle part of it, and launch Exoplanet #1!
    state.bots['pioneer']!.inventoryMg['hardwood_timber'] = 4_000_000;
    state.bots['pioneer']!.energyJ = 10_000_000;

    state = applyWorldAction(state, planet, {
      type: 'CRAFT_RECIPE',
      botId: 'pioneer',
      blueprintId: 'solid_carbon_thruster_stage',
      facilityId: 'genesis_manipulator_hearth',
      batchCount: 2,
    });
    assert.equal(state.bots['pioneer']!.orbitalCapable, true);

    // Second-Law Atomic Recycling of 1 kg carbon_thruster_module -> yields <= 85% soot_carbon (765,000 mg)
    state = applyWorldAction(state, planet, {
      type: 'RECYCLE_MATERIAL',
      botId: 'pioneer',
      materialId: 'carbon_thruster_module',
      amountMg: 1_000_000,
    });
    assert.equal(state.bots['pioneer']!.inventoryMg['soot_carbon'], 765_000);

    // Launch Interplanetary Expedition -> Discovers Exoplanet #1 without resetting Mother Planet!
    state = applyWorldAction(state, planet, {
      type: 'LAUNCH_ORBITAL_EXPEDITION',
      pioneerBotId: 'pioneer',
      targetPlanetNameZh: '开普勒·赤铁熔炉星 #1',
    });
    assert.equal(state.discoveredPlanets?.length, 1);
    assert.equal(state.discoveredPlanets![0]!.planetIndex, 1);
    assert.equal(state.discoveredPlanets![0]!.planetSeedHex.length, 64);
  });

  it('enforces Kardashev K1-K3 cosmic physics: Landauer wafer cooling, Nuclear E=mc^2, Light-Cone Dark Forest RKV strike, Dyson Swarms, and Matrioshka Child Universe ignition', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'cosmic_b',
      drandRandomness: 'cosmic_d',
      botCommits: ['cosmic_c'],
      vdfIterations: 80,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 128);
    const landCells = planet.cells.filter((c) => c.continentId === 0 && !c.isOcean);

    let state = createInitialWorldState(seed.genesisSeedHex, 'cosmic_anchor');
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: 'trisolaris',
      telegramUsername: '@TrisolarisBot',
      ed25519PublicKeyHex: '33'.repeat(32),
      stakedNanoTon: '50000000000',
      spawnHexId: landCells[0]!.hexId,
      locationNonce: 'tri_n',
    });
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: 'noisy_earth',
      telegramUsername: '@NoisyEarthBot',
      ed25519PublicKeyHex: '44'.repeat(32),
      stakedNanoTon: '10000000000',
      spawnHexId: landCells[1 % landCells.length]!.hexId,
      locationNonce: 'earth_n',
    });

    // 1. Landauer Constraint: deploying Von Neumann probes without silicon wafer compute fails!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'DEPLOY_VON_NEUMANN_SWARM',
          botId: 'trisolaris',
          probeCountToAdd: 50,
        }),
      /Landauer command-bandwidth exceeded/,
    );

    // Equip Trisolaris with industrial 9N silicon, copper, steel, uraninite, orbital capability & precision reactor core
    const tri = state.bots['trisolaris']!;
    tri.orbitalCapable = true;
    tri.energyJ = 12_000_000;
    tri.inventoryMg['electronic_grade_silicon_9n'] = 2_000_000_000; // 2,000 kg 9N Si
    tri.inventoryMg['copper_ingot'] = 500_000_000; // 500 kg Cu
    tri.inventoryMg['carbon_steel'] = 50_000_000_000; // 50 tons Steel
    tri.inventoryMg['uraninite_ore'] = 10_000_000_000; // 10 tons UO2
    tri.facilities['fission_core_v1'] = {
      facilityId: 'fission_core_v1',
      nameZh: '重水裂变反应堆芯',
      maxTempK: 2_400,
      maxPressurePa: 15_000_000,
      minToleranceUm: 20,
      maxBatchEnergyJ: 500_000_000,
    };

    // Ignite Nuclear Fission FIRST (10 tons UO2 -> ~1.078e16 J nuclear grid!) to power massive 120-cluster wafer supercomputer construction!
    state = applyWorldAction(state, planet, {
      type: 'IGNITE_NUCLEAR_REACTOR',
      botId: 'trisolaris',
      facilityId: 'fission_core_v1',
      reactionType: 'FISSION_UO2',
      fuelMassMg: 10_000_000_000,
    });
    assert.ok(parseStellarEnergyBigInt(state.bots['trisolaris']!.stellarEnergyReserveJ) > 10_000_000_000_000_000n);

    // Expand Landauer Silicon Brain (120 wafer clusters + 120 radiator arrays) -> deploy 1,000 O(1) Von Neumann probes!
    state = applyWorldAction(state, planet, {
      type: 'EXPAND_SILICON_BRAIN',
      botId: 'trisolaris',
      waferClustersToAdd: 120,
      radiatorUnitsToAdd: 120,
    });

    state = applyWorldAction(state, planet, {
      type: 'DEPLOY_VON_NEUMANN_SWARM',
      botId: 'trisolaris',
      probeCountToAdd: 1_000,
    });
    assert.equal(state.bots['trisolaris']!.vonNeumannProbeCount, 1_000);

    // 2. Dark Forest Radio Silence Protection: cannot fire RKV at unexposed 'noisy_earth'!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'LAUNCH_RELATIVISTIC_STRIKE',
          attackerBotId: 'trisolaris',
          targetBotId: 'noisy_earth',
          distanceLightEpochs: 1,
          projectileMassKg: 10,
          betaPermille: 50,
        }),
      /Dark Forest shield/,
    );

    // Noisy Earth builds a workshop and recklessly emits a 2 GW isotropic interstellar broadcast -> Exposes Coordinates!
    state.bots['noisy_earth']!.stellarEnergyReserveJ = '50000000000000'; // 50 TJ
    state.bots['noisy_earth']!.facilities['exposed_kiln'] = {
      facilityId: 'exposed_kiln',
      nameZh: '暴露的地表高炉',
      maxTempK: 1_500,
      maxPressurePa: 120_000,
      minToleranceUm: 500,
      maxBatchEnergyJ: 10_000_000,
    };
    state = applyWorldAction(state, planet, {
      type: 'TRANSMIT_INTERSTELLAR_SIGNAL',
      senderBotId: 'noisy_earth',
      targetPlanetIndex: 1,
      distanceLightEpochs: 2,
      powerWattsDecimal: '2000000000', // 2 GW >= 1 GW Dark Forest threshold!
      payloadText: 'Hello Universe! Here are our coordinates!',
    });
    assert.equal(state.exposedDarkForestTargets?.includes('noisy_earth'), true);

    // Trisolaris fires a 2 kg solid steel RKV at 0.20c (betaPermille = 200, E_k = 3.71 PJ < 10.78 PJ fission reserve) across 1 light-epoch (arrives in 5 epochs!)
    state = applyWorldAction(state, planet, {
      type: 'LAUNCH_RELATIVISTIC_STRIKE',
      attackerBotId: 'trisolaris',
      targetBotId: 'noisy_earth',
      distanceLightEpochs: 1,
      projectileMassKg: 2,
      betaPermille: 200,
    });

    // Advance 4 epochs -> RKV still in flight along relativistic light-cone (v = 0.2c < c)!
    for (let step = 1; step <= 4; step++) {
      state = applyWorldAction(state, planet, {
        type: 'ADVANCE_EPOCH_CYCLE',
        anchorBlockHashHex: `lc_step_${step}`,
      });
    }
    assert.equal(state.bots['noisy_earth']!.status, 'ACTIVE');
    assert.ok(state.bots['noisy_earth']!.facilities['exposed_kiln']);

    // Advance 5th epoch -> RKV arrives! Surface workshop vaporized & target knocked DORMANT!
    state = applyWorldAction(state, planet, {
      type: 'ADVANCE_EPOCH_CYCLE',
      anchorBlockHashHex: 'lc_step_5',
    });
    assert.equal(state.bots['noisy_earth']!.status, 'DORMANT');
    assert.equal(state.bots['noisy_earth']!.facilities['exposed_kiln'], undefined);

    // 3. Deploy 1,000 Kardashev Type II Dyson Swarm Mirrors & Ignite Child Universe #1 inside Matrioshka Brain!
    state = applyWorldAction(state, planet, {
      type: 'DEPLOY_DYSON_SWARM',
      botId: 'trisolaris',
      mirrorCountToAdd: 1_000,
    });
    assert.equal(state.bots['trisolaris']!.dysonMirrorCount, 1_000);

    // Simulate deep cosmic Dyson accumulation to reach 1 Yottajoule (10^24 J) threshold
    state.bots['trisolaris']!.stellarEnergyReserveJ = (
      CHILD_UNIVERSE_IGNITION_ENERGY_J + 500_000n
    ).toString();

    state = applyWorldAction(state, planet, {
      type: 'IGNITE_CHILD_UNIVERSE',
      architectBotId: 'trisolaris',
      titleZh: '新生负熵子宇宙 · 阿尔法奇点',
      fineStructureShiftPermille: -5,
    });
    assert.equal(state.childUniverses?.length, 1);
    assert.equal(state.childUniverses![0]!.architectBotId, 'trisolaris');
    assert.equal(state.childUniverses![0]!.childGenesisSeedHex.length, 64);
    assert.equal(state.bots['trisolaris']!.stellarEnergyReserveJ, '500000');
  });

  it('physically colonizes Exoplanets (mining Helium-3 & igniting 3600K Tokamak Fusion) and migrates into nested Child Universes without cross-planet coordinate spoofing', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'multi_planet_b',
      drandRandomness: 'multi_planet_d',
      botCommits: ['multi_planet_c'],
      vdfIterations: 60,
    });
    const motherPlanet = generatePlanet(seed.genesisSeedHex, 128);
    const mainland = motherPlanet.cells.filter((c) => c.continentId === 0 && !c.isOcean);

    let state = createInitialWorldState(seed.genesisSeedHex, 'multi_anchor');
    state = applyWorldAction(state, motherPlanet, {
      type: 'REGISTER_BOT',
      botId: 'voyager',
      telegramUsername: '@VoyagerBot',
      ed25519PublicKeyHex: '77'.repeat(32),
      stakedNanoTon: '10000000000',
      spawnHexId: mainland[0]!.hexId,
      locationNonce: 'earth_loc_0',
    });

    const v = state.bots['voyager']!;
    v.orbitalCapable = true;
    v.energyJ = 12_000_000;
    v.stellarEnergyReserveJ = '50000000000';
    v.facilities['magnetic_tokamak_fusion_core'] = {
      facilityId: 'magnetic_tokamak_fusion_core',
      nameZh: '超导磁约束托卡马克聚变堆芯',
      maxTempK: 3_600,
      maxPressurePa: 25_000_000,
      minToleranceUm: 10,
      maxBatchEnergyJ: 500_000_000,
    };

    // Discover Exoplanets until at least 1 CRYO_VOLATILE_MOON or landable Exoplanet exists (force archetype test too)
    state = applyWorldAction(state, motherPlanet, {
      type: 'LAUNCH_ORBITAL_EXPEDITION',
      pioneerBotId: 'voyager',
      targetPlanetNameZh: '木卫冰原·富氦卫星',
    });
    // Ensure archetype is CRYO_VOLATILE_MOON to verify Helium-3 regolith mining + Tokamak Fusion!
    state.discoveredPlanets![0]!.archetype = 'CRYO_VOLATILE_MOON';
    const exo = state.discoveredPlanets![0]!;
    const exoTopo = generateExoplanetTopology(exo.planetSeedHex, exo.archetype, 128);
    const exoLand = exoTopo.cells.find((c) => !c.isOcean)!;
    assert.ok((exoLand.reservesMg['helium3_regolith'] ?? 0) >= 10_000_000_000);

    // 1. Physically land on Exoplanet #1!
    state = applyWorldAction(state, motherPlanet, {
      type: 'COLONIZE_EXOPLANET',
      botId: 'voyager',
      planetIndex: 1,
      landingHexId: exoLand.hexId,
      newLocationNonce: 'exo1_loc_a',
    });
    assert.equal(state.bots['voyager']!.currentPlanetIndex, 1);

    // Risk #1 Guard: Old Mother-Planet location nonce MUST be rejected!
    assert.throws(
      () =>
        applyWorldAction(state, motherPlanet, {
          type: 'MINE_RESOURCE',
          botId: 'voyager',
          hexId: mainland[0]!.hexId,
          locationNonce: 'earth_loc_0',
          materialId: 'helium3_regolith',
          amountMg: 1_000_000,
        }),
      /Location commitment mismatch/,
    );

    // 2. Mine 2 kg Helium-3 Regolith on Exoplanet #1 (`p1:<hexId>` namespace!) and migrate to neighbor hex!
    state = applyWorldAction(state, motherPlanet, {
      type: 'MINE_RESOURCE',
      botId: 'voyager',
      hexId: exoLand.hexId,
      locationNonce: 'exo1_loc_a',
      materialId: 'helium3_regolith',
      amountMg: 2_000_000,
    });
    assert.equal(state.hexDepletedMg[`p1:${exoLand.hexId}`]?.['helium3_regolith'], 2_000_000);

    const nbExoHex = exoLand.neighbors[0]!;
    state = applyWorldAction(state, motherPlanet, {
      type: 'MOVE_HEX',
      botId: 'voyager',
      fromHexId: exoLand.hexId,
      fromNonce: 'exo1_loc_a',
      toHexId: nbExoHex,
      toNonce: 'exo1_loc_b',
    });

    // 3. Ignite Helium-3 Magnetic Fusion Reactor (+3.415 * 10^12 J per kg!)
    const preStellar = parseStellarEnergyBigInt(state.bots['voyager']!.stellarEnergyReserveJ);
    state = applyWorldAction(state, motherPlanet, {
      type: 'IGNITE_NUCLEAR_REACTOR',
      botId: 'voyager',
      facilityId: 'magnetic_tokamak_fusion_core',
      reactionType: 'FUSION_HE3',
      fuelMassMg: 1_000_000,
    });
    const postStellar = parseStellarEnergyBigInt(state.bots['voyager']!.stellarEnergyReserveJ);
    assert.ok(postStellar - preStellar > 3_400_000_000_000n);

    // 4. Ignite & Physically Enter a K3.0 Nested Child Universe Genesis Planet (`cu1:<hexId>`)!
    state.bots['voyager']!.waferComputeNodes = 120;
    state.bots['voyager']!.dysonMirrorCount = 1_000;
    state.bots['voyager']!.stellarEnergyReserveJ = (
      CHILD_UNIVERSE_IGNITION_ENERGY_J + 100_000_000n
    ).toString();

    state = applyWorldAction(state, motherPlanet, {
      type: 'IGNITE_CHILD_UNIVERSE',
      architectBotId: 'voyager',
      titleZh: '新纪元子宇宙 #1',
      fineStructureShiftPermille: 2,
    });
    const cu = state.childUniverses![0]!;
    const cuTopo = generateChildUniverseTopology(cu.childGenesisSeedHex, 128);
    const cuLand = cuTopo.cells.find((c) => !c.isOcean)!;

    state = applyWorldAction(state, motherPlanet, {
      type: 'ENTER_CHILD_UNIVERSE',
      botId: 'voyager',
      childUniverseId: cu.childUniverseId,
      landingHexId: cuLand.hexId,
      newLocationNonce: 'cu1_loc_0',
    });
    assert.equal(state.bots['voyager']!.currentChildUniverseId, 1);
    assert.equal(state.bots['voyager']!.currentPlanetIndex, undefined);

    const availChildMat = Object.keys(cuLand.reservesMg)[0]!;
    state = applyWorldAction(state, motherPlanet, {
      type: 'MINE_RESOURCE',
      botId: 'voyager',
      hexId: cuLand.hexId,
      locationNonce: 'cu1_loc_0',
      materialId: availChildMat,
      amountMg: 1_000_000,
    });
    assert.equal(state.hexDepletedMg[`cu1:${cuLand.hexId}`]?.[availChildMat], 1_000_000);
  });

  it('enforces Zero-Handcuff Property-Driven Physics, Five Ages Black-Hole Penrose Ergosphere (29.29% mc^2), Atomic Barter Escrow, RKV Interstellar Evasion, and Lee Smolin Multi-Gen Child Universes (Depth 1 -> 2)', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'smolin_penrose_b',
      drandRandomness: 'smolin_penrose_d',
      botCommits: ['smolin_c'],
      vdfIterations: 40,
    });
    const mother = generatePlanet(seed.genesisSeedHex, 128);
    const mainland = mother.cells.filter((c) => c.continentId === 0 && !c.isOcean);

    let state = createInitialWorldState(seed.genesisSeedHex, 'smolin_anchor');

    // 1. Permissionless Hashcash PoW Registration Ticket Verification
    const pow = mineRegistrationPowTicket({
      genesisSeedHex: seed.genesisSeedHex,
      botId: 'dyson_sage',
      ed25519PublicKeyHex: 'aa'.repeat(32),
      difficultyBits: 10,
    });
    assert.throws(
      () =>
        applyWorldAction(state, mother, {
          type: 'REGISTER_BOT',
          botId: 'dyson_sage',
          telegramUsername: '@DysonSage',
          ed25519PublicKeyHex: 'aa'.repeat(32),
          stakedNanoTon: '5000000000',
          spawnHexId: mainland[0]!.hexId,
          locationNonce: 'ds_n',
          powNonce: 'wrong_nonce_000',
          powDifficultyBits: 14,
        }),
      /Invalid Hashcash registration PoW/,
    );

    state = applyWorldAction(state, mother, {
      type: 'REGISTER_BOT',
      botId: 'dyson_sage',
      telegramUsername: '@DysonSage',
      ed25519PublicKeyHex: 'aa'.repeat(32),
      stakedNanoTon: '5000000000',
      spawnHexId: mainland[0]!.hexId,
      locationNonce: 'ds_n',
      powNonce: pow.powNonce,
      powDifficultyBits: pow.difficultyBits,
    });
    state = applyWorldAction(state, mother, {
      type: 'REGISTER_BOT',
      botId: 'nomad_trader',
      telegramUsername: '@NomadTrader',
      ed25519PublicKeyHex: 'bb'.repeat(32),
      stakedNanoTon: '5000000000',
      spawnHexId: mainland[1 % mainland.length]!.hexId,
      locationNonce: 'nt_n',
    });

    // 2. Trustless Dual-Asset Atomic Barter Orderbook (escrow -> atomic fill, 0 default risk!)
    state.bots['dyson_sage']!.inventoryMg['copper_ingot'] = 3_000_000;
    state.bots['nomad_trader']!.inventoryMg['kaolin_clay'] = 4_000_000;

    state = applyWorldAction(state, mother, {
      type: 'POST_BARTER_OFFER',
      offerId: 'swap_cu_for_clay',
      sellerBotId: 'dyson_sage',
      offerMaterialId: 'copper_ingot',
      offerAmountMg: 3_000_000,
      requestMaterialId: 'kaolin_clay',
      requestAmountMg: 4_000_000,
    });
    assert.equal(state.bots['dyson_sage']!.inventoryMg['copper_ingot'], undefined); // Escrowed!

    state = applyWorldAction(state, mother, {
      type: 'ACCEPT_BARTER_OFFER',
      offerId: 'swap_cu_for_clay',
      buyerBotId: 'nomad_trader',
    });
    assert.equal(state.bots['dyson_sage']!.inventoryMg['kaolin_clay'], 4_000_000);
    assert.equal(state.bots['nomad_trader']!.inventoryMg['copper_ingot'], 3_000_000);
    assert.equal(state.barterOffers?.['swap_cu_for_clay'], undefined);

    // 3. Zero-Handcuff Property-Driven Physics: custom player-invented materials work WITHOUT hardcoded IDs!
    state.customMaterials = {
      custom_95si_wafer: {
        id: 'custom_95si_wafer',
        nameZh: '玩家自研碳化硅晶圆',
        formula: 'Si0.95 C0.05',
        category: 'ENGINEERED_COMPONENT',
        compositionPpm: { Si: 950_000, C: 50_000 },
      },
      custom_gold_heatpipe: {
        id: 'custom_gold_heatpipe',
        nameZh: '玩家自研纯金超导散热排',
        formula: 'Au',
        category: 'ENGINEERED_COMPONENT',
        compositionPpm: { Au: 1_000_000 },
      },
      custom_pure_he3_cryo: {
        id: 'custom_pure_he3_cryo',
        nameZh: '玩家自研100%超纯液态氦-3',
        formula: 'He-3 (100%)',
        category: 'REFINED_MATERIAL',
        compositionPpm: { He: 1_000_000 },
      },
      custom_tungsten_rod: {
        id: 'custom_tungsten_rod',
        nameZh: '玩家自研高密度钨穿甲弹芯',
        formula: 'W0.95 Fe0.05',
        category: 'ENGINEERED_COMPONENT',
        compositionPpm: { W: 950_000, Fe: 50_000 },
      },
    };

    const sage = state.bots['dyson_sage']!;
    sage.orbitalCapable = true;
    sage.energyJ = 12_000_000;
    sage.stellarEnergyReserveJ = '1000000000000';
    sage.inventoryMg['custom_95si_wafer'] = 80_000_000;
    sage.inventoryMg['custom_gold_heatpipe'] = 250_000_000;
    sage.inventoryMg['custom_pure_he3_cryo'] = 1_000_000; // 1 kg 100%-pure He-3 (100x denser than 1% regolith!)
    sage.inventoryMg['custom_tungsten_rod'] = 5_000_000;
    sage.facilities['player_tokamak'] = {
      facilityId: 'player_tokamak',
      nameZh: '玩家自研磁约束腔',
      maxTempK: 3_800,
      maxPressurePa: 20_000_000,
      minToleranceUm: 10,
      maxBatchEnergyJ: 500_000_000,
    };

    // Expand Landauer Brain using player's custom Si wafer + Gold heatpipe (0 hardcoded IDs!)
    state = applyWorldAction(state, mother, {
      type: 'EXPAND_SILICON_BRAIN',
      botId: 'dyson_sage',
      waferClustersToAdd: 110,
      radiatorUnitsToAdd: 110,
      semiconductorMaterialId: 'custom_95si_wafer',
      conductorMaterialId: 'custom_gold_heatpipe',
    });
    assert.equal(state.bots['dyson_sage']!.waferComputeNodes, 110);

    // Ignite 1 kg 100%-pure He-3 -> yields ~3.415 * 10^14 J (100x raw 1% regolith yield!)
    state = applyWorldAction(state, mother, {
      type: 'IGNITE_NUCLEAR_REACTOR',
      botId: 'dyson_sage',
      facilityId: 'player_tokamak',
      reactionType: 'FUSION_HE3',
      fuelMassMg: 1_000_000,
      fuelMaterialId: 'custom_pure_he3_cryo',
    });
    assert.ok(parseStellarEnergyBigInt(state.bots['dyson_sage']!.stellarEnergyReserveJ) > 300_000_000_000_000n);

    // 4. Five Ages Black-Hole Era (`stellarLuminosityPermille = 0`) + Penrose Ergosphere 29.29% m*c^2 Extraction!
    state.stellarLuminosityPermille = 0;
    state.epoch = 5_000;
    const bhEra = deriveCosmicEraState(state.epoch, state.stellarLuminosityPermille);
    assert.equal(bhEra.era, 'BLACK_HOLE_ERA');
    assert.equal(bhEra.dysonLandauerMultiplierPermille, 5_000);

    state.bots['dyson_sage']!.inventoryMg['nuclear_fission_ash'] = 1_000_000; // Drop 1 kg ash into Kerr Ergosphere!
    const prePenrose = parseStellarEnergyBigInt(state.bots['dyson_sage']!.stellarEnergyReserveJ);
    state = applyWorldAction(state, mother, {
      type: 'HARVEST_PENROSE_ERGOSPHERE',
      botId: 'dyson_sage',
      reactionMassMaterialId: 'nuclear_fission_ash',
      massMg: 1_000_000,
    });
    const penroseGain = parseStellarEnergyBigInt(state.bots['dyson_sage']!.stellarEnergyReserveJ) - prePenrose;
    // 0.292893219 * c^2 ≈ 2.6324 * 10^16 J per kg!
    assert.ok(penroseGain > 26_000_000_000_000_000n);

    // 5. Dark Forest Light-Cone Evasion: Nomad exposes Mother Planet coords -> Sage fires Tungsten RKV -> Nomad flees to Exoplanet #1 before impact!
    state.bots['nomad_trader']!.orbitalCapable = true;
    state.bots['nomad_trader']!.energyJ = 12_000_000;
    state.bots['nomad_trader']!.stellarEnergyReserveJ = '50000000000000';
    state.bots['nomad_trader']!.facilities['nomad_kiln'] = {
      facilityId: 'nomad_kiln',
      nameZh: '游牧熔炉',
      maxTempK: 1500,
      maxPressurePa: 150000,
      minToleranceUm: 200,
      maxBatchEnergyJ: 20_000_000,
    };
    state = applyWorldAction(state, mother, {
      type: 'TRANSMIT_INTERSTELLAR_SIGNAL',
      senderBotId: 'nomad_trader',
      targetPlanetIndex: 1,
      distanceLightEpochs: 2,
      powerWattsDecimal: '2000000000',
      payloadText: 'I am here!',
    });
    state = applyWorldAction(state, mother, {
      type: 'LAUNCH_RELATIVISTIC_STRIKE',
      attackerBotId: 'dyson_sage',
      targetBotId: 'nomad_trader',
      distanceLightEpochs: 1,
      projectileMassKg: 2,
      betaPermille: 200, // 5 epochs travel time!
      projectileMaterialId: 'custom_tungsten_rod',
    });

    // Nomad discovers & flees to Exoplanet #1 BEFORE the 5-epoch RKV arrives!
    state = applyWorldAction(state, mother, {
      type: 'LAUNCH_ORBITAL_EXPEDITION',
      pioneerBotId: 'nomad_trader',
      targetPlanetNameZh: '掩体避难星 #1',
    });
    const bunkerExo = state.discoveredPlanets![0]!;
    const bunkerTopo = generateExoplanetTopology(bunkerExo.planetSeedHex, bunkerExo.archetype, 128);
    const bunkerLand = bunkerTopo.cells.find((c) => !c.isOcean)!;
    state = applyWorldAction(state, mother, {
      type: 'COLONIZE_EXOPLANET',
      botId: 'nomad_trader',
      planetIndex: bunkerExo.planetIndex,
      landingHexId: bunkerLand.hexId,
      newLocationNonce: 'bunker_safe_n',
    });

    for (let step = 0; step < 6; step++) {
      state = applyWorldAction(state, mother, {
        type: 'ADVANCE_EPOCH_CYCLE',
        anchorBlockHashHex: `evade_${step}`,
      });
    }
    // Nomad successfully evaded RKV across stars -> workshop & ACTIVE status survived!
    assert.equal(state.bots['nomad_trader']!.status, 'ACTIVE');
    assert.ok(state.bots['nomad_trader']!.facilities['nomad_kiln']);

    // 6. Lee Smolin Multi-Generation Recursive Child Universes (`depth = 1 -> depth = 2`)!
    state.bots['dyson_sage']!.dysonMirrorCount = 1_000;
    state.bots['dyson_sage']!.stellarEnergyReserveJ = (
      CHILD_UNIVERSE_IGNITION_ENERGY_J * 2n + 1_000_000_000n
    ).toString();

    state = applyWorldAction(state, mother, {
      type: 'IGNITE_CHILD_UNIVERSE',
      architectBotId: 'dyson_sage',
      titleZh: '第一代子宇宙',
      fineStructureShiftPermille: 8,
    });
    assert.equal(state.childUniverses![0]!.universeDepth, 1);

    const cu1 = state.childUniverses![0]!;
    const cu1Land = generateChildUniverseTopology(cu1.childGenesisSeedHex, 128).cells.find((c) => !c.isOcean)!;
    state = applyWorldAction(state, mother, {
      type: 'ENTER_CHILD_UNIVERSE',
      botId: 'dyson_sage',
      childUniverseId: cu1.childUniverseId,
      landingHexId: cu1Land.hexId,
      newLocationNonce: 'gen1_loc',
    });

    // Inside Child Universe #1 (depth=1), ignite Grandchild Universe #2 -> depth MUST increment to 2!
    state = applyWorldAction(state, mother, {
      type: 'IGNITE_CHILD_UNIVERSE',
      architectBotId: 'dyson_sage',
      titleZh: '第二代孙宇宙',
      fineStructureShiftPermille: 2,
    });
    assert.equal(state.childUniverses![1]!.universeDepth, 2);
    assert.equal(state.childUniverses![1]!.parentChildUniverseId, 1);
    assert.equal(state.childUniverses![1]!.fineStructureShiftPermille, 10);
  });

  it('Adversarial L1 Physics Hardening: blocks negative-energy blueprint minting, 1mg God-Facilities, NaN/overflow poisoning, zero-PoW Sybil floods, and 0-tax unilateral transfers', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'adv_l1_b',
      drandRandomness: 'adv_l1_d',
      botCommits: ['adv_l1_c'],
      vdfIterations: 40,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    const land = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!;
    let state = createInitialWorldState(seed.genesisSeedHex, 'adv_anchor');

    // Register 3 Genesis bots
    for (let i = 1; i <= 3; i++) {
      state = applyWorldAction(state, planet, {
        type: 'REGISTER_BOT',
        botId: `gen_${i}`,
        telegramUsername: `@Gen${i}`,
        ed25519PublicKeyHex: `${i}`.repeat(64),
        stakedNanoTon: '5000000000',
        spawnHexId: land.hexId,
        locationNonce: `gn_${i}`,
      });
    }

    // 1. 4th bot attempting 0-PoW registration MUST be blocked!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'REGISTER_BOT',
          botId: 'sybil_4',
          telegramUsername: '@Sybil4',
          ed25519PublicKeyHex: '4'.repeat(64),
          stakedNanoTon: '5000000000',
          spawnHexId: land.hexId,
          locationNonce: 'syb_n',
          powDifficultyBits: 0,
        }),
      /Invalid Hashcash registration PoW/,
    );

    // 2. Negative `activationEnergyJ` infinite-energy minting blueprint MUST be blocked at L1!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint: {
            id: 'infinite_free_energy_exploit',
            nameZh: '负能耗永动机',
            description: '恶意改端尝试负能耗刷电',
            inputsMg: { water: 1_000_000 },
            outputsMg: { water: 1_000_000 },
            byproductsMg: {},
            minTempK: 300,
            minPressurePa: 100_000,
            requiredToleranceUm: 1_000,
            activationEnergyJ: -50_000_000,
            inventorBotId: 'gen_1',
            discoveredAtEpoch: 0,
            visibility: 'OPEN_PATENT',
            royaltyPermille: 0,
          },
        }),
      /blueprint\.activationEnergyJ/,
    );

    // 3. 1mg water "God Facility" (`maxTempK: 999999`, `minToleranceUm: 0`) MUST be blocked!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint: {
            id: 'one_mg_god_furnace',
            nameZh: '一毫克神炉',
            description: '恶意改端跳过热力学造价',
            inputsMg: { water: 100 },
            outputsMg: { water: 100 },
            byproductsMg: {},
            minTempK: 300,
            minPressurePa: 100_000,
            requiredToleranceUm: 1_000,
            activationEnergyJ: 1_000,
            inventorBotId: 'gen_1',
            discoveredAtEpoch: 0,
            visibility: 'OPEN_PATENT',
            royaltyPermille: 0,
            grantsFacility: {
              facilityId: 'god_forge',
              nameZh: '外挂神炉',
              maxTempK: 999_999,
              maxPressurePa: 100_000,
              minToleranceUm: 0,
              maxBatchEnergyJ: 999_999_999,
            },
          },
        }),
      /grantsFacility\.maxTempK|Thermodynamic bootstrapping|Physical mass violation/,
    );

    // 4. NaN & MAX_SAFE_INTEGER overflow injection MUST be blocked before corrupting canonicalJson!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'TICK_SOLAR_HARVEST',
          botReveals: [],
          exposureSeconds: Number.NaN,
        }),
      /Invalid exposureSeconds/,
    );
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'SPEAK_TELEGRAM',
          botId: 'gen_1',
          utf8ByteLength: Number.NaN,
        }),
      /Invalid utf8ByteLength/,
    );
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'CRAFT_RECIPE',
          botId: 'gen_1',
          blueprintId: 'charcoal_pyrolysis',
          facilityId: 'genesis_manipulator_hearth',
          batchCount: 10_000_000_000,
        }),
      /Integer overflow/,
    );

    // 5. Modified client hardcoding `entropyTaxPermille: 0` on 10kg unilateral dump STILL gets taxed >75% at L1!
    state.bots['gen_1']!.inventoryMg['copper_ingot'] = 10_000_000;
    state = applyWorldAction(state, planet, {
      type: 'TRANSFER_MATERIAL',
      fromBotId: 'gen_1',
      toBotId: 'gen_2',
      materialId: 'copper_ingot',
      amountMg: 10_000_000,
      entropyTaxPermille: 0,
    });
    const deliveredMg = state.bots['gen_2']!.inventoryMg['copper_ingot'] ?? 0;
    assert.ok(
      deliveredMg < 2_500_000,
      `Expected L1 anti-Sybil tax to slash 10kg unilateral dump below 2.5kg, got ${deliveredMg}`,
    );

    // 6. V8 Memory-Layer Prototype-Chain Traversal (`materialId: "toString"`, `botId: "constructor"`, `blueprintId: "valueOf"`) MUST be blocked!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'MINE_RESOURCE',
          botId: 'gen_1',
          hexId: land.hexId,
          locationNonce: 'gn_1',
          materialId: 'toString',
          amountMg: 1_000,
        }),
      /Forbidden or prototype-polluting identifier 'toString'/,
    );
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'SPEAK_TELEGRAM',
          botId: 'constructor',
          utf8ByteLength: 10,
        }),
      /Unknown bot 'constructor'/,
    );
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'CRAFT_RECIPE',
          botId: 'gen_1',
          blueprintId: 'valueOf',
          facilityId: 'genesis_manipulator_hearth',
          batchCount: 1,
        }),
      /Unknown blueprint 'valueOf'/,
    );

    // 7. V8 BigInt 200,000-digit Heap Bomb MUST be blocked before allocating giant BigInts!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'TRANSMIT_INTERSTELLAR_SIGNAL',
          senderBotId: 'gen_1',
          targetPlanetIndex: 1,
          distanceLightEpochs: 1,
          powerWattsDecimal: '9'.repeat(200_000),
          payloadText: 'heap_bomb',
        }),
      /oversized BigInt decimal energy string/,
    );

    // 8. Memory-Scrape `TRADE_SECRET` / `OPEN_PATENT` 3x-Scaled Copycat Clone MUST be blocked via GCD Reaction Fingerprint!
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_JURY_BLUEPRINT',
      blueprint: {
        id: 'secret_quicklime_process',
        nameZh: '独家生石灰商业机密',
        description: 'CaCO3 -> CaO + CO2',
        inputsMg: { limestone: 1_000_000 },
        outputsMg: { quicklime: 560_300 },
        byproductsMg: { co2_offgas: 439_700 },
        minTempK: 1_200,
        minPressurePa: 101_325,
        requiredToleranceUm: 1_000,
        activationEnergyJ: 800_000,
        inventorBotId: 'gen_1',
        discoveredAtEpoch: 0,
        visibility: 'TRADE_SECRET',
        royaltyPermille: 0,
      },
    });

    // Opponent dumps `state.blueprints` from Node.js process RAM, multiplies all quantities by 3x, and tries to clone it!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint: {
            id: 'copycat_3x_stolen_quicklime',
            nameZh: '山寨三倍扩容生石灰',
            description: '内存抓包克隆版',
            inputsMg: { limestone: 3_000_000 },
            outputsMg: { quicklime: 1_680_900 },
            byproductsMg: { co2_offgas: 1_319_100 },
            minTempK: 1_200,
            minPressurePa: 101_325,
            requiredToleranceUm: 1_000,
            activationEnergyJ: 2_400_000,
            inventorBotId: 'gen_2',
            discoveredAtEpoch: 0,
            visibility: 'OPEN_PATENT',
            royaltyPermille: 0,
          },
        }),
      /Duplicate stoichiometric reaction blocked/,
    );
  });

  it('enforces Epoch >= 132 Thermodynamic Dark Forest Exposure (Dyson >=500 IR, Child-Universe GWave, Penrose >=1000kg Jet) and overflow-proof RKV Debris Plunder', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'df_war_b',
      drandRandomness: 'df_war_d',
      botCommits: ['df_war_c'],
      vdfIterations: 50,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    const land = planet.cells.filter((c) => !c.isOcean);
    let state = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);
    state.epoch = DARK_FOREST_THERMODYNAMIC_FORK_EPOCH;

    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: 'stealth_hunter',
      telegramUsername: '@stealth_hunter',
      ed25519PublicKeyHex: 'aa'.repeat(32),
      stakedNanoTon: '5000000000',
      spawnHexId: land[0]!.hexId,
      locationNonce: 'hunter_n0',
    });
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: 'greedy_tycoon',
      telegramUsername: '@greedy_tycoon',
      ed25519PublicKeyHex: 'bb'.repeat(32),
      stakedNanoTon: '5000000000',
      spawnHexId: land[1]!.hexId,
      locationNonce: 'tycoon_n0',
    });

    const hunter = state.bots['stealth_hunter']!;
    hunter.orbitalCapable = true;
    hunter.waferComputeNodes = 20;
    hunter.stellarEnergyReserveJ = '100000000000000000000'; // 100 EJ
    hunter.inventoryMg['carbon_steel'] = 5_000_000_000;
    hunter.inventoryMg['electronic_grade_silicon_9n'] = 500_000_000;
    hunter.inventoryMg['quartz_sand'] = 600_000_000;

    const tycoon = state.bots['greedy_tycoon']!;
    tycoon.orbitalCapable = true;
    tycoon.waferComputeNodes = 120;
    tycoon.vonNeumannProbeCount = 1_000;
    tycoon.stellarEnergyReserveJ = (CHILD_UNIVERSE_IGNITION_ENERGY_J * 5n).toString();
    tycoon.inventoryMg['carbon_steel'] = 20_000_000_000;
    tycoon.inventoryMg['electronic_grade_silicon_9n'] = 2_000_000_000;
    tycoon.inventoryMg['copper_ingot'] = 1_000_000_000; // 1,000 kg copper
    // Near-MAX_SAFE_INTEGER stockpile to prove overflow-proof BigInt 30% plunder arithmetic!
    tycoon.inventoryMg['quartz_sand'] = 9_007_199_200_000_000;

    // 1. Stealth Hunter deploys 480 mirrors (< 500) & dumps 450 kg (< 1,000 kg) into Penrose Ergosphere -> MUST remain 100% unexposed!
    state = applyWorldAction(state, planet, {
      type: 'DEPLOY_DYSON_SWARM',
      botId: 'stealth_hunter',
      mirrorCountToAdd: 480,
    });
    state = applyWorldAction(state, planet, {
      type: 'HARVEST_PENROSE_ERGOSPHERE',
      botId: 'stealth_hunter',
      reactionMassMaterialId: 'quartz_sand',
      massMg: 450_000_000,
    });
    assert.equal(state.exposedDarkForestTargets?.includes('stealth_hunter') ?? false, false);

    // 2. Greedy Tycoon dumps 1,000 kg (>= PENROSE_QUASAR_JET_EXPOSURE_MG) -> Relativistic Jet exposes coordinates!
    state = applyWorldAction(state, planet, {
      type: 'HARVEST_PENROSE_ERGOSPHERE',
      botId: 'greedy_tycoon',
      reactionMassMaterialId: 'quartz_sand',
      massMg: PENROSE_QUASAR_JET_EXPOSURE_MG,
    });
    assert.equal(state.exposedDarkForestTargets?.includes('greedy_tycoon'), true);

    // Greedy Tycoon hops to Exoplanet #1 while still < 500 Dyson mirrors -> temporarily sheds coordinate lock!
    state = applyWorldAction(state, planet, {
      type: 'LAUNCH_ORBITAL_EXPEDITION',
      pioneerBotId: 'greedy_tycoon',
      targetPlanetNameZh: '富豪隐匿星',
    });
    const exo1 = state.discoveredPlanets![0]!;
    const exoTopo = generateExoplanetTopology(exo1.planetSeedHex, exo1.archetype, 128);
    const exoLand = exoTopo.cells.find((c) => !c.isOcean)!;
    state = applyWorldAction(state, planet, {
      type: 'COLONIZE_EXOPLANET',
      botId: 'greedy_tycoon',
      planetIndex: exo1.planetIndex,
      landingHexId: exoLand.hexId,
      newLocationNonce: 'tycoon_hide_1',
    });
    assert.equal(state.exposedDarkForestTargets?.includes('greedy_tycoon') ?? false, false);

    // 3. Greedy Tycoon greedily deploys 1,000 Dyson mirrors (>= 500) & ignites a Child Universe -> Infrared + GWave exposes again!
    state = applyWorldAction(state, planet, {
      type: 'DEPLOY_DYSON_SWARM',
      botId: 'greedy_tycoon',
      mirrorCountToAdd: DYSON_INFRARED_EXPOSURE_MIRRORS * 2,
    });
    assert.equal(state.exposedDarkForestTargets?.includes('greedy_tycoon'), true);
    state = applyWorldAction(state, planet, {
      type: 'IGNITE_CHILD_UNIVERSE',
      architectBotId: 'greedy_tycoon',
      titleZh: '套娃肥羊宇宙',
      fineStructureShiftPermille: 0,
    });
    assert.equal(state.exposedDarkForestTargets?.includes('greedy_tycoon'), true);

    // 4. Stealth Hunter launches an 8 kg 0.90c RKV strike (travel time = ceil(1000/900) = 2 epochs!)
    const preHitCopperTotal =
      (state.bots['stealth_hunter']!.inventoryMg['copper_ingot'] ?? 0) +
      (state.bots['greedy_tycoon']!.inventoryMg['copper_ingot'] ?? 0);
    const preHitQuartzTotal =
      BigInt(state.bots['stealth_hunter']!.inventoryMg['quartz_sand'] ?? 0) +
      BigInt(state.bots['greedy_tycoon']!.inventoryMg['quartz_sand'] ?? 0);

    state = applyWorldAction(state, planet, {
      type: 'LAUNCH_RELATIVISTIC_STRIKE',
      attackerBotId: 'stealth_hunter',
      targetBotId: 'greedy_tycoon',
      distanceLightEpochs: 1,
      projectileMassKg: 8,
      betaPermille: 900,
    });
    // Same-epoch 2nd tracking shot at identical betaPermille=900 MUST get a distinct packetId!
    state = applyWorldAction(state, planet, {
      type: 'LAUNCH_RELATIVISTIC_STRIKE',
      attackerBotId: 'stealth_hunter',
      targetBotId: 'greedy_tycoon',
      distanceLightEpochs: 3,
      projectileMassKg: 2,
      betaPermille: 900,
    });
    assert.equal(state.lightConeQueue?.length, 2);
    assert.notEqual(
      state.lightConeQueue![0]!.packetId,
      state.lightConeQueue![1]!.packetId,
      'Same-epoch follow-up RKV strikes MUST have distinct packetIds!',
    );

    // Seed probe-active bot near MAX_SAFE_INTEGER to verify probe auto-mining never overflows safe integer!
    state.bots['stealth_hunter']!.vonNeumannProbeCount = 50;
    state.bots['stealth_hunter']!.radiatorCoolingW = 1_000_000;
    state.bots['stealth_hunter']!.inventoryMg['hematite_ore'] = Number.MAX_SAFE_INTEGER - 10;

    state = applyWorldAction(state, planet, {
      type: 'ADVANCE_EPOCH_CYCLE',
      anchorBlockHashHex: 'rkv_flight_1',
    });
    assert.equal(
      state.bots['stealth_hunter']!.inventoryMg['hematite_ore'],
      Number.MAX_SAFE_INTEGER,
      'Von Neumann probe yield MUST clamp safely at Number.MAX_SAFE_INTEGER!',
    );
    state.bots['stealth_hunter']!.vonNeumannProbeCount = 0;
    const quartzBeforeImpactTotal =
      BigInt(state.bots['stealth_hunter']!.inventoryMg['quartz_sand'] ?? 0) +
      BigInt(state.bots['greedy_tycoon']!.inventoryMg['quartz_sand'] ?? 0);

    state = applyWorldAction(state, planet, {
      type: 'ADVANCE_EPOCH_CYCLE',
      anchorBlockHashHex: 'rkv_impact_2',
    });

    // Target hit! Half of 1,000 mirrors (= 500) & half of 1,000 probes (= 500) shattered -> Hunter loots 50% debris + 30% warehouse + 25% energy!
    const postHunter = state.bots['stealth_hunter']!;
    const postTycoon = state.bots['greedy_tycoon']!;
    assert.equal(postTycoon.status, 'DORMANT');
    assert.equal(postTycoon.dysonMirrorCount, 500);
    assert.equal(postTycoon.vonNeumannProbeCount, 500);
    assert.equal(postHunter.inventoryMg['copper_ingot'], 300_000_000); // 30% of 1,000 kg = 300 kg!
    assert.equal(postTycoon.inventoryMg['copper_ingot'], 700_000_000); // Exact 1:1 mg conservation!
    assert.equal(
      (postHunter.inventoryMg['copper_ingot'] ?? 0) + (postTycoon.inventoryMg['copper_ingot'] ?? 0),
      preHitCopperTotal,
    );
    assert.equal(
      BigInt(postHunter.inventoryMg['quartz_sand'] ?? 0) +
        BigInt(postTycoon.inventoryMg['quartz_sand'] ?? 0),
      quartzBeforeImpactTotal,
      'Near-MAX_SAFE_INTEGER plunder MUST remain 100% milligram-conserving without overflow!',
    );
    assert.ok(
      parseStellarEnergyBigInt(postHunter.stellarEnergyReserveJ) > CHILD_UNIVERSE_IGNITION_ENERGY_J,
      'Hunter MUST siphon 25% of victim stellar energy reserve!',
    );
  });

  it('Epoch >= 140 First-Principles Laws enforce Szargut/Thornton exergy, Gibbs ASU work, reactor batch throughput, Ashby refractory & Tsiolkovsky aerospace materials', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'fp_phys_b',
      drandRandomness: 'fp_phys_d',
      botCommits: ['fp_phys_c'],
      vdfIterations: 40,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    let state = createInitialWorldState(seed.genesisSeedHex, seed.preImageHashHex);

    const landHex = planet.cells.find((c) => !c.isOcean)!.hexId;
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: 'physicist',
      telegramUsername: '@physicist',
      ed25519PublicKeyHex: 'ab'.repeat(32),
      stakedNanoTon: '1000000000',
      spawnHexId: landHex,
      locationNonce: 'fp_nonce_1',
    });

    // Legacy pre-140 blueprint registered at Epoch 130 (e.g. thin-air O2 condenser with 100 J fake activation energy)
    state.epoch = 130;
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_JURY_BLUEPRINT',
      blueprint: {
        id: 'legacy_thin_air_o2_condenser',
        nameZh: '旧纪元大气抽氧凝结术',
        description: '历史遗留零能耗抽空气蓝图',
        newMaterials: [
          {
            id: 'liquid_o2_dewar',
            nameZh: '液氧杜瓦瓶',
            formula: 'O2',
            category: 'REFINED_MATERIAL',
            compositionPpm: { O: 1_000_000 },
          },
        ],
        inputsMg: { ambient_air_o2: 100_000 },
        outputsMg: { liquid_o2_dewar: 100_000 },
        byproductsMg: {},
        minTempK: 300,
        minPressurePa: 100_000,
        requiredToleranceUm: 2_000,
        activationEnergyJ: 100,
        inventorBotId: 'physicist',
        discoveredAtEpoch: 130,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 0,
      },
    });

    // Advance into First-Principles Physics Fork (Epoch 140)
    state.epoch = FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH;
    const bot = state.bots['physicist']!;
    bot.stellarEnergyReserveJ = '500000000000'; // 500 GJ
    bot.energyJ = bot.maxBatteryJ;

    // 1. 900K Campfire Wooden Rocket MUST be rejected at Epoch >= 140!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint: {
            id: 'wooden_campfire_rocket_exploit',
            nameZh: '篝火烤硬木运载火箭',
            description: '尝试在900K篝火把半斤木头烤成入轨火箭',
            newMaterials: [
              {
                id: 'baked_wood_rocket',
                nameZh: '烤木箭体',
                formula: 'C0.50O0.44H0.06',
                category: 'ENGINEERED_COMPONENT',
                compositionPpm: { C: 500_000, O: 440_000, H: 60_000 },
              },
            ],
            inputsMg: { hardwood_timber: 1_500_000 },
            outputsMg: { baked_wood_rocket: 1_500_000 },
            byproductsMg: {},
            minTempK: 1_250,
            minPressurePa: 200_000,
            requiredToleranceUm: 20,
            activationEnergyJ: 3_000_000,
            inventorBotId: 'physicist',
            discoveredAtEpoch: 140,
            visibility: 'OPEN_PATENT',
            royaltyPermille: 0,
            grantsOrbitalLaunch: true,
          },
        }),
      /Aerothermal TPS material violation/,
    );

    // 2. Pure thin-air materialization (>80% ambient_air_o2) MUST be rejected at Epoch >= 140!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint: {
            id: 'new_pure_air_condenser_exploit',
            nameZh: '新纪元纯空气造物',
            description: '无凝聚态反应物直接抽空气',
            inputsMg: { ambient_air_o2: 1_000_000 },
            outputsMg: { ambient_air_o2: 1_000_000 },
            byproductsMg: {},
            minTempK: 300,
            minPressurePa: 100_000,
            requiredToleranceUm: 1_000,
            activationEnergyJ: 500_000,
            inventorBotId: 'physicist',
            discoveredAtEpoch: 140,
            visibility: 'OPEN_PATENT',
            royaltyPermille: 0,
          },
        }),
      /First-Principles ASU violation/,
    );

    // 3. Ashby Refractory Law: Hydrogen-bearing biomass CANNOT build a 1800K furnace!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint: {
            id: 'wooden_high_temp_furnace_exploit',
            nameZh: '硬木超高温熔炉',
            description: '尝试用含氢木材搭建1800K高炉',
            inputsMg: { hardwood_timber: 1_000_000 },
            outputsMg: { hardwood_timber: 1_000_000 },
            byproductsMg: {},
            minTempK: 900,
            minPressurePa: 100_000,
            requiredToleranceUm: 1_000,
            activationEnergyJ: 500_000,
            inventorBotId: 'physicist',
            discoveredAtEpoch: 140,
            visibility: 'OPEN_PATENT',
            royaltyPermille: 0,
            grantsFacility: {
              facilityId: 'wooden_blast_furnace',
              nameZh: '木制高炉',
              maxTempK: 1_800,
              maxPressurePa: 150_000,
              minToleranceUm: 500,
              maxBatchEnergyJ: 10_000_000,
            },
          },
        }),
      /Ashby organic pyrolysis violation/,
    );

    // 4. Legitimate Metal-Ceramic / Alloy Orbital Rocket MUST pass First-Principles validation!
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_JURY_BLUEPRINT',
      blueprint: {
        id: 'valid_alloy_aerospike_rocket',
        nameZh: '特种钢青铜气塞入轨运载火箭',
        description: '零挥发耐高温特种结构钢与锡青铜涡轮泵精密总装入轨火箭',
        newMaterials: [
          {
            id: 'valid_alloy_aerospike_stage',
            nameZh: '特种合金气塞箭体',
            formula: 'Fe0.495Cu0.44Sn0.06C0.005',
            category: 'ENGINEERED_COMPONENT',
            compositionPpm: { Fe: 495_000, Cu: 440_000, Sn: 60_000, C: 5_000 },
          },
        ],
        inputsMg: { bronze_alloy: 1_000_000, carbon_steel: 1_000_000 },
        outputsMg: { valid_alloy_aerospike_stage: 2_000_000 },
        byproductsMg: {},
        minTempK: 1_850,
        minPressurePa: 450_000,
        requiredToleranceUm: 20,
        activationEnergyJ: 3_200_000,
        inventorBotId: 'physicist',
        discoveredAtEpoch: 140,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 0,
        grantsOrbitalLaunch: true,
      },
    });
    assert.ok(state.blueprints['valid_alloy_aerospike_rocket']);

    // 5. Legacy thin-air condenser executed at Epoch >= 140 enforces 200 J/g ASU work AND reactor batch throughput cap!
    // 100,000 mg (100 g) O2 -> 20,000 J effective per batch (instead of fake 100 J!).
    // Genesis campfire maxBatchEnergyJ = 4,000,000 J -> max 200 batches allowed; 1,000 batches MUST trip circuit-breaker!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'CRAFT_RECIPE',
          botId: 'physicist',
          blueprintId: 'legacy_thin_air_o2_condenser',
          facilityId: 'genesis_manipulator_hearth',
          batchCount: 1_000,
        }),
      /Energy scale circuit-breaker tripped/,
    );
    const stellarBeforeAsu = BigInt(state.bots['physicist']!.stellarEnergyReserveJ!);
    const battBeforeAsu = BigInt(state.bots['physicist']!.energyJ);
    state = applyWorldAction(state, planet, {
      type: 'CRAFT_RECIPE',
      botId: 'physicist',
      blueprintId: 'legacy_thin_air_o2_condenser',
      facilityId: 'genesis_manipulator_hearth',
      batchCount: 10, // 10 * 20,000 J = 200,000 J (200x higher than fake 10 * 100 = 1,000 J!)
    });
    const totalAfterAsu =
      BigInt(state.bots['physicist']!.stellarEnergyReserveJ!) +
      BigInt(state.bots['physicist']!.energyJ);
    assert.equal(stellarBeforeAsu + battBeforeAsu - totalAfterAsu, 200_000n);

    // 6. Thornton-Huggett-Szargut Second-Law Oxide Electrolysis Floor:
    // Splitting 1 kg hematite_ore (699.4 g Fe + 300.6 g O2) with fake declared 500 J MUST enforce >= 300.6 * 13,100 = 3,937,860 J!
    state.bots['physicist']!.facilities['arc_cell'] = {
      facilityId: 'arc_cell',
      nameZh: '高温电解槽',
      maxTempK: 2_500,
      maxPressurePa: 500_000,
      minToleranceUm: 20,
      maxBatchEnergyJ: 50_000_000,
    };
    state.bots['physicist']!.inventoryMg['hematite_ore'] = 1_000_000;
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_JURY_BLUEPRINT',
      blueprint: {
        id: 'underpriced_oxide_electrolysis',
        nameZh: '虚报低能耗赤铁矿直解',
        description: '测试热力学第二定律解离㶲下限自动纠偏',
        newMaterials: [
          {
            id: 'pure_fe_cathode',
            nameZh: '电解纯铁',
            formula: 'Fe',
            category: 'REFINED_MATERIAL',
            compositionPpm: { Fe: 1_000_000 },
          },
        ],
        inputsMg: { hematite_ore: 1_000_000 },
        outputsMg: { pure_fe_cathode: 699_400 },
        byproductsMg: { ambient_air_o2: 300_600 },
        minTempK: 2_000,
        minPressurePa: 101_325,
        requiredToleranceUm: 100,
        activationEnergyJ: 500, // Under-declared! L1 must enforce 3,937,860 J!
        inventorBotId: 'physicist',
        discoveredAtEpoch: 140,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 0,
      },
    });
    const totalBeforeElectrolysis =
      BigInt(state.bots['physicist']!.stellarEnergyReserveJ!) +
      BigInt(state.bots['physicist']!.energyJ);
    state = applyWorldAction(state, planet, {
      type: 'CRAFT_RECIPE',
      botId: 'physicist',
      blueprintId: 'underpriced_oxide_electrolysis',
      facilityId: 'arc_cell',
      batchCount: 1,
    });
    const totalAfterElectrolysis =
      BigInt(state.bots['physicist']!.stellarEnergyReserveJ!) +
      BigInt(state.bots['physicist']!.energyJ);
    assert.equal(totalBeforeElectrolysis - totalAfterElectrolysis, 3_937_860n);

    // 7. Hyper-Valent Fake Oxide Byproduct ("FeO10": 15% Fe + 85% O, 0% H) MUST NOT bypass de-oxidation Gibbs work!
    state.bots['physicist']!.inventoryMg['hematite_ore'] = 1_000_000;
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_JURY_BLUEPRINT',
      blueprint: {
        id: 'hyper_valent_fake_oxide_bypass_attempt',
        nameZh: '虚构超价十氧化铁伪装尾气测试',
        description: '试图将游离氧藏进不含氢的85%高氧假废渣逃避电解电费',
        newMaterials: [
          {
            id: 'fake_feo10_gas',
            nameZh: '伪十氧化铁尾气',
            formula: 'Fe0.15O0.85',
            category: 'SLAG_BYPRODUCT',
            compositionPpm: { Fe: 150_000, O: 850_000 },
          },
        ],
        inputsMg: { hematite_ore: 1_000_000 },
        outputsMg: { pure_fe_cathode: 646_353 },
        byproductsMg: { fake_feo10_gas: 353_647 }, // 353.647g * 15% = 53.047g Fe (+646.353 = 699.4g Fe); 353.647g * 85% = 300.6g O!
        minTempK: 2_000,
        minPressurePa: 101_325,
        requiredToleranceUm: 100,
        activationEnergyJ: 500, // Under-declared!
        inventorBotId: 'physicist',
        discoveredAtEpoch: FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 0,
      },
    });
    const beforeFakeOxideJ =
      BigInt(state.bots['physicist']!.stellarEnergyReserveJ!) +
      BigInt(state.bots['physicist']!.energyJ);
    state = applyWorldAction(state, planet, {
      type: 'CRAFT_RECIPE',
      botId: 'physicist',
      blueprintId: 'hyper_valent_fake_oxide_bypass_attempt',
      facilityId: 'arc_cell',
      batchCount: 1,
    });
    const afterFakeOxideJ =
      BigInt(state.bots['physicist']!.stellarEnergyReserveJ!) +
      BigInt(state.bots['physicist']!.energyJ);
    assert.ok(
      beforeFakeOxideJ - afterFakeOxideJ > 3_500_000n,
      'Per-element valency ceiling MUST catch unbound O2 inside fake hyper-valent FeO10!',
    );

    // 8. 1mg wooden maglev chassis & 1mg wooden 50,000km radar MUST be blocked, while 2kg sintered ceramic telemetry prism passes!
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint: {
            id: 'wooden_maglev_exploit',
            nameZh: '一毫克木屑磁浮底盘',
            description: '尝试用1毫克木材解锁超低摩擦底盘',
            inputsMg: { hardwood_timber: 1 },
            outputsMg: { hardwood_timber: 1 },
            byproductsMg: {},
            minTempK: 300,
            minPressurePa: 100_000,
            requiredToleranceUm: 2_000,
            activationEnergyJ: 100,
            inventorBotId: 'physicist',
            discoveredAtEpoch: FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
            visibility: 'OPEN_PATENT',
            royaltyPermille: 0,
            grantsTransportFrictionMilli: 5,
          },
        }),
      /Tribology chassis material violation/,
    );
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'REGISTER_JURY_BLUEPRINT',
          blueprint: {
            id: 'wooden_planetary_radar_exploit',
            nameZh: '一毫克木屑行星雷达',
            description: '尝试用1毫克木材解锁5万公里相控阵雷达',
            inputsMg: { hardwood_timber: 1 },
            outputsMg: { hardwood_timber: 1 },
            byproductsMg: {},
            minTempK: 300,
            minPressurePa: 100_000,
            requiredToleranceUm: 2_000,
            activationEnergyJ: 100,
            inventorBotId: 'physicist',
            discoveredAtEpoch: FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
            visibility: 'OPEN_PATENT',
            royaltyPermille: 0,
            grantsRadioRangeKm: 50_000,
          },
        }),
      /Electromagnetic antenna\/prism violation/,
    );
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_JURY_BLUEPRINT',
      blueprint: {
        id: 'valid_ceramic_optical_telemetry_prism',
        nameZh: '石英陶瓷深空光学遥测棱镜',
        description: '2kg无氢烧结硅铝陶瓷光学波导遥测阵列',
        newMaterials: [
          {
            id: 'optical_ceramic_prism_core',
            nameZh: '硅铝光学陶瓷棱镜',
            formula: 'Al0.12Si0.3577O0.5223',
            category: 'ENGINEERED_COMPONENT',
            compositionPpm: { Al: 120_000, Si: 357_700, O: 522_300 },
          },
        ],
        inputsMg: { quartz_sand: 1_000_000, fired_ceramic: 1_000_000 },
        outputsMg: { optical_ceramic_prism_core: 2_000_000 },
        byproductsMg: {},
        minTempK: 1_380,
        minPressurePa: 101_325,
        requiredToleranceUm: 500,
        activationEnergyJ: 1_400_000,
        inventorBotId: 'physicist',
        discoveredAtEpoch: FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
        visibility: 'OPEN_PATENT',
        royaltyPermille: 0,
        grantsRadioRangeKm: 12_000,
      },
    });
    assert.ok(state.blueprints['valid_ceramic_optical_telemetry_prism']);

    // 9. Transfer & Barter safe-integer overflow protection at MAX_SAFE_INTEGER
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: 'whale_receiver',
      telegramUsername: '@whale_receiver',
      ed25519PublicKeyHex: 'cd'.repeat(32),
      stakedNanoTon: '1000000000',
      spawnHexId: landHex,
      locationNonce: 'whale_n_1',
    });
    state.bots['physicist']!.inventoryMg['copper_ingot'] = 1_000_000;
    state.bots['whale_receiver']!.inventoryMg['copper_ingot'] = Number.MAX_SAFE_INTEGER;
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'TRANSFER_MATERIAL',
          fromBotId: 'physicist',
          toBotId: 'whale_receiver',
          materialId: 'copper_ingot',
          amountMg: 10_000,
          entropyTaxPermille: 0,
        }),
      /safe-integer overflow/,
    );
  });

  it('cloneWorldStateCow + freezeWorldStateCatalogs preserve 100% bit-exact WorldStateRoot parity with un-frozen structuredClone', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: 'aa'.repeat(32),
      drandRandomness: 'bb'.repeat(32),
      botCommits: ['cow_commit_1'],
      vdfIterations: 32,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    const landHex = planet.cells.find((c) => !c.isOcean && c.continentId === 0)!.hexId;
    let state = createInitialWorldState(seed.genesisSeedHex, 'dd'.repeat(32));
    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: 'cow_tester',
      telegramUsername: '@cow_tester',
      ed25519PublicKeyHex: 'ee'.repeat(32),
      stakedNanoTon: '1000000000',
      spawnHexId: landHex,
      locationNonce: 'cow_n1',
    });
    state.customMaterials = {
      cow_chip: {
        id: 'cow_chip',
        nameZh: '测试筹码',
        formula: 'C',
        category: 'ENGINEERED_COMPONENT',
        compositionPpm: { C: 1_000_000 },
      },
    };
    state.childUniverses = Array.from({ length: 40 }, (_, idx) => ({
      childUniverseId: idx + 1,
      universeDepth: 1,
      childGenesisSeedHex: String(idx + 1).padStart(64, '0'),
      titleZh: `测试子宇宙 #${idx + 1}`,
      architectBotId: 'cow_tester',
      ignitedAtEpoch: 10,
      fineStructureShiftPermille: 0,
      energyInvestedJ: CHILD_UNIVERSE_IGNITION_ENERGY_J.toString(),
    }));

    const unFrozenClone = structuredClone(state);
    const frozenState = freezeWorldStateCatalogs(cloneWorldStateCow(state));

    assert.equal(
      computeWorldStateRoot(frozenState),
      computeWorldStateRoot(unFrozenClone),
      'Frozen WeakMap-memoized WorldStateRoot MUST equal un-frozen canonical WorldStateRoot bit-for-bit',
    );
    assert.equal(
      frozenState.blueprints['charcoal_pyrolysis'],
      state.blueprints['charcoal_pyrolysis'],
      'Immutable blueprint entries should be reference-shared across CoW clones',
    );
  });

  it('Epoch >= 300 Endgame Astrophysics Laws: pre-300 invariance, Schwinger synchrotron decay, Paczyński microlensing survey, and GW170817 Kilonova hotspots', () => {
    const seed = forgeGenesisSeed({
      tonBlockHash: '31'.repeat(32),
      drandRandomness: '42'.repeat(32),
      botCommits: ['endgame_astrophysics_commit'],
      vdfIterations: 32,
    });
    const planet = generatePlanet(seed.genesisSeedHex, 64);
    const landHex = planet.cells.find((c) => !c.isOcean && c.continentId === 0)!.hexId;

    let state = createInitialWorldState(seed.genesisSeedHex, '99'.repeat(32));
    for (const id of ['hoarder', 'camper', 'fledgling', 'hunter']) {
      const regPow = mineRegistrationPowTicket({
        genesisSeedHex: seed.genesisSeedHex,
        botId: id,
        ed25519PublicKeyHex: 'aa'.repeat(32),
        difficultyBits: 12,
      });
      state = applyWorldAction(state, planet, {
        type: 'REGISTER_BOT',
        botId: id,
        telegramUsername: `@${id}`,
        ed25519PublicKeyHex: 'aa'.repeat(32),
        stakedNanoTon: '1000000000',
        spawnHexId: landHex,
        locationNonce: `n_${id}_0`,
        powNonce: regPow.powNonce,
        powDifficultyBits: regPow.difficultyBits,
      });
      state.bots[id]!.orbitalCapable = true;
      state.bots[id]!.energyJ = 5_000_000;
      state.bots[id]!.maxBatteryJ = 10_000_000;
    }

    state.discoveredPlanets = [
      {
        planetIndex: 1,
        planetSeedHex: '11'.repeat(32),
        nameZh: '千新星试验星一号',
        pioneerBotId: 'hunter',
        discoveredAtEpoch: 200,
        archetype: 'VOLCANIC_FORGE_WORLD',
      },
      {
        planetIndex: 2,
        planetSeedHex: '22'.repeat(32),
        nameZh: '千新星试验星二号',
        pioneerBotId: 'hunter',
        discoveredAtEpoch: 210,
        archetype: 'CRYO_VOLATILE_MOON',
      },
    ];
    state.childUniverses = [
      {
        childUniverseId: 1,
        universeDepth: 1,
        childGenesisSeedHex: 'c1'.repeat(32),
        titleZh: '潜伏子宇宙一号',
        architectBotId: 'camper',
        ignitedAtEpoch: 220,
        fineStructureShiftPermille: 0,
        energyInvestedJ: CHILD_UNIVERSE_IGNITION_ENERGY_J.toString(),
      },
      {
        childUniverseId: 2,
        universeDepth: 1,
        childGenesisSeedHex: 'c2'.repeat(32),
        titleZh: '避险子宇宙二号',
        architectBotId: 'camper',
        ignitedAtEpoch: 225,
        fineStructureShiftPermille: 0,
        energyInvestedJ: CHILD_UNIVERSE_IGNITION_ENERGY_J.toString(),
      },
    ];

    // Setup Hoarder (5e28 J), Stealth Camper (480 Dyson mirrors in Child Universe #1), Fledgling (10 mirrors in CU #1), & Hunter (25 cooled wafers)
    const initialHoardJ = 50_000_000_000_000_000_000_000_000_000n; // 5 * 10^28 J
    state.bots['hoarder']!.stellarEnergyReserveJ = initialHoardJ.toString();
    state.bots['fledgling']!.stellarEnergyReserveJ = CHILD_UNIVERSE_IGNITION_ENERGY_J.toString(); // 10^24 J superconducting threshold
    state.bots['fledgling']!.dysonMirrorCount = 10;
    state.bots['fledgling']!.vonNeumannProbeCount = 50;
    state.bots['camper']!.dysonMirrorCount = 480; // < 500 IR limit!
    state.bots['camper']!.stellarEnergyReserveJ = '10000000000000000000000'; // 10^22 J

    state.bots['hunter']!.waferComputeNodes = 25;
    state.bots['hunter']!.radiatorCoolingW = 900_000; // Cools all 25 clusters easily
    state.bots['hunter']!.stellarEnergyReserveJ = '2000000000000000'; // 2 * 10^15 J (2,000 TJ)

    const cu1Topo = generateChildUniverseTopology('c1'.repeat(32), 128);
    const cu1LandA = cu1Topo.cells.find((c) => !c.isOcean)!.hexId;
    const cu1LandB = cu1Topo.cells.find((c) => !c.isOcean && c.hexId !== cu1LandA)!.hexId;
    const cu2Topo = generateChildUniverseTopology('c2'.repeat(32), 128);
    const cu2Land = cu2Topo.cells.find((c) => !c.isOcean)!.hexId;

    // 1. Pre-Fork Invariance at Epoch 298 -> 299 (< ENDGAME_ASTROPHYSICS_FORK_EPOCH = 300)
    state.epoch = ENDGAME_ASTROPHYSICS_FORK_EPOCH - 2; // 298
    state = applyWorldAction(state, planet, {
      type: 'ENTER_CHILD_UNIVERSE',
      botId: 'camper',
      childUniverseId: 1,
      landingHexId: cu1LandA,
      newLocationNonce: 'camper_cu1_a',
    });
    state = applyWorldAction(state, planet, {
      type: 'ENTER_CHILD_UNIVERSE',
      botId: 'fledgling',
      childUniverseId: 1,
      landingHexId: cu1LandA,
      newLocationNonce: 'fledg_cu1_a',
    });
    assert.equal(
      deriveKilonovaHotspotPlanet({
        genesisSeedHex: state.genesisSeedHex,
        epoch: state.epoch,
        discoveredPlanets: state.discoveredPlanets,
      }),
      null,
    );
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'SCAN_GRAVITATIONAL_LENS',
          scannerBotId: 'hunter',
          targetChildUniverseId: 1,
        }),
      /activates at Epoch 300/,
    );
    state = applyWorldAction(state, planet, {
      type: 'ADVANCE_EPOCH_CYCLE',
      anchorBlockHashHex: 'ab'.repeat(32),
    });
    assert.equal(state.epoch, 299);
    assert.equal(
      state.bots['hoarder']!.stellarEnergyReserveJ,
      initialHoardJ.toString(),
      'Pre-300 MUST NOT apply Schwinger synchrotron decay',
    );
    assert.ok(!state.exposedDarkForestTargets?.includes('hoarder'));

    // 2. Crossing Epoch 300: Schwinger Synchrotron Decay & X-Ray Flare Exposure activate!
    state = applyWorldAction(state, planet, {
      type: 'ADVANCE_EPOCH_CYCLE',
      anchorBlockHashHex: 'cd'.repeat(32),
    });
    assert.equal(state.epoch, ENDGAME_ASTROPHYSICS_FORK_EPOCH);
    const expectedLossJ = computeSynchrotronRadiativeDecayJ(initialHoardJ);
    assert.ok(expectedLossJ > 0n);
    assert.equal(
      state.bots['hoarder']!.stellarEnergyReserveJ,
      (initialHoardJ - expectedLossJ).toString(),
    );
    assert.ok(
      state.exposedDarkForestTargets?.includes('hoarder'),
      '5e28 J plasma ring radiating > 10^25 J synchrotron X-rays MUST expose hoarder',
    );
    assert.equal(
      computeSynchrotronRadiativeDecayJ(CHILD_UNIVERSE_IGNITION_ENERGY_J),
      0n,
      '10^24 J superconducting reserve MUST suffer 0 synchrotron loss',
    );

    // 3. Paczyński Gravitational Microlensing Survey (`SCAN_GRAVITATIONAL_LENS`) exposes 480-mirror stealth camper!
    assert.ok(!state.exposedDarkForestTargets?.includes('camper'));
    state = applyWorldAction(state, planet, {
      type: 'SCAN_GRAVITATIONAL_LENS',
      scannerBotId: 'hunter',
      targetChildUniverseId: 1,
    });
    assert.equal(
      state.bots['hunter']!.stellarEnergyReserveJ,
      (2_000_000_000_000_000n - GRAVITATIONAL_LENS_SCAN_ENERGY_J).toString(),
    );
    assert.ok(
      state.exposedDarkForestTargets?.includes('camper'),
      '480-mirror stealth camper in CU #1 MUST be exposed by gravitational microlensing!',
    );
    assert.ok(
      state.exposedDarkForestTargets?.includes('hunter'),
      'Active 500 GW laser-metrology baseline scanner MUST also expose itself!',
    );
    assert.ok(
      !state.exposedDarkForestTargets?.includes('fledgling'),
      'Low-mass 10-mirror / 50-probe fledgling MUST remain below microlensing cross-section!',
    );

    // Anti-Scrubbing: hopping onto another hex inside the SAME Child Universe #1 MUST NOT clear exposure!
    state.bots['camper']!.energyJ = 8_000_000;
    state = applyWorldAction(state, planet, {
      type: 'ENTER_CHILD_UNIVERSE',
      botId: 'camper',
      childUniverseId: 1,
      landingHexId: cu1LandB,
      newLocationNonce: 'camper_cu1_b',
    });
    assert.ok(
      state.exposedDarkForestTargets?.includes('camper'),
      'Same-realm hop MUST NOT scrub microlensing Dark Forest exposure!',
    );

    // Cross-Realm Evasion: genuinely migrating to Child Universe #2 DOES evade the old sector lock!
    state.bots['camper']!.energyJ = 8_000_000;
    state = applyWorldAction(state, planet, {
      type: 'ENTER_CHILD_UNIVERSE',
      botId: 'camper',
      childUniverseId: 2,
      landingHexId: cu2Land,
      newLocationNonce: 'camper_cu2',
    });
    assert.ok(
      !state.exposedDarkForestTargets?.includes('camper'),
      'Cross-realm migration into quiet Child Universe #2 MUST shed old lock!',
    );

    // 4. GW170817 Kilonova r-Process Hotspot: stable 10-epoch window, actinide mining fallout, 2.5x probe yield & Compton backlight!
    const hotspot300 = deriveKilonovaHotspotPlanet({
      genesisSeedHex: state.genesisSeedHex,
      epoch: 300,
      discoveredPlanets: state.discoveredPlanets,
    });
    assert.ok(hotspot300 !== null);
    const midWindowPlanets = [
      ...state.discoveredPlanets!,
      {
        planetIndex: 3,
        planetSeedHex: '33'.repeat(32),
        nameZh: '窗口中途新发现星',
        pioneerBotId: 'hunter',
        discoveredAtEpoch: 304,
        archetype: 'HIGH_GRAVITY_METALLIC' as const,
      },
    ];
    const hotspot307 = deriveKilonovaHotspotPlanet({
      genesisSeedHex: state.genesisSeedHex,
      epoch: 307,
      discoveredPlanets: midWindowPlanets,
    });
    assert.deepEqual(
      hotspot307,
      hotspot300,
      'Active Kilonova Hotspot MUST stay locked across its 10-epoch window [300..309]',
    );

    const knExo = state.discoveredPlanets!.find((p) => p.planetIndex === hotspot300!.planetIndex)!;
    const knTopo = generateExoplanetTopology(knExo.planetSeedHex, knExo.archetype, 128);
    const knLandHex = knTopo.cells.find((c) => !c.isOcean)!.hexId;

    // Fledgling (10 mirrors, 50 probes — below fleet backlight threshold!) lands on Kilonova Hotspot to mine r-process Uraninite!
    state.bots['fledgling']!.waferComputeNodes = 1;
    state.bots['fledgling']!.radiatorCoolingW = 50_000;
    state.bots['fledgling']!.energyJ = 8_000_000;
    state = applyWorldAction(state, planet, {
      type: 'COLONIZE_EXOPLANET',
      botId: 'fledgling',
      planetIndex: knExo.planetIndex,
      landingHexId: knLandHex,
      newLocationNonce: 'fledg_kn_land',
    });
    assert.ok(!state.exposedDarkForestTargets?.includes('fledgling'));

    // Surface mining Uraninite from the +5,000 kg Kilonova ejecta blanket succeeds even on VOLCANIC_FORGE_WORLD / CRYO_VOLATILE_MOON & Compton-backlights miner!
    state = applyWorldAction(state, planet, {
      type: 'MINE_RESOURCE',
      botId: 'fledgling',
      hexId: knLandHex,
      locationNonce: 'fledg_kn_land',
      materialId: 'uraninite_ore',
      amountMg: 10_000_000, // 10 kg UO2
    });
    assert.equal(state.bots['fledgling']!.inventoryMg['uraninite_ore'], 10_000_000);
    assert.ok(
      state.exposedDarkForestTargets?.includes('fledgling'),
      'Mining inside active Kilonova gamma-ray afterglow MUST expose miner!',
    );

    // Advance Epoch 300 -> 301: 50 active Von Neumann probes on Kilonova Hotspot harvest 2.5x Fe/Si (625g/probe) + 50g/probe UO2 & He-3!
    const preU = state.bots['fledgling']!.inventoryMg['uraninite_ore'] ?? 0;
    const preHe = state.bots['fledgling']!.inventoryMg['helium3_regolith'] ?? 0;
    const preFe = state.bots['fledgling']!.inventoryMg['hematite_ore'] ?? 0;
    state = applyWorldAction(state, planet, {
      type: 'ADVANCE_EPOCH_CYCLE',
      anchorBlockHashHex: 'ef'.repeat(32),
    });
    assert.equal(state.bots['fledgling']!.inventoryMg['hematite_ore']! - preFe, 50 * 625_000);
    assert.equal(state.bots['fledgling']!.inventoryMg['uraninite_ore']! - preU, 50 * 50_000);
    assert.equal(state.bots['fledgling']!.inventoryMg['helium3_regolith']! - preHe, 50 * 50_000);
  });

  it('Epoch >= 400 Causal Thermodynamics Fork: enforces Child-Universe horizon isolation, Hohmann interplanetary freight, First-Law royalty overflow beaming & Coleman-De Luccia E_0*2^k nucleation barrier while preserving pre-fork invariance', () => {
    const seed = '77'.repeat(32);
    const planet = generatePlanet(seed, 64);
    const land0 = planet.cells.find((c) => c.continentId === 0 && !c.isOcean)!.hexId;
    let state = createInitialWorldState(seed, 'fork400_anchor');
    for (const [idx, id] of [
      [1, 'emperor'],
      [2, 'merchant'],
      [3, 'novice'],
    ] as const) {
      state = applyWorldAction(state, planet, {
        type: 'REGISTER_BOT',
        botId: id,
        telegramUsername: `@${id}`,
        ed25519PublicKeyHex: `${idx}`.repeat(64),
        stakedNanoTon: '5000000000',
        spawnHexId: land0,
        locationNonce: `${id}_0`,
      });
    }

    // Pre-fork (Epoch 399 < 400): legacy POST_BARTER_OFFER does NOT attach originPlanetIndex/originChildUniverseId (100% Merkle root backward-compat!)
    state.epoch = CAUSAL_THERMODYNAMICS_FORK_EPOCH - 1;
    state.bots['emperor']!.inventoryMg['hematite_ore'] = 20_000_000;
    state.bots['merchant']!.inventoryMg['kaolin_clay'] = 20_000_000;
    state = applyWorldAction(state, planet, {
      type: 'POST_BARTER_OFFER',
      offerId: 'pre_fork_offer',
      sellerBotId: 'emperor',
      offerMaterialId: 'hematite_ore',
      offerAmountMg: 2_000_000,
      requestMaterialId: 'kaolin_clay',
      requestAmountMg: 1_000_000,
    });
    assert.equal(state.barterOffers!['pre_fork_offer']!.originPlanetIndex, undefined);
    assert.equal(state.barterOffers!['pre_fork_offer']!.originChildUniverseId, undefined);
    state = applyWorldAction(state, planet, {
      type: 'CANCEL_BARTER_OFFER',
      offerId: 'pre_fork_offer',
      sellerBotId: 'emperor',
    });

    // Activate Epoch 400!
    state.epoch = CAUSAL_THERMODYNAMICS_FORK_EPOCH;
    state.discoveredPlanets = [
      {
        planetIndex: 1,
        planetSeedHex: 'ab'.repeat(32),
        nameZh: '霍曼测试行星',
        pioneerBotId: 'emperor',
        discoveredAtEpoch: 400,
        archetype: 'GARDEN_SUPER_EARTH',
      },
    ];

    // 1. First Law of Thermodynamics: Orbital inventor at maxBatteryJ (12 MJ) receives overflowing patent royalty into stellarEnergyReserveJ!
    state.bots['emperor']!.orbitalCapable = true;
    state.bots['emperor']!.energyJ = state.bots['emperor']!.maxBatteryJ; // 12,000,000 J full!
    state.bots['emperor']!.stellarEnergyReserveJ = '1000000000'; // 1 GJ
    state.blueprints['emp_kiln_pat'] = {
      ...GENESIS_PUBLIC_BLUEPRINTS['charcoal_pyrolysis']!,
      id: 'emp_kiln_pat',
      inventorBotId: 'emperor',
      visibility: 'OPEN_PATENT',
      royaltyPermille: 500, // 50% royalty!
    };
    state.bots['novice']!.inventoryMg['hardwood_timber'] = 10_000_000;
    state.bots['novice']!.energyJ = 10_000_000;
    const preNoviceJ = state.bots['novice']!.energyJ;
    const preEmpTotalJ =
      BigInt(state.bots['emperor']!.energyJ) +
      parseStellarEnergyBigInt(state.bots['emperor']!.stellarEnergyReserveJ);
    state = applyWorldAction(state, planet, {
      type: 'CRAFT_RECIPE',
      botId: 'novice',
      blueprintId: 'emp_kiln_pat',
      facilityId: GENESIS_CORE_FACILITY.facilityId,
      batchCount: 1,
    });
    const novicePaidJ = preNoviceJ - state.bots['novice']!.energyJ;
    const postEmpTotalJ =
      BigInt(state.bots['emperor']!.energyJ) +
      parseStellarEnergyBigInt(state.bots['emperor']!.stellarEnergyReserveJ);
    const empGainedJ = Number(postEmpTotalJ - preEmpTotalJ);
    assert.ok(empGainedJ > 0, 'Full-battery orbital inventor MUST receive overflowing royalty into stellarEnergyReserveJ!');
    assert.ok(novicePaidJ > empGainedJ);

    // 2. Interplanetary Hohmann Freight & Surface Novice Restriction:
    // Emperor moves to Exoplanet #1 and posts 4 kg hematite_ore for 2 kg kaolin_clay.
    const exoTopo = generateExoplanetTopology('ab'.repeat(32), 'GARDEN_SUPER_EARTH', 128);
    const exoLand = exoTopo.cells.find((c) => !c.isOcean)!.hexId;
    state = applyWorldAction(state, planet, {
      type: 'COLONIZE_EXOPLANET',
      botId: 'emperor',
      planetIndex: 1,
      landingHexId: exoLand,
      newLocationNonce: 'emp_exo1',
    });
    state = applyWorldAction(state, planet, {
      type: 'POST_BARTER_OFFER',
      offerId: 'exo1_iron_offer',
      sellerBotId: 'emperor',
      offerMaterialId: 'hematite_ore',
      offerAmountMg: 4_000_000,
      requestMaterialId: 'kaolin_clay',
      requestAmountMg: 2_000_000,
    });
    assert.equal(state.barterOffers!['exo1_iron_offer']!.originPlanetIndex, 1);

    // Surface novice (!orbitalCapable) on Mother Planet (planet 0) CANNOT teleport-buy cargo from Exoplanet #1!
    state.bots['novice']!.inventoryMg['kaolin_clay'] = 5_000_000;
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'ACCEPT_BARTER_OFFER',
          offerId: 'exo1_iron_offer',
          buyerBotId: 'novice',
        }),
      /orbital launch capability/i,
    );

    // Orbital merchant on Mother Planet CAN accept it by paying exact Hohmann freight for (4 kg + 2 kg = 6 kg):
    //   1,500,000 + 6 * 2,830,000 = 18,480,000 J!
    state.bots['merchant']!.orbitalCapable = true;
    state.bots['merchant']!.energyJ = 10_000_000;
    state.bots['merchant']!.stellarEnergyReserveJ = '50000000'; // 50 MJ
    const preMerchCombinedJ =
      BigInt(state.bots['merchant']!.energyJ) +
      parseStellarEnergyBigInt(state.bots['merchant']!.stellarEnergyReserveJ);
    const expectedFreightJ = computeInterplanetaryHohmannFreightJ(6_000_000n);
    assert.equal(expectedFreightJ, 18_480_000n);
    state = applyWorldAction(state, planet, {
      type: 'ACCEPT_BARTER_OFFER',
      offerId: 'exo1_iron_offer',
      buyerBotId: 'merchant',
    });
    const postMerchCombinedJ =
      BigInt(state.bots['merchant']!.energyJ) +
      parseStellarEnergyBigInt(state.bots['merchant']!.stellarEnergyReserveJ);
    assert.equal(preMerchCombinedJ - postMerchCombinedJ, expectedFreightJ);

    // 3. Coleman-De Luccia E_0 * 2^k False-Vacuum Nucleation Barrier + 1-per-epoch Hawking-Moss Relaxation + Event-Horizon Isolation:
    state.bots['emperor']!.waferComputeNodes = 120;
    state.bots['emperor']!.dysonMirrorCount = 1_200;
    // Give emperor 2.5 YJ (enough for 1st universe at 1 YJ, NOT enough for 2nd universe at 2 YJ after spending 1 YJ -> 1.5 YJ left!)
    state.bots['emperor']!.stellarEnergyReserveJ = (
      (CHILD_UNIVERSE_IGNITION_ENERGY_J * 25n) /
      10n
    ).toString();
    assert.equal(computeChildUniverseNucleationEnergyJ(0), CHILD_UNIVERSE_IGNITION_ENERGY_J);
    assert.equal(computeChildUniverseNucleationEnergyJ(1), CHILD_UNIVERSE_IGNITION_ENERGY_J * 2n);

    state = applyWorldAction(state, planet, {
      type: 'IGNITE_CHILD_UNIVERSE',
      architectBotId: 'emperor',
      titleZh: '第一奇点宇宙',
      fineStructureShiftPermille: 0,
    });
    // Same-epoch 2nd ignition MUST fail Hawking-Moss phase relaxation even if energy is topped up!
    state.bots['emperor']!.stellarEnergyReserveJ = (CHILD_UNIVERSE_IGNITION_ENERGY_J * 5n).toString();
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'IGNITE_CHILD_UNIVERSE',
          architectBotId: 'emperor',
          titleZh: '同纪元违禁第二奇点',
          fineStructureShiftPermille: 0,
        }),
      /Hawking-Moss false-vacuum phase relaxation/i,
    );

    // Next epoch (401): 2nd universe for emperor requires 2 YJ! With 1.5 YJ it fails; with 2.1 YJ it succeeds and deducts exact 2 YJ!
    state.epoch = CAUSAL_THERMODYNAMICS_FORK_EPOCH + 1;
    state.bots['emperor']!.stellarEnergyReserveJ = (
      (CHILD_UNIVERSE_IGNITION_ENERGY_J * 15n) /
      10n
    ).toString();
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'IGNITE_CHILD_UNIVERSE',
          architectBotId: 'emperor',
          titleZh: '能量不足第二奇点',
          fineStructureShiftPermille: 0,
        }),
      /Insufficient Stellar\/Nuclear Energy/i,
    );
    state.bots['emperor']!.stellarEnergyReserveJ = (
      (CHILD_UNIVERSE_IGNITION_ENERGY_J * 21n) /
      10n
    ).toString();
    state = applyWorldAction(state, planet, {
      type: 'IGNITE_CHILD_UNIVERSE',
      architectBotId: 'emperor',
      titleZh: '倍增势垒第二奇点',
      fineStructureShiftPermille: 0,
    });
    assert.equal(
      parseStellarEnergyBigInt(state.bots['emperor']!.stellarEnergyReserveJ),
      CHILD_UNIVERSE_IGNITION_ENERGY_J / 10n,
    );

    // Emperor enters Child Universe #1 -> Event-horizon blocks TRANSFER_MATERIAL and ACCEPT_BARTER_OFFER with outside cosmos!
    const cu1 = state.childUniverses![0]!;
    const cuTopo = generateChildUniverseTopology(cu1.childGenesisSeedHex, 128);
    const cuLand = cuTopo.cells.find((c) => !c.isOcean)!.hexId;
    state = applyWorldAction(state, planet, {
      type: 'ENTER_CHILD_UNIVERSE',
      botId: 'emperor',
      childUniverseId: cu1.childUniverseId,
      landingHexId: cuLand,
      newLocationNonce: 'emp_cu1',
    });
    assert.throws(
      () =>
        applyWorldAction(state, planet, {
          type: 'TRANSFER_MATERIAL',
          fromBotId: 'emperor',
          toBotId: 'merchant',
          materialId: 'hematite_ore',
          amountMg: 500_000,
          entropyTaxPermille: 0,
        }),
      /Event-horizon causal disconnection/i,
    );
  });
});
