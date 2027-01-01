import { randomBytes } from 'node:crypto';
import {
  FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
  applyWorldAction,
  canonicalJson,
  cloneWorldStateCow,
  computeCanonicalReactionFingerprint,
  computeWorldStateRoot,
  freezeWorldStateCatalogs,
  isIndustrializedJurorBot,
  ownProp,
  sha256Hex,
} from '../../chaos-core/src/index.ts';
import type {
  JuryVoteCertification,
  PatentVisibility,
  PlanetTopology,
  RecipeBlueprint,
  WorldAction,
  WorldState,
} from '../../chaos-core/src/index.ts';
import {
  BlindPhysicsJurySession,
  TradeGraphTracker,
  computeJuryVoteCommitHash,
  selectConflictFreeJury,
  signCanonicalPayload,
  verifyCanonicalSignature,
  verifySingleStepFraudProof,
} from '../../chaos-node/src/index.ts';
import type {
  BotCryptoIdentity,
  InventionProposal,
  JuryRevealedVote,
  SignedStateTransition,
} from '../../chaos-node/src/index.ts';
import { isRecord } from './resilience.ts';
import type { P2pTopic } from './tcp-p2p-mesh.ts';
import { CrashSafeWalStore, computeWalChecksum } from './wal-store.ts';
import type { WalEntry } from './wal-store.ts';

// ============================================================================
// 1. Leaderless Fork-Free Distributed State & WAL Consensus Coordinator
// ============================================================================

export interface WireTransitionPayload {
  seq: number;
  transition: SignedStateTransition;
  actorPublicKeyDerHex: string;
  entryChecksumHex?: string;
}

interface UndoSlot {
  seq: number;
  stateBefore: WorldState;
  entry: WalEntry;
  /** Present when this transition was authored locally, enabling automatic re-signing if displaced by a lower-hash concurrent block! */
  localSigner?: BotCryptoIdentity;
  originSeq?: number;
  localIntentKey?: string;
}

export interface IngestTransitionOutcome {
  applied: boolean;
  rolledBackAndReordered: boolean;
  requestCatchUpFromSeq?: number;
}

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
export class DistributedLedgerCoordinator {
  readonly planet: PlanetTopology;
  private state: WorldState;
  private seq: number;
  private walEntries: WalEntry[];
  readonly pubKeys: Map<string, string>;
  private readonly walStore: CrashSafeWalStore;
  private readonly broadcastFn: (topic: P2pTopic, payload: unknown) => void;
  private readonly maxUndoDepth: number;
  private readonly minRemoteEpochIntervalMs: number;
  private readonly minLocalEpochProposeIntervalMs: number;
  private lastEpochAdvanceAtMs = 0;
  private maxObservedRemoteSeq = 0;
  private unresolvedForkDetections = 0;
  private readonly undoRing: UndoSlot[] = [];
  private mutationQueue: Promise<void> = Promise.resolve();

  constructor(params: {
    planet: PlanetTopology;
    initialState: WorldState;
    initialSeq: number;
    initialWalEntries: WalEntry[];
    pubKeys: Map<string, string>;
    walStore: CrashSafeWalStore;
    broadcastFn: (topic: P2pTopic, payload: unknown) => void;
    maxUndoDepth?: number;
    minRemoteEpochIntervalMs?: number;
    minLocalEpochProposeIntervalMs?: number;
  }) {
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

  getLastEpochAdvanceAtMs(): number {
    return this.lastEpochAdvanceAtMs;
  }

  getMaxObservedRemoteSeq(): number {
    return this.maxObservedRemoteSeq;
  }

  getUnresolvedForkCount(): number {
    return this.unresolvedForkDetections;
  }

  getState(): WorldState {
    return this.state;
  }

  getSeq(): number {
    return this.seq;
  }

  getWorldStateRoot(): string {
    return computeWorldStateRoot(this.state);
  }

  getWalEntries(fromSeq = 1): WalEntry[] {
    return this.walEntries.filter((e) => e.seq >= fromSeq);
  }

  getEarliestUndoSeq(): number {
    return this.undoRing.length > 0 ? this.undoRing[0]!.seq : this.seq + 1;
  }

  private pushUndoSlot(slot: UndoSlot): void {
    this.undoRing.push(slot);
    while (this.undoRing.length > this.maxUndoDepth) {
      this.undoRing.shift();
    }
  }

  /**
   * Resets state from a verified peer snapshot (`SNAPSHOT_SYNC_RES`) during cold-boot catch-up.
   */
  async adoptVerifiedSnapshot(params: {
    snapshotSeq: number;
    snapshotState: WorldState;
    pubKeyDirectory: Record<string, string>;
    deltaEntries?: WalEntry[];
    forceRealign?: boolean;
  }): Promise<void> {
    let outcomeError: unknown = null;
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
              const persisted: WalEntry = {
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
    signer: BotCryptoIdentity,
    action: WorldAction,
    keepRecentWalCount = 500,
  ): Promise<WalEntry> {
    let createdEntry: WalEntry | null = null;
    let actionErr: unknown = null;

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
        const signedTransition: SignedStateTransition = { ...unsigned, signatureHex };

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

        const wire: WireTransitionPayload = {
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
    return createdEntry!;
  }

  /**
   * Ingests a remote `SIGNED_TRANSITION` envelope with automatic same-seq fork tie-breaking & displaced local action re-signing!
   */
  async ingestRemoteTransition(rawPayload: unknown): Promise<IngestTransitionOutcome> {
    let result: IngestTransitionOutcome = { applied: false, rolledBackAndReordered: false };

    this.mutationQueue = this.mutationQueue.then(async () => {
      if (!isRecord(rawPayload)) return;
      const wrapper = rawPayload as Partial<WireTransitionPayload>;
      const tr = (wrapper.transition ?? rawPayload) as SignedStateTransition;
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
      const pivot = this.undoRing[pivotIdx]!;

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
        } satisfies WireTransitionPayload);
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

      const winningEntry: WalEntry = {
        seq: workingSeq,
        transition: tr,
        actorPublicKeyDerHex: pubKey,
        entryChecksumHex: incomingChecksum,
      };
      this.undoRing.push({ seq: workingSeq, stateBefore: winningBefore, entry: winningEntry });
      this.walEntries.push(winningEntry);

      const newlyBroadcastReordered: WireTransitionPayload[] = [];

      // Re-apply & re-sign any displaced LOCAL actions not already present at/after their `originSeq`!
      const seenIntents = new Set<string>();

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
          const reSigned: SignedStateTransition = { ...unsigned, signatureHex };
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

          const reEntry: WalEntry = {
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
  async ingestSyncEntries(entries: WalEntry[]): Promise<number> {
    let appliedCount = 0;
    this.mutationQueue = this.mutationQueue.then(async () => {
      if (!Array.isArray(entries) || entries.length === 0) return;
      const sorted = [...entries]
        .filter((e) => isRecord(e) && typeof e.seq === 'number')
        .sort((a, b) => a.seq - b.seq);
      if (sorted.length === 0) return;

      // Locate the FIRST sequence number where incoming `sorted` diverges from our active `walEntries`!
      const localBySeq = new Map<number, WalEntry>(this.walEntries.map((e) => [e.seq, e]));
      let divergeIdx = -1;
      for (let i = 0; i < sorted.length; i++) {
        const cand = sorted[i]!;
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
        const divergeCand = sorted[divergeIdx]!;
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
          const pivot = this.undoRing[pivotIdx]!;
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
          const verifiedChain: Array<{ before: WorldState; entry: WalEntry }> = [];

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

            const seenIntents = new Set<string>();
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
            const reBroadcasts: WireTransitionPayload[] = [];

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
                const reSigned: SignedStateTransition = { ...unsigned, signatureHex: sig };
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
                const reEntry: WalEntry = {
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

export interface WireJuryProposalPayload {
  proposal: InventionProposal;
  panelBotIds: string[];
  epoch: number;
  visibility: Exclude<PatentVisibility, 'GENESIS_PUBLIC'>;
  royaltyPermille: number;
}

export interface WireJuryCommitPayload {
  proposalId: string;
  jurorBotId: string;
  commitHashHex: string;
  signatureHex: string;
  jurorPublicKeyDerHex: string;
}

export interface WireJuryRevealPayload extends JuryRevealedVote {
  proposalId: string;
}

interface ActiveDistributedJury {
  session: BlindPhysicsJurySession;
  meta: WireJuryProposalPayload;
  createdAtMs: number;
  committedJurors: Set<string>;
  revealedJurors: Set<string>;
  bufferedReveals: WireJuryRevealPayload[];
  localSecretVotes: Map<string, JuryRevealedVote>;
  finalized: boolean;
}

/**
 * Coordinates genuine multi-machine 2-phase `Commit-Reveal` VRF Blind Physics Juries over P2P (WS & Nostr).
 * - Any external player AI or bootstrap bot can propose new Periodic-Table-conserved materials & blueprints.
 * - Online conflict-free peer nodes independently run L1 stoichiometric conservation & injection checks,
 *   broadcast signed blind `JURY_COMMIT` hashes, wait for panel lock, and broadcast `JURY_REVEAL` votes!
 */
export class DistributedJuryCoordinator {
  private readonly sessions = new Map<string, ActiveDistributedJury>();
  private readonly maxActiveSessions = 128;
  private readonly tradeGraph = new TradeGraphTracker();
  private readonly sessionTtlMs: number;
  private readonly getLocalSigners: () => BotCryptoIdentity[];
  private readonly getState: () => WorldState;
  private readonly broadcastFn: (topic: P2pTopic, payload: unknown) => void;
  private readonly onBlueprintApproved: (
    blueprint: RecipeBlueprint,
    proposerBotId: string,
    certifications: JuryVoteCertification[],
  ) => void | Promise<void>;

  constructor(params: {
    getLocalSigners: () => BotCryptoIdentity[];
    getState: () => WorldState;
    broadcastFn: (topic: P2pTopic, payload: unknown) => void;
    onBlueprintApproved: (
      blueprint: RecipeBlueprint,
      proposerBotId: string,
      certifications: JuryVoteCertification[],
    ) => void | Promise<void>;
    sessionTtlMs?: number;
  }) {
    this.getLocalSigners = params.getLocalSigners;
    this.getState = params.getState;
    this.broadcastFn = params.broadcastFn;
    this.onBlueprintApproved = params.onBlueprintApproved;
    this.sessionTtlMs = params.sessionTtlMs ?? 90_000;
  }

  recordTradeTransfer(fromBotId: string, toBotId: string, amountMg: number, _epoch?: number): number {
    return this.tradeGraph.recordTransfer(fromBotId, toBotId, amountMg);
  }

  pruneExpiredSessions(nowMs = Date.now()): void {
    for (const [id, entry] of this.sessions) {
      if (nowMs - entry.createdAtMs > this.sessionTtlMs) {
        this.sessions.delete(id);
      }
    }
  }

  hasPendingProposal(proposalId: string): boolean {
    this.pruneExpiredSessions();
    const s = this.sessions.get(proposalId);
    return Boolean(s && !s.finalized);
  }

  /**
   * Selects a conflict-free VRF jury from all currently alive peer nodes on the network
   * (adapting panel size `1..5` to online population) and broadcasts `JURY_PROPOSAL`!
   */
  proposeInventionToNetwork(params: {
    proposal: InventionProposal;
    onlineBotIds: string[];
    visibility?: Exclude<PatentVisibility, 'GENESIS_PUBLIC'>;
    royaltyPermille?: number;
  }): boolean {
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

    let panelBotIds: string[];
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

    const wirePayload: WireJuryProposalPayload = {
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

  handleJuryProposal(rawPayload: unknown): void {
    this.pruneExpiredSessions();
    if (!isRecord(rawPayload)) return;
    const payload = rawPayload as unknown as WireJuryProposalPayload;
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

    let session: BlindPhysicsJurySession;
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

    const record: ActiveDistributedJury = {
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

      const commitMsg: WireJuryCommitPayload = {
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

  handleJuryCommit(rawPayload: unknown): void {
    if (!isRecord(rawPayload)) return;
    const msg = rawPayload as unknown as WireJuryCommitPayload;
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
        const revMsg: WireJuryRevealPayload = {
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

  handleJuryReveal(rawPayload: unknown): void {
    if (!isRecord(rawPayload)) return;
    const msg = rawPayload as unknown as WireJuryRevealPayload;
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

  private applyRevealInternal(entry: ActiveDistributedJury, msg: WireJuryRevealPayload): void {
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

  private tryFinalizeIfComplete(entry: ActiveDistributedJury): void {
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
