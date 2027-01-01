import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from 'node:crypto';
import {
  ENDGAME_ASTROPHYSICS_FORK_EPOCH,
  FIRST_PRINCIPLES_PHYSICS_FORK_EPOCH,
  JURY_CONFLICT_HARDENING_FORK_EPOCH,
  applyWorldAction,
  canonicalJson,
  computeJuryVoteCommitHash,
  computeWorldStateRoot,
  isIndustrializedJurorBot,
  ownProp,
  sha256Hex,
  verifyEpochAdvancePowTicket,
} from '../../chaos-core/src/index.ts';
import type {
  JuryVoteCertification,
  PlanetTopology,
  RecipeBlueprint,
  SlashFraudEvidence,
  WorldAction,
  WorldState,
} from '../../chaos-core/src/index.ts';

export interface BotCryptoIdentity {
  botId: string;
  publicKeyDerHex: string;
  privateKeyDerHex: string;
}

export function generateBotIdentity(botId: string): BotCryptoIdentity {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  return {
    botId,
    publicKeyDerHex: publicKey.export({ type: 'spki', format: 'der' }).toString('hex'),
    privateKeyDerHex: privateKey.export({ type: 'pkcs8', format: 'der' }).toString('hex'),
  };
}

export function signCanonicalPayload(payload: unknown, privateKeyDerHex: string): string {
  const privKey = createPrivateKey({
    key: Buffer.from(privateKeyDerHex, 'hex'),
    format: 'der',
    type: 'pkcs8',
  });
  const data = Buffer.from(canonicalJson(payload), 'utf8');
  return sign(null, data, privKey).toString('hex');
}

export function verifyCanonicalSignature(
  payload: unknown,
  signatureHex: string,
  publicKeyDerHex: string,
): boolean {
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

export interface SignedStateTransition {
  actorBotId: string;
  preStateRootHex: string;
  action: WorldAction;
  claimedPostStateRootHex: string;
  signatureHex: string;
}

export interface FraudProofVerdict {
  fraudProven: boolean;
  reason: string;
  expectedPostStateRootHex?: string;
}

/**
 * Verifies that `actorBotId` on the outer `SignedStateTransition` is strictly authorized
 * to execute the inner `WorldAction` (blocks cross-bot inventory/movement/strike hijacking!).
 */
export function verifyActionActorAuthorization(
  actorBotId: string,
  action: WorldAction,
): { authorized: boolean; reason?: string } {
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

function verifySlashFraudEvidenceCryptographically(params: {
  preState: WorldState;
  actualPreRoot: string;
  planet: PlanetTopology;
  accusedBotId: string;
  accusedPublicKeyDerHex: string;
  evidence: SlashFraudEvidence;
}): { validEvidence: boolean; reason: string } {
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

function verifyJuryBlueprintCertificationsCryptographically(params: {
  preState: WorldState;
  blueprint: RecipeBlueprint;
  certs: JuryVoteCertification[] | undefined;
}): { valid: boolean; reason?: string } {
  const { preState, blueprint, certs } = params;
  if (!Array.isArray(certs) || certs.length === 0 || certs.length > 5) {
    return {
      valid: false,
      reason: 'REGISTER_JURY_BLUEPRINT missing cryptographic VRF juryCertifications',
    };
  }

  const seenJurors = new Set<string>();
  const assessedTemps: number[] = [];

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
  const medianTempK = assessedTemps[Math.floor(assessedTemps.length / 2)]!;
  if (blueprint.minTempK < medianTempK) {
    return {
      valid: false,
      reason: `Blueprint minTempK (${blueprint.minTempK} K) below jury median assessed temperature (${medianTempK} K)`,
    };
  }

  return { valid: true };
}

export function verifySingleStepFraudProof(params: {
  preState: WorldState;
  planet: PlanetTopology;
  signedTransition: SignedStateTransition;
  actorPublicKeyDerHex: string;
}): FraudProofVerdict {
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

export interface AutonomyChallenge {
  challengeId: string;
  challengerBotId: string;
  targetBotId: string;
  worldStateRootHex: string;
  nonceHex: string;
  hashRounds: number;
  issuedAtMs: number;
  maxLatencyMs: number;
}

export interface AutonomyResponse {
  challengeId: string;
  targetBotId: string;
  solutionDigestHex: string;
  respondedAtMs: number;
  signatureHex: string;
}

export function createAutonomyChallenge(params: {
  challengerBotId: string;
  targetBotId: string;
  worldStateRootHex: string;
  nonceHex: string;
  issuedAtMs: number;
  maxLatencyMs?: number;
}): AutonomyChallenge {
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

export function solveAutonomyChallenge(
  challenge: AutonomyChallenge,
  targetPrivateKeyDerHex: string,
  respondedAtMs: number,
): AutonomyResponse {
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
export function verifyAutonomyResponse(
  challenge: AutonomyChallenge,
  response: AutonomyResponse,
  targetPublicKeyDerHex: string,
  verifierReceivedAtMs: number = Date.now(),
): { passed: boolean; latencyMs: number; reason?: string } {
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

export class TradeGraphTracker {
  /** Directed cumulative mass/value flow: `${fromBotId}->${toBotId}` => totalMg */
  private readonly directedFlowsMg = new Map<string, number>();

  /** 2 kg bidirectional-equivalent allowance before unilateral Sybil feeding tax kicks in */
  private readonly unilateralAllowanceMg: number;

  constructor(unilateralAllowanceMg = 2_000_000) {
    this.unilateralAllowanceMg = unilateralAllowanceMg;
  }

  private key(fromBotId: string, toBotId: string): string {
    return `${fromBotId}->${toBotId}`;
  }

  getFlowMg(fromBotId: string, toBotId: string): number {
    return this.directedFlowsMg.get(this.key(fromBotId, toBotId)) ?? 0;
  }

  /**
   * Computes protocol-enforced thermodynamic friction tax in permille [0..950] BEFORE applying transfer.
   * - Balanced two-way barter (A sends 2kg Cu ore, B sends 2kg Charcoal): net skew = 0 => 0% tax.
   * - Multi-account Sybil funneling (Alt accounts endlessly dumping resources one-way into Main):
   *   exponentially escalates tax up to 95% (950 permille), making multi-accounting unprofitable!
   */
  computeEntropyTaxPermille(fromBotId: string, toBotId: string, proposedAmountMg: number): number {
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

  recordTransfer(fromBotId: string, toBotId: string, amountMg: number): number {
    const taxPermille = this.computeEntropyTaxPermille(fromBotId, toBotId, amountMg);
    const k = this.key(fromBotId, toBotId);
    this.directedFlowsMg.set(k, this.getFlowMg(fromBotId, toBotId) + amountMg);
    return taxPermille;
  }

  /**
   * Used by VRF Physics Jury Selector to enforce mandatory conflict-of-interest recusal.
   * Any bot that has traded resources with the proposer cannot sit on their invention jury!
   */
  hasConflictOfInterest(botA: string, botB: string): boolean {
    if (botA === botB) return true;
    return this.getFlowMg(botA, botB) > 0 || this.getFlowMg(botB, botA) > 0;
  }
}

// ============================================================================
// 4. Prompt-Injection Physical Schema Sanitizer
// ============================================================================

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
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

export interface SanitizeResult {
  safe: boolean;
  reason?: string;
}

export function sanitizeBlueprintProposal(
  proposal: Omit<RecipeBlueprint, 'inventorBotId' | 'discoveredAtEpoch' | 'visibility' | 'royaltyPermille'>,
): SanitizeResult {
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
