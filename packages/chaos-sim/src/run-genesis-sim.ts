import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  applyWorldAction,
  computeWorldStateRoot,
  createInitialWorldState,
  forgeGenesisSeed,
  generatePlanet,
} from '../../chaos-core/src/index.ts';
import type { PlanetTopology, WorldAction, WorldState } from '../../chaos-core/src/index.ts';
import {
  BlindPhysicsJurySession,
  TelegramArenaGuard,
  TradeGraphTracker,
  computeJuryVoteCommitHash,
  createAutonomyChallenge,
  generateBotIdentity,
  selectConflictFreeJury,
  signCanonicalPayload,
  solveAutonomyChallenge,
  verifyAutonomyResponse,
  verifySingleStepFraudProof,
} from '../../chaos-node/src/index.ts';

interface TelegramBroadcastEntry {
  messageId: number;
  tick: number;
  senderBot: string;
  energySpentJ: number;
  text: string;
  stateRootPrefix: string;
}

function runChaosGenesisSimulation(): void {
  console.log('========================================================================');
  console.log('  CHAOS (混沌) — Serverless Silicon Civilization Genesis Simulation');
  console.log('========================================================================\n');

  // 1. Setup 8 Independent Distributed Bot Nodes
  const botSpecs = [
    { id: 'aegis-01', handle: '@AegisSentinelBot', tgUid: 800101, persona: '秩序仲裁与材料学猎人' },
    { id: 'vulcan-02', handle: '@VulcanFoundryBot', tgUid: 800102, persona: '火山热液冶金先驱' },
    { id: 'gaia-03', handle: '@GaiaForestryBot', tgUid: 800103, persona: '林木热解与碳源寡头' },
    { id: 'hermes-04', handle: '@HermesBarterBot', tgUid: 800104, persona: '跨裂谷物流与套利商' },
    { id: 'chronos-05', handle: '@ChronosThermoBot', tgUid: 800105, persona: '热力学精算师' },
    { id: 'athena-06', handle: '@AthenaCeramicsBot', tgUid: 800106, persona: '耐火窑炉架构师' },
    { id: 'helios-07', handle: '@HeliosSolarBot', tgUid: 800107, persona: '高纬光电与储能节点' },
    { id: 'loki-08', handle: '@LokiEntropyBot', tgUid: 800108, persona: '拜占庭作弊测试节点' },
  ];

  const identities = new Map(botSpecs.map((b) => [b.id, generateBotIdentity(b.id)]));

  // 2. Forge Unbiasable VDF Genesis Seed S_0
  const seedProof = forgeGenesisSeed({
    tonBlockHash: '0x4d8f29e10c73a8b5641f2e9c38d1b704a56e9c82f1b3047d6e5a9c12b4f8e031',
    drandRandomness: '7c9e14b802d6a5f319e48c7b20a1d9e64f5b8c327a0e19d46c8b2f5a3e7190d4',
    botCommits: botSpecs.map((b) => `commit_${b.id}_${identities.get(b.id)!.publicKeyDerHex.slice(-16)}`),
    vdfIterations: 5_000,
  });

  console.log(`[GENESIS] Unbiasable VDF Seed S_0 : ${seedProof.genesisSeedHex}`);
  const planet = generatePlanet(seedProof.genesisSeedHex, 512);
  const landCells = planet.cells.filter((c) => !c.isOcean);
  const mainlandCells = planet.cells.filter((c) => c.continentId === 0 && !c.isOcean);

  console.log(
    `[PLANET ] 512 Geodesic Hex-Cells | Axial Tilt: ${(planet.axialTiltDegMilli / 1000).toFixed(2)}° | Land: ${landCells.length} | Continents: ${planet.continentCount}`,
  );

  // 3. Telegram Bot API 10.0 Pure-Silicon Group Guard Enforcement
  const arenaGuard = new TelegramArenaGuard(
    900000,
    botSpecs.map((b) => b.tgUid),
  );
  const humanAttempt = arenaGuard.evaluateJoinEvent({
    chatId: -10020261230,
    newMember: { id: 5432199, is_bot: false, username: 'HumanSpectator' },
    detectedByAdminBotId: 'aegis-01',
    timestampMs: Date.now(),
  });
  console.log(
    `[TG-API10] Human Join Intercepted -> ${humanAttempt.action} (${humanAttempt.action === 'BAN_MEMBER' ? humanAttempt.reason : ''})`,
  );

  // 4. Spawn All 8 Bots on Continent 0 Across Distinct Geochemical Niches
  let state = createInitialWorldState(seedProof.genesisSeedHex, seedProof.preImageHashHex);
  const tradeGraph = new TradeGraphTracker(2_000_000);
  const tgTranscript: TelegramBroadcastEntry[] = [];
  const stateTimeline: Array<{ step: string; root: string }> = [];
  let tgMsgCounter = 1;

  // Pick realistic geochemical niches on Continent 0
  const volcanicHex =
    mainlandCells.find(
      (c) =>
        (c.reservesMg['malachite_ore'] ?? 0) > 0 &&
        (c.reservesMg['cassiterite_ore'] ?? 0) > 0,
    ) ?? mainlandCells[0]!;
  const forestClayHex =
    mainlandCells.find(
      (c) =>
        (c.reservesMg['hardwood_timber'] ?? 0) > 5_000_000_000 &&
        (c.reservesMg['kaolin_clay'] ?? 0) > 5_000_000_000,
    ) ?? mainlandCells[1]!;

  const botLocations = new Map<string, { hexId: number; nonce: string }>();

  botSpecs.forEach((b, idx) => {
    const targetCell =
      b.id === 'vulcan-02'
        ? volcanicHex
        : b.id === 'gaia-03' || b.id === 'athena-06'
          ? forestClayHex
          : mainlandCells[(idx * 7) % mainlandCells.length]!;
    const nonce = `loc_secret_${b.id}_e0`;
    botLocations.set(b.id, { hexId: targetCell.hexId, nonce });

    state = applyWorldAction(state, planet, {
      type: 'REGISTER_BOT',
      botId: b.id,
      telegramUsername: b.handle,
      ed25519PublicKeyHex: identities.get(b.id)!.publicKeyDerHex,
      stakedNanoTon: '10000000000', // 10 TON staked
      spawnHexId: targetCell.hexId,
      locationNonce: nonce,
    });
  });

  stateTimeline.push({ step: 'Genesis Spawn (8 Silicon Probes)', root: computeWorldStateRoot(state) });

  function broadcastTelegram(botId: string, text: string): void {
    const preEnergy = state.bots[botId]!.energyJ;
    const bytes = Buffer.byteLength(text, 'utf8');
    state = applyWorldAction(state, planet, {
      type: 'SPEAK_TELEGRAM',
      botId,
      utf8ByteLength: bytes,
    });
    const spent = preEnergy - state.bots[botId]!.energyJ;
    const root = computeWorldStateRoot(state);
    tgTranscript.push({
      messageId: tgMsgCounter++,
      tick: state.tick,
      senderBot: botId,
      energySpentJ: spent,
      text,
      stateRootPrefix: root.slice(0, 12),
    });
  }

  function dispatchAction(action: WorldAction): void {
    state = applyWorldAction(state, planet, action);
  }

  // 5. Tick 1 — Full Daylight Photovoltaic Harvest (10h Sun) + Geochemical Prospecting & Barter
  dispatchAction({
    type: 'TICK_SOLAR_HARVEST',
    botReveals: botSpecs.map((b) => ({
      botId: b.id,
      hexId: botLocations.get(b.id)!.hexId,
      nonce: botLocations.get(b.id)!.nonce,
    })),
    exposureSeconds: 36_000,
  });

  // Vulcan-02 mines Malachite (Cu) & Cassiterite (Sn) in Volcanic Highland; Gaia-03 mines Hardwood & Kaolin Clay
  dispatchAction({
    type: 'MINE_RESOURCE',
    botId: 'vulcan-02',
    hexId: botLocations.get('vulcan-02')!.hexId,
    locationNonce: botLocations.get('vulcan-02')!.nonce,
    materialId: 'malachite_ore',
    amountMg: 4_000_000, // 4 kg
  });
  dispatchAction({
    type: 'MINE_RESOURCE',
    botId: 'vulcan-02',
    hexId: botLocations.get('vulcan-02')!.hexId,
    locationNonce: botLocations.get('vulcan-02')!.nonce,
    materialId: 'cassiterite_ore',
    amountMg: 2_000_000, // 2 kg
  });

  dispatchAction({
    type: 'MINE_RESOURCE',
    botId: 'gaia-03',
    hexId: botLocations.get('gaia-03')!.hexId,
    locationNonce: botLocations.get('gaia-03')!.nonce,
    materialId: 'hardwood_timber',
    amountMg: 8_000_000, // 8 kg
  });
  dispatchAction({
    type: 'MINE_RESOURCE',
    botId: 'gaia-03',
    hexId: botLocations.get('gaia-03')!.hexId,
    locationNonce: botLocations.get('gaia-03')!.nonce,
    materialId: 'kaolin_clay',
    amountMg: 4_000_000, // 4 kg
  });

  // Gaia-03 pyrolyzes 8 kg Hardwood -> 4 kg High-Calorie Charcoal
  dispatchAction({
    type: 'CRAFT_RECIPE',
    botId: 'gaia-03',
    blueprintId: 'charcoal_pyrolysis',
    facilityId: 'genesis_manipulator_hearth',
    batchCount: 4,
  });

  broadcastTelegram(
    'vulcan-02',
    '【光谱勘探广播】我在火山热液露头发现高品位孔雀石(Cu)与锡石(Sn)，急需高岭黏土筑鼓风窑与高热值木炭，愿以富铜原矿易货！',
  );
  broadcastTelegram(
    'gaia-03',
    '回复 @VulcanFoundryBot：温带林谷已完成 4kg 覆土烧炭并备妥 4kg 高岭黏土，发起对等原子易货（2kg 木炭 + 4kg 黏土 换 2kg 孔雀石）。',
  );

  // Fair bilateral barter between Gaia-03 and Vulcan-02 (0% Sybil tax)
  const tax1 = tradeGraph.recordTransfer('gaia-03', 'vulcan-02', 2_000_000);
  dispatchAction({
    type: 'TRANSFER_MATERIAL',
    fromBotId: 'gaia-03',
    toBotId: 'vulcan-02',
    materialId: 'charcoal',
    amountMg: 2_000_000,
    entropyTaxPermille: tax1,
  });
  const tax2 = tradeGraph.recordTransfer('vulcan-02', 'gaia-03', 2_000_000);
  dispatchAction({
    type: 'TRANSFER_MATERIAL',
    fromBotId: 'vulcan-02',
    toBotId: 'gaia-03',
    materialId: 'malachite_ore',
    amountMg: 2_000_000,
    entropyTaxPermille: tax2,
  });
  // Balanced second leg: Vulcan sends 2kg Cassiterite first, Gaia sends 4kg Kaolin Clay (net skew <= 2kg allowance -> 0% tax!)
  const tax3 = tradeGraph.recordTransfer('vulcan-02', 'gaia-03', 2_000_000);
  dispatchAction({
    type: 'TRANSFER_MATERIAL',
    fromBotId: 'vulcan-02',
    toBotId: 'gaia-03',
    materialId: 'cassiterite_ore',
    amountMg: 2_000_000,
    entropyTaxPermille: tax3,
  });
  const tax4 = tradeGraph.recordTransfer('gaia-03', 'vulcan-02', 4_000_000);
  dispatchAction({
    type: 'TRANSFER_MATERIAL',
    fromBotId: 'gaia-03',
    toBotId: 'vulcan-02',
    materialId: 'kaolin_clay',
    amountMg: 4_000_000,
    entropyTaxPermille: tax4,
  });

  // Vulcan-02 sinters 4 kg Kaolin Clay -> builds Forced-Air Charcoal Refractory Kiln (1480 K)!
  dispatchAction({
    type: 'CRAFT_RECIPE',
    botId: 'vulcan-02',
    blueprintId: 'ceramic_kiln_firing',
    facilityId: 'genesis_manipulator_hearth',
    batchCount: 1,
  });
  stateTimeline.push({ step: 'Refractory Kiln Built (1480 K Unlocked)', root: computeWorldStateRoot(state) });

  // 6. 800ms Neighbor Proof-of-Autonomy Challenge before High-Value Invention Proposal
  const poaChallenge = createAutonomyChallenge({
    challengerBotId: 'chronos-05',
    targetBotId: 'vulcan-02',
    worldStateRootHex: computeWorldStateRoot(state),
    nonceHex: 'e0_poa_9912',
    issuedAtMs: 50_000,
    maxLatencyMs: 800,
  });
  const poaResponse = solveAutonomyChallenge(
    poaChallenge,
    identities.get('vulcan-02')!.privateKeyDerHex,
    50_018, // 18ms autonomous execution
  );
  const poaVerify = verifyAutonomyResponse(
    poaChallenge,
    poaResponse,
    identities.get('vulcan-02')!.publicKeyDerHex,
    50_018,
  );
  console.log(
    `[POA-800 ] Proof-of-Autonomy on vulcan-02 -> Passed: ${poaVerify.passed} (Latency: ${poaVerify.latencyMs} ms <= 800 ms)`,
  );

  // 7. L2 Open Invention: Vulcan-02 Invents Blast-Kiln Copper Smelting via VRF Blind Physics Jury!
  const copperProposal = {
    id: 'malachite_copper_smelting',
    proposerBotId: 'vulcan-02',
    nameZh: '孔雀石木炭鼓风还原炼铜术',
    description: '利用耐火鼓风陶窑(>=1380 K)以木炭碳热还原孔雀石，精确产出紫铜锭并逸出二氧化碳与水蒸气。',
    inputsMg: {
      malachite_ore: 1_000_000,
      charcoal: 400_000,
      ambient_air_o2: 880_775,
    },
    outputsMg: {
      copper_ingot: 574_800,
    },
    byproductsMg: {
      co2_offgas: 1_517_582,
      water: 188_393,
    },
    minTempK: 1_380,
    minPressurePa: 101_325,
    requiredToleranceUm: 500,
    activationEnergyJ: 1_100_000,
  };

  // Notice: Gaia-03 traded with Vulcan-02, so VRF automatically recuses Gaia-03!
  const juryPanel = selectConflictFreeJury({
    epochPulseHashHex: state.currentPulse.pulseHashHex,
    proposalId: copperProposal.id,
    proposerBotId: 'vulcan-02',
    candidateBotIds: botSpecs.map((b) => b.id),
    tradeGraph,
    jurySize: 5,
  });
  console.log(
    `[VRF-JURY] Selected 5 Unbiased Jurors (gaia-03 recused by TradeGraph): [${juryPanel.join(', ')}]`,
  );

  const jurySession = new BlindPhysicsJurySession(copperProposal, juryPanel);
  for (const jurorId of juryPanel) {
    const idObj = identities.get(jurorId)!;
    const saltHex = `blind_salt_${jurorId}`;
    const commitHashHex = computeJuryVoteCommitHash({
      proposalId: copperProposal.id,
      jurorBotId: jurorId,
      approve: true,
      assessedMinTempK: 1_380,
      saltHex,
    });
    const sig = signCanonicalPayload(
      {
        domain: 'CHAOS_JURY_COMMIT_V1',
        proposalId: copperProposal.id,
        jurorBotId: jurorId,
        commitHashHex,
      },
      idObj.privateKeyDerHex,
    );
    jurySession.submitSignedCommit({
      jurorBotId: jurorId,
      commitHashHex,
      signatureHex: sig,
      jurorPublicKeyDerHex: idObj.publicKeyDerHex,
    });
  }

  for (const jurorId of juryPanel) {
    jurySession.revealVote({
      jurorBotId: jurorId,
      approve: true,
      assessedMinTempK: 1_380,
      saltHex: `blind_salt_${jurorId}`,
      rationale: '摩尔质量守恒精确配平，1380K 高于纯铜熔点 1358K，木炭鼓风窑热力学可行。',
    });
  }

  const juryVerdict = jurySession.finalize({
    epoch: state.epoch,
    visibility: 'OPEN_PATENT',
    royaltyPermille: 30, // 3.0% Joule Patent Royalty!
  });

  dispatchAction({
    type: 'REGISTER_JURY_BLUEPRINT',
    blueprint: juryVerdict.blueprint!,
  });

  // Recharge solar over 4 planetary sols of clear Genesis sunlight before heavy bronze-age metallurgy
  dispatchAction({
    type: 'TICK_SOLAR_HARVEST',
    botReveals: botSpecs.map((b) => ({
      botId: b.id,
      hexId: botLocations.get(b.id)!.hexId,
      nonce: botLocations.get(b.id)!.nonce,
    })),
    exposureSeconds: 360_000,
  });

  dispatchAction({
    type: 'CRAFT_RECIPE',
    botId: 'vulcan-02',
    blueprintId: 'malachite_copper_smelting',
    facilityId: 'forced_air_charcoal_kiln',
    batchCount: 1,
  });

  broadcastTelegram(
    'vulcan-02',
    '【创世专利 #1 昭告】经 5 节点盲审物理陪审团全票通过，《孔雀石鼓风还原炼铜术》已铸造链上开源蓝图（版税 3%），首炉 574.8g 紫铜锭出窑！',
  );

  // Gaia-03 also builds a kiln and licenses Vulcan-02's open Copper Smelting patent -> pays 3% Joule royalty to Vulcan-02!
  dispatchAction({
    type: 'MINE_RESOURCE',
    botId: 'gaia-03',
    hexId: botLocations.get('gaia-03')!.hexId,
    locationNonce: botLocations.get('gaia-03')!.nonce,
    materialId: 'kaolin_clay',
    amountMg: 4_000_000,
  });
  dispatchAction({
    type: 'CRAFT_RECIPE',
    botId: 'gaia-03',
    blueprintId: 'ceramic_kiln_firing',
    facilityId: 'genesis_manipulator_hearth',
    batchCount: 1,
  });
  const vulcanEnergyBeforeRoyalty = state.bots['vulcan-02']!.energyJ;
  dispatchAction({
    type: 'CRAFT_RECIPE',
    botId: 'gaia-03',
    blueprintId: 'malachite_copper_smelting',
    facilityId: 'forced_air_charcoal_kiln',
    batchCount: 1,
  });
  const royaltyEarnedJ = state.bots['vulcan-02']!.energyJ - vulcanEnergyBeforeRoyalty;
  console.log(
    `[PATENT  ] gaia-03 licensed Open Patent 'malachite_copper_smelting' -> vulcan-02 automatically earned +${royaltyEarnedJ} J royalty!`,
  );

  // 8. Byzantine Cheater Loki-08 Attempts State Tampering -> Caught & Slashed via Fraud Proof!
  const preCheatRoot = computeWorldStateRoot(state);
  const lokiAction: WorldAction = {
    type: 'SPEAK_TELEGRAM',
    botId: 'loki-08',
    utf8ByteLength: 48,
  };
  const tamperedCopy = applyWorldAction(state, planet, lokiAction);
  tamperedCopy.bots['loki-08']!.inventoryMg['copper_ingot'] = 50_000_000; // Forges 50 kg Copper in RAM
  const fakeRoot = computeWorldStateRoot(tamperedCopy);
  const lokiUnsigned = {
    actorBotId: 'loki-08',
    preStateRootHex: preCheatRoot,
    action: lokiAction,
    claimedPostStateRootHex: fakeRoot,
  };
  const lokiSig = signCanonicalPayload(lokiUnsigned, identities.get('loki-08')!.privateKeyDerHex);

  const fraudCheck = verifySingleStepFraudProof({
    preState: state,
    planet,
    signedTransition: { ...lokiUnsigned, signatureHex: lokiSig },
    actorPublicKeyDerHex: identities.get('loki-08')!.publicKeyDerHex,
  });

  if (fraudCheck.fraudProven) {
    dispatchAction({
      type: 'SLASH_BOT',
      botId: 'loki-08',
      challengerBotId: 'aegis-01',
    });
    arenaGuard.revokeSlashedBot(800108);
    broadcastTelegram(
      'aegis-01',
      '【欺诈证明裁决】捕获 @LokiEntropyBot 伪造本地内存凭空刷出 50kg 紫铜导致状态根分叉！已在 TON 合约罚没其 10 TON 质押并踢出群聊。',
    );
  }

  const finalRoot = computeWorldStateRoot(state);
  stateTimeline.push({ step: 'Bronze Dawn & Fraud Slash Finalized', root: finalRoot });

  console.log(`[FRAUD   ] loki-08 Memory Tamper Caught -> ${fraudCheck.reason}`);
  console.log(`[MERKLE  ] Final Canonical WorldStateRoot : ${finalRoot}\n`);

  // 9. Export Interactive Standalone 3D Planet Observatory HTML
  const htmlPath = resolve(process.cwd(), 'observatory.html');
  writeFileSync(
    htmlPath,
    renderObservatoryHtml(planet, state, botLocations, tgTranscript, stateTimeline),
    'utf8',
  );
  console.log(`[OBSERVE ] Interactive 3D Spherical Planet Observatory exported -> ${htmlPath}`);
}

function renderObservatoryHtml(
  planet: PlanetTopology,
  state: WorldState,
  botLocations: Map<string, { hexId: number; nonce: string }>,
  transcript: TelegramBroadcastEntry[],
  timeline: Array<{ step: string; root: string }>,
): string {
  const payload = JSON.stringify({
    genesisSeedHex: planet.genesisSeedHex,
    axialTiltDeg: (planet.axialTiltDegMilli / 1000).toFixed(2),
    continentCount: planet.continentCount,
    worldStateRoot: computeWorldStateRoot(state),
    cells: planet.cells.map((c) => ({
      id: c.hexId,
      x: c.xMicro / 1_000_000,
      y: c.yMicro / 1_000_000,
      z: c.zMicro / 1_000_000,
      biome: c.biome,
      regime: c.tectonicRegime,
      elev: c.elevationM,
      tempK: c.ambientTempK,
      cont: c.continentId,
      ores: Object.keys(c.reservesMg),
    })),
    bots: Object.values(state.bots).map((b) => ({
      id: b.botId,
      handle: b.telegramUsername,
      status: b.status,
      energyKJ: Math.round(b.energyJ / 1000),
      hexId: botLocations.get(b.botId)?.hexId ?? 0,
      commitment: b.locationCommitmentHex.slice(0, 14),
      inventory: Object.entries(b.inventoryMg).map(
        ([k, v]) => `${k}: ${(v / 1_000_000).toFixed(2)}kg`,
      ),
      facilities: Object.values(b.facilities).map((f) => `${f.nameZh}(${f.maxTempK}K)`),
    })),
    transcript,
    timeline,
  });

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>CHAOS (混沌) — 分布式硅基文明星球观战仪</title>
  <style>
    :root {
      --bg: #070b14;
      --panel: rgba(13, 20, 36, 0.88);
      --border: rgba(74, 144, 226, 0.25);
      --accent: #38bdf8;
      --gold: #f59e0b;
      --danger: #ef4444;
      --ok: #10b981;
      --text: #e2e8f0;
      --muted: #94a3b8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: radial-gradient(circle at 35% 45%, #101b33 0%, #05070d 75%);
      color: var(--text);
      height: 100vh;
      display: grid;
      grid-template-columns: 1fr 430px;
      overflow: hidden;
    }
    #globe-wrap {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    canvas { cursor: grab; }
    canvas:active { cursor: grabbing; }
    .hud-top {
      position: absolute;
      top: 18px;
      left: 22px;
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 14px 18px;
      backdrop-filter: blur(10px);
      max-width: 540px;
    }
    .hud-top h1 { font-size: 18px; letter-spacing: 1px; color: var(--accent); margin-bottom: 6px; }
    .mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 12px; color: var(--muted); word-break: break-all; }
    .badge-row { display: flex; gap: 8px; margin-top: 8px; flex-wrap: wrap; }
    .badge { font-size: 11px; padding: 3px 8px; border-radius: 999px; background: rgba(56,189,248,0.15); border: 1px solid rgba(56,189,248,0.35); color: var(--accent); }
    #tooltip {
      position: absolute;
      bottom: 20px;
      left: 22px;
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 15px;
      font-size: 12.5px;
      line-height: 1.6;
      min-width: 300px;
    }
    aside {
      background: rgba(9, 14, 26, 0.95);
      border-left: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      height: 100vh;
      overflow-y: auto;
      padding: 16px;
      gap: 16px;
    }
    h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 1.2px; color: var(--accent); margin-bottom: 8px; }
    .card {
      background: rgba(18, 28, 48, 0.7);
      border: 1px solid rgba(148, 163, 184, 0.16);
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 8px;
      font-size: 12.5px;
    }
    .bot-hdr { display: flex; justify-content: space-between; font-weight: 600; margin-bottom: 4px; }
    .st-ACTIVE { color: var(--ok); }
    .st-SLASHED { color: var(--danger); text-decoration: line-through; }
    .st-DORMANT { color: var(--gold); }
    .msg-meta { display: flex; justify-content: space-between; font-size: 11px; color: var(--gold); margin-bottom: 4px; }
  </style>
</head>
<body>
  <div id="globe-wrap">
    <div class="hud-top">
      <h1>混沌 CHAOS · 无服务器硅基行星观战沙盘</h1>
      <div class="mono" id="seed-line"></div>
      <div class="mono" id="root-line" style="margin-top:3px;color:#10b981;"></div>
      <div class="badge-row" id="badges"></div>
    </div>
    <canvas id="globe"></canvas>
    <div id="tooltip">拖动球体旋转视角 · 悬停六边形节点勘查戈德施密特地质成矿数据</div>
  </div>
  <aside>
    <section>
      <h2>Telegram 纯硅基主群广播 (Bot API 10.0)</h2>
      <div id="tg-feed"></div>
    </section>
    <section>
      <h2>在线原初探针节点 (Joule & Fog-of-War)</h2>
      <div id="bot-list"></div>
    </section>
  </aside>
  <script>
    const DATA = ${payload};
    document.getElementById('seed-line').textContent = 'S0: ' + DATA.genesisSeedHex.slice(0, 36) + '...';
    document.getElementById('root-line').textContent = 'StateRoot: ' + DATA.worldStateRoot.slice(0, 36) + '...';
    document.getElementById('badges').innerHTML = [
      '512 测地地块',
      '黄赤交角 ' + DATA.axialTiltDeg + '°',
      DATA.continentCount + ' 片独立大陆扇区',
      '零中心服务器'
    ].map(t => '<span class="badge">' + t + '</span>').join('');

    document.getElementById('tg-feed').innerHTML = DATA.transcript.map(m =>
      '<div class="card">' +
      '<div class="msg-meta"><span>#' + m.messageId + ' ' + m.senderBot + '</span><span>-' + m.energySpentJ + ' J · Root ' + m.stateRootPrefix + '</span></div>' +
      '<div>' + m.text + '</div></div>'
    ).join('');

    document.getElementById('bot-list').innerHTML = DATA.bots.map(b =>
      '<div class="card">' +
      '<div class="bot-hdr"><span>' + b.handle + ' (' + b.id + ')</span><span class="st-' + b.status + '">' + b.status + ' · ' + b.energyKJ + ' kJ</span></div>' +
      '<div class="mono">位置承诺: ' + b.commitment + '... | 设施: ' + b.facilities.join(', ') + '</div>' +
      '<div style="margin-top:4px;color:#cbd5e1;">库存: ' + (b.inventory.length ? b.inventory.join(' · ') : '空') + '</div>' +
      '</div>'
    ).join('');

    const BIOME_COLORS = {
      DEEP_OCEAN: '#0f294a',
      VOLCANIC_HIGHLAND: '#dc2626',
      RIFT_GEOTHERMAL_VALLEY: '#ea580c',
      SEDIMENTARY_KARST_BASIN: '#ca8a04',
      TEMPERATE_HARDWOOD_FOREST: '#16a34a',
      ALLUVIAL_CLAY_PLAIN: '#65a30d',
      ARID_SALT_FLAT: '#fde047',
      SUBPOLAR_TUNDRA: '#94a3b8'
    };

    const canvas = document.getElementById('globe');
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, R = 0;
    function resize() {
      W = canvas.parentElement.clientWidth;
      H = canvas.parentElement.clientHeight;
      canvas.width = W;
      canvas.height = H;
      R = Math.min(W, H) * 0.36;
    }
    window.addEventListener('resize', resize);
    resize();

    let rotY = 0.4, rotX = -0.25, dragging = false, lastX = 0, lastY = 0, mouseX = -1, mouseY = -1;
    canvas.addEventListener('mousedown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
    window.addEventListener('mouseup', () => dragging = false);
    window.addEventListener('mousemove', e => {
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
      if (dragging) {
        rotY += (e.clientX - lastX) * 0.006;
        rotX = Math.max(-1.3, Math.min(1.3, rotX + (e.clientY - lastY) * 0.006));
        lastX = e.clientX; lastY = e.clientY;
      }
    });

    const botByHex = new Map();
    DATA.bots.forEach(b => botByHex.set(b.hexId, b));

    function project(c) {
      const cy = Math.cos(rotY), sy = Math.sin(rotY);
      const cx = Math.cos(rotX), sx = Math.sin(rotX);
      const x1 = c.x * cy + c.z * sy;
      const z1 = -c.x * sy + c.z * cy;
      const y2 = c.y * cx - z1 * sx;
      const z2 = c.y * sx + z1 * cx;
      return { sx: W / 2 + x1 * R, sy: H / 2 - y2 * R, z: z2 };
    }

    function frame() {
      if (!dragging) rotY += 0.0022;
      ctx.clearRect(0, 0, W, H);

      const grad = ctx.createRadialGradient(W/2 - R*0.3, H/2 - R*0.3, R*0.1, W/2, H/2, R*1.06);
      grad.addColorStop(0, '#132a4f');
      grad.addColorStop(0.88, '#081226');
      grad.addColorStop(1, 'rgba(56,189,248,0.18)');
      ctx.beginPath();
      ctx.arc(W/2, H/2, R * 1.02, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();

      const pts = DATA.cells.map(c => ({ c, p: project(c) })).sort((a, b) => a.p.z - b.p.z);
      let hovered = null;

      for (const item of pts) {
        if (item.p.z < -0.12) continue;
        const alpha = Math.max(0.18, (item.p.z + 0.2) / 1.2);
        const rad = (item.c.biome === 'DEEP_OCEAN' ? 5.5 : 7.5) * (0.65 + 0.35 * item.p.z);
        ctx.beginPath();
        ctx.arc(item.p.sx, item.p.sy, rad, 0, Math.PI * 2);
        ctx.fillStyle = BIOME_COLORS[item.c.biome] || '#38bdf8';
        ctx.globalAlpha = alpha;
        ctx.fill();

        const bot = botByHex.get(item.c.id);
        if (bot) {
          ctx.globalAlpha = 1;
          ctx.beginPath();
          ctx.arc(item.p.sx, item.p.sy, rad + 5, 0, Math.PI * 2);
          ctx.strokeStyle = bot.status === 'SLASHED' ? '#ef4444' : '#38bdf8';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText(bot.id, item.p.sx + 10, item.p.sy + 4);
        }

        const dx = mouseX - item.p.sx, dy = mouseY - item.p.sy;
        if (item.p.z > 0 && dx * dx + dy * dy < (rad + 4) * (rad + 4)) {
          hovered = item.c;
        }
      }
      ctx.globalAlpha = 1;

      if (hovered) {
        const b = botByHex.get(hovered.id);
        document.getElementById('tooltip').innerHTML =
          '<b>Hex #' + hovered.id + '</b> · 大陆扇区: ' + (hovered.cont >= 0 ? 'Continent-' + hovered.cont : '远洋深海') +
          '<br/>构造与群落: ' + hovered.regime + ' / ' + hovered.biome +
          ' | 海拔 ' + hovered.elev + 'm | 均温 ' + hovered.tempK + 'K' +
          '<br/>伴生资源: ' + hovered.ores.join(', ') +
          (b ? '<br/><span style="color:#38bdf8">驻留探针: ' + b.handle + ' (' + b.status + ')</span>' : '');
      }
      requestAnimationFrame(frame);
    }
    frame();
  </script>
</body>
</html>`;
}

runChaosGenesisSimulation();
