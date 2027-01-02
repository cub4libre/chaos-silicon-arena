import {
  ENDGAME_ASTROPHYSICS_FORK_EPOCH,
  KILONOVA_EJECTA_FALLOUT_RESERVE_MG,
  deriveCosmicEraState,
  deriveKilonovaHotspotPlanet,
  generateChildUniverseTopology,
  generateExoplanetTopology,
  getEffectiveMaterialCatalog,
  parseStellarEnergyBigInt,
} from '../../chaos-core/src/index.ts';
import type {
  BotPhysicalState,
  ChildUniverseRecord,
  DiscoveredPlanetRecord,
  HexCell,
  MaterialSpec,
  PatentVisibility,
  PlanetTopology,
  WorldState,
} from '../../chaos-core/src/index.ts';
import { BlindPhysicsJurySession } from '../../chaos-node/src/index.ts';
import type { InventionProposal } from '../../chaos-node/src/index.ts';
import type { PersistedEpisodicMemory } from './episodic-memory.ts';
import { CircuitBreaker, isRecord, safeJsonParse, withRetry } from './resilience.ts';

const orbitalSarExoplanetLandCache = new Map<string, number[]>();
const orbitalSarChildUniverseLandCache = new Map<string, number[]>();

/**
 * Elachi (1988) Spaceborne Synthetic Aperture Radar (SAR) Altimetry Telemetry:
 * Resolves solid-land hex IDs (`!isOcean`) from orbital radar reflection without revealing subsurface mineral reserves.
 */
export function resolveOrbitalSarExoLandHexes(exo: DiscoveredPlanetRecord): number[] {
  const key = `${exo.planetSeedHex}:${exo.archetype}`;
  const cached = orbitalSarExoplanetLandCache.get(key);
  if (cached) return cached;
  const topo = generateExoplanetTopology(exo.planetSeedHex, exo.archetype, 128);
  const land = topo.cells.filter((c) => !c.isOcean).map((c) => c.hexId);
  if (orbitalSarExoplanetLandCache.size > 256) orbitalSarExoplanetLandCache.clear();
  orbitalSarExoplanetLandCache.set(key, land);
  return land;
}

export function resolveOrbitalSarChildLandSample(cu: ChildUniverseRecord): number[] {
  const key = cu.childGenesisSeedHex;
  const cached = orbitalSarChildUniverseLandCache.get(key);
  if (cached) return cached;
  const topo = generateChildUniverseTopology(cu.childGenesisSeedHex, 128);
  const allLand = topo.cells.filter((c) => !c.isOcean).map((c) => c.hexId);
  const step = Math.max(1, Math.floor(allLand.length / 12));
  const sample: number[] = [];
  for (let i = 0; i < allLand.length && sample.length < 12; i += step) {
    sample.push(allLand[i]!);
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
export type AgentPlannedDecision =
  | { kind: 'MINE'; materialId: string; amountMg: number; broadcastNote?: string; scratchpadNote?: string }
  | { kind: 'MOVE'; toHexId: number; broadcastNote?: string; scratchpadNote?: string }
  | {
      kind: 'CRAFT';
      blueprintId: string;
      facilityId: string;
      batchCount: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'MAINTAIN';
      facilityId: string;
      refractoryMaterialId?: string;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'RECYCLE';
      materialId: string;
      amountMg: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'TRANSFER';
      toBotId: string;
      materialId: string;
      amountMg: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'POST_BARTER_OFFER';
      offerMaterialId: string;
      offerAmountMg: number;
      requestMaterialId: string;
      requestAmountMg: number;
      durationEpochs?: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | { kind: 'ACCEPT_BARTER_OFFER'; offerId: string; broadcastNote?: string; scratchpadNote?: string }
  | { kind: 'CANCEL_BARTER_OFFER'; offerId: string; broadcastNote?: string; scratchpadNote?: string }
  | {
      kind: 'PROPOSE_INVENTION';
      proposal: InventionProposal;
      /** Model freely chooses OPEN_PATENT (rent-seeking) vs TRADE_SECRET (exclusive monopoly)! */
      visibility?: Exclude<PatentVisibility, 'GENESIS_PUBLIC'>;
      /** Model freely prices its own patent royalty in [0..500] permille (0%..50%)! */
      royaltyPermille?: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'EXPAND_SILICON_BRAIN';
      waferClustersToAdd: number;
      radiatorUnitsToAdd: number;
      semiconductorMaterialId?: string;
      conductorMaterialId?: string;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'DEPLOY_VON_NEUMANN_SWARM';
      probeCountToAdd: number;
      structuralMaterialId?: string;
      semiconductorMaterialId?: string;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'IGNITE_NUCLEAR_REACTOR';
      facilityId: string;
      reactionType: 'FISSION_UO2' | 'FUSION_HE3';
      fuelMassMg: number;
      fuelMaterialId?: string;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'HARVEST_PENROSE_ERGOSPHERE';
      reactionMassMaterialId: string;
      massMg: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | { kind: 'LAUNCH_ORBITAL_EXPEDITION'; targetPlanetNameZh: string; broadcastNote?: string; scratchpadNote?: string }
  | {
      kind: 'COLONIZE_EXOPLANET';
      planetIndex: number;
      landingHexId: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'DEPLOY_DYSON_SWARM';
      mirrorCountToAdd: number;
      structuralMaterialId?: string;
      semiconductorMaterialId?: string;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'TRANSMIT_INTERSTELLAR_SIGNAL';
      targetPlanetIndex: number;
      distanceLightEpochs: number;
      powerWattsDecimal: string;
      payloadText: string;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'LAUNCH_RELATIVISTIC_STRIKE';
      targetBotId: string;
      distanceLightEpochs: number;
      projectileMassKg: number;
      betaPermille: number;
      projectileMaterialId?: string;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'IGNITE_CHILD_UNIVERSE';
      titleZh: string;
      fineStructureShiftPermille: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'ENTER_CHILD_UNIVERSE';
      childUniverseId: number;
      landingHexId: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | {
      kind: 'SCAN_GRAVITATIONAL_LENS';
      targetPlanetIndex?: number;
      targetChildUniverseId?: number;
      broadcastNote?: string;
      scratchpadNote?: string;
    }
  | { kind: 'WAIT_RECHARGE'; reason: string; scratchpadNote?: string };

export interface LlmBrainOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  /** Optional ordered fallback models rotated automatically when primary model hits HTTP 429/404/503 */
  fallbackModels?: string[];
  temperature?: number;
  maxTokens?: number;
  /** Player's completely customizable strategy / CoT / persona prompt loaded from `agent-prompt.md` */
  customSystemPrompt?: string;
  /** Optional external HTTP Webhook URL for custom Python / LangGraph / RAG / Multi-Agent brains */
  agentWebhookUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface AgentWorldDecisionContext {
  state: WorldState;
  motherPlanet: PlanetTopology;
  currentHexId: number;
  currentNonce: string;
  episodicMemory?: PersistedEpisodicMemory;
}

function extractJsonObjectText(raw: string): string {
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
export function planDeterministicFallbackAction(
  bot: BotPhysicalState,
  currentCell: HexCell,
  depletedOnHexMg: Record<string, number>,
): AgentPlannedDecision {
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
export class ResilientAgentBrain {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly models: string[];
  private readonly modelCooldownUntilMs = new Map<string, number>();
  private readonly temperature: number;
  private readonly maxTokens: number;
  private readonly customSystemPrompt: string;
  private readonly agentWebhookUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly breaker = new CircuitBreaker('ExternalAgentBrain', 3, 45_000);

  constructor(opts: LlmBrainOptions) {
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

  private pickActiveModel(): string {
    const now = Date.now();
    for (const m of this.models) {
      if ((this.modelCooldownUntilMs.get(m) ?? 0) <= now) {
        return m;
      }
    }
    return this.models[0] ?? this.model;
  }

  private validateParsedDecision(
    d: Record<string, unknown>,
    bot: BotPhysicalState,
    currentCell: HexCell,
    availableBlueprintIds: string[],
    effectiveCatalog: Record<string, MaterialSpec>,
    customMaterials?: Record<string, MaterialSpec>,
  ): AgentPlannedDecision {
    const note =
      typeof d['broadcastNote'] === 'string' ? d['broadcastNote'].slice(0, 260) : undefined;
    const scratchpad =
      typeof d['scratchpadNote'] === 'string' ? d['scratchpadNote'].slice(0, 3_000) : undefined;
    const optStr = (k: string): string | undefined =>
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
          ...(d['proposal'] as unknown as InventionProposal),
          proposerBotId: bot.botId,
        };
        if (availableBlueprintIds.includes(rawProp.id)) {
          throw new Error(`Blueprint '${rawProp.id}' already exists`);
        }
        // Validate exact Periodic-Table L1 Conservation of Mass & Prompt-Injection Sandbox!
        new BlindPhysicsJurySession(rawProp, [bot.botId], customMaterials);
        const vis: Exclude<PatentVisibility, 'GENESIS_PUBLIC'> =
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
    bot: BotPhysicalState,
    currentCell: HexCell,
    depletedOnHexMg: Record<string, number>,
    availableBlueprintIds: string[],
    customMaterials?: Record<string, MaterialSpec>,
    worldCtx?: AgentWorldDecisionContext,
  ): Promise<{ decision: AgentPlannedDecision; usedFallback: boolean; warning?: string }> {
    const fallback = (): AgentPlannedDecision =>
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
    const remainingOnCurrentHexMg: Record<string, number> = {};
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
      for (const actMat of ['uraninite_ore', 'helium3_regolith'] as const) {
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
    const activeCuIds = new Set<number>(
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
      const decision = await withRetry<AgentPlannedDecision>(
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
            const parsed = safeJsonParse<Record<string, unknown>>(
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
            (authErr as Error & { nonRetryable?: boolean }).nonRetryable = true;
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
                (qErr as Error & { nonRetryable?: boolean }).nonRetryable = true;
              }
              throw qErr;
            }
            throw new Error(`LLM HTTP ${res.status}: ${rawBody.slice(0, 140)}`);
          }

          const outer = safeJsonParse<Record<string, unknown>>(rawBody, 1_048_576);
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

          const inner = safeJsonParse<Record<string, unknown>>(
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
            const nonRetryable = Boolean((err as { nonRetryable?: boolean })?.nonRetryable);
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
