import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { HexCell } from '../../chaos-core/src/index.ts';
import { isRecord, safeJsonParse } from './resilience.ts';

export interface VisitedHexMemory {
  realm: string;
  hexId: number;
  biome: string;
  elevationM: number;
  ambientTempK: number;
  observedRemainingMg: Record<string, number>;
  observedAtEpoch: number;
}

export interface ActionFeedbackMemory {
  epoch: number;
  tick: number;
  actionKind: string;
  outcome: 'SUCCESS' | 'PHYSICS_REJECTED';
  detail: string;
}

export interface PersistedEpisodicMemory {
  visitedHexes: VisitedHexMemory[];
  recentFeedback: ActionFeedbackMemory[];
  /** Free-form persistent working memory / macro-skill notes written & maintained by the player's own AI model! */
  agentScratchpad: string;
}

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
export class EpisodicMemoryStore {
  private readonly filePath: string;
  private data: PersistedEpisodicMemory = {
    visitedHexes: [],
    recentFeedback: [],
    agentScratchpad: '',
  };

  constructor(stateDataDir: string, fileName = 'episodic-memory.json') {
    this.filePath = join(stateDataDir, fileName);
    this.load(stateDataDir);
  }

  private load(dir: string): void {
    try {
      mkdirSync(dir, { recursive: true });
      if (!existsSync(this.filePath)) return;
      const parsed = safeJsonParse<PersistedEpisodicMemory>(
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

  save(): void {
    try {
      writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch {
      // Ignore write failures on ephemeral FS
    }
  }

  recordHexObservation(params: {
    realm: string;
    cell: HexCell;
    depletedOnHexMg: Record<string, number>;
    epoch: number;
  }): void {
    const remaining: Record<string, number> = {};
    for (const [mat, initMg] of Object.entries(params.cell.reservesMg)) {
      const rem = Math.max(0, initMg - (params.depletedOnHexMg[mat] ?? 0));
      if (rem > 0) remaining[mat] = rem;
    }

    const idx = this.data.visitedHexes.findIndex(
      (v) => v.realm === params.realm && v.hexId === params.cell.hexId,
    );
    const record: VisitedHexMemory = {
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

  recordActionFeedback(entry: ActionFeedbackMemory): void {
    this.data.recentFeedback.push({
      ...entry,
      detail: entry.detail.slice(0, 320),
    });
    while (this.data.recentFeedback.length > MAX_FEEDBACK_ENTRIES) {
      this.data.recentFeedback.shift();
    }
  }

  updateScratchpad(nextNotes: string): void {
    this.data.agentScratchpad = nextNotes.slice(0, MAX_SCRATCHPAD_CHARS);
  }

  getSnapshot(): PersistedEpisodicMemory {
    return this.data;
  }
}
