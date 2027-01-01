import {
  FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
  computeJuryVoteCommitHash,
  getEffectiveMaterialCatalog,
  sha256Hex,
  validateDynamicMaterialSpec,
  validateFirstPrinciplesBlueprintLaws,
  verifyStoichiometricConservation,
} from '../../chaos-core/src/index.ts';
import type {
  JuryVoteCertification,
  MaterialSpec,
  PatentVisibility,
  ProcessEnvelope,
  RecipeBlueprint,
} from '../../chaos-core/src/index.ts';
import {
  TradeGraphTracker,
  sanitizeBlueprintProposal,
  verifyCanonicalSignature,
} from './anti-cheat.ts';

export { computeJuryVoteCommitHash };

export interface InventionProposal {
  id: string;
  proposerBotId: string;
  nameZh: string;
  description: string;
  /** Optional new chemical compounds or engineered components introduced by this invention */
  newMaterials?: MaterialSpec[];
  inputsMg: Record<string, number>;
  outputsMg: Record<string, number>;
  byproductsMg: Record<string, number>;
  minTempK: number;
  minPressurePa: number;
  requiredToleranceUm: number;
  activationEnergyJ: number;
  grantsFacility?: ProcessEnvelope;
  grantsTransportFrictionMilli?: number;
  grantsOceanNavigation?: boolean;
  grantsRadioRangeKm?: number;
  grantsOrbitalLaunch?: boolean;
}

export function selectConflictFreeJury(params: {
  epochPulseHashHex: string;
  proposalId: string;
  /** Optional scale-invariant stoichiometric fingerprint (`computeCanonicalReactionFingerprint`), immune to proposalId grinding! */
  reactionFingerprintHex?: string;
  proposerBotId: string;
  candidateBotIds: string[];
  tradeGraph: TradeGraphTracker;
  jurySize?: number;
}): string[] {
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

export interface JuryRevealedVote {
  jurorBotId: string;
  approve: boolean;
  assessedMinTempK: number;
  saltHex: string;
  rationale: string;
}

export interface JuryFinalVerdict {
  approved: boolean;
  approvalCount: number;
  panelSize: number;
  blueprint?: RecipeBlueprint;
  /** Cryptographic signed commit-reveal vote tickets for L1 verification */
  certifications?: JuryVoteCertification[];
  rewardedJurors: string[];
  penalizedJurors: string[];
  rejectionReason?: string;
}

/**
 * Two-Phase Commit-Reveal Blind Physics Jury Session (Infinite Tech-Tree Edition).
 * Supports co-registering unlimited new Periodic-Table-conserved compounds & orbital launch vehicles!
 */
export class BlindPhysicsJurySession {
  readonly proposal: InventionProposal;
  readonly panelBotIds: string[];
  private readonly commits = new Map<string, string>();
  private readonly commitSignatures = new Map<string, string>();
  private readonly reveals = new Map<string, JuryRevealedVote>();
  private commitsLocked = false;

  constructor(
    proposal: InventionProposal,
    panelBotIds: string[],
    existingCustomMaterials?: Record<string, MaterialSpec>,
    currentEpoch?: number,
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
    const candidateCatalog: Record<string, MaterialSpec> = {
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
      const candidateBp: RecipeBlueprint = {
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

  submitSignedCommit(params: {
    jurorBotId: string;
    commitHashHex: string;
    signatureHex: string;
    jurorPublicKeyDerHex: string;
  }): void {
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

  lockCommitPhase(): void {
    this.commitsLocked = true;
  }

  revealVote(vote: JuryRevealedVote): void {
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

  finalize(params: {
    epoch: number;
    visibility: Exclude<PatentVisibility, 'GENESIS_PUBLIC'>;
    royaltyPermille?: number;
  }): JuryFinalVerdict {
    if (!this.commitsLocked) {
      throw new Error('Commit phase must be locked before finalizing jury');
    }

    const panelSize = this.panelBotIds.length;
    const requiredSupermajority = Math.ceil(panelSize * 0.8);

    const approvingVotes: JuryRevealedVote[] = [];
    const rejectingVotes: JuryRevealedVote[] = [];
    const nonRevealers: string[] = [];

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
    const medianAssessedTempK = sortedTemps[Math.floor(sortedTemps.length / 2)]!;
    const enforcedMinTempK = Math.max(this.proposal.minTempK, medianAssessedTempK);

    const royaltyPermille =
      params.visibility === 'OPEN_PATENT' ? (params.royaltyPermille ?? 30) : 0;

    const blueprint: RecipeBlueprint = {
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

    const certifications: JuryVoteCertification[] = approvingVotes.map((v) => ({
      jurorBotId: v.jurorBotId,
      commitHashHex: this.commits.get(v.jurorBotId)!,
      signatureHex: this.commitSignatures.get(v.jurorBotId)!,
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
