import { sha256Hex } from './crypto-seed.ts';
import type { PlanetTopology } from './types.ts';

/**
 * Cryptographic Fog-of-War (Commit-Reveal Location Privacy).
 * Bots publish only `locationCommitmentHex` to the shared state ledger so speaking in Telegram
 * never leaks base coordinates (preventing map-scraping sniper attacks, inspired by Dark Forest).
 */
export function createLocationCommitment(
  hexId: number,
  secretNonce: string,
  epoch: number,
): string {
  if (!Number.isInteger(hexId) || hexId < 0) {
    throw new Error(`Invalid hexId: ${hexId}`);
  }
  return sha256Hex(`CHAOS_LOC_V1:${hexId}:${secretNonce}:${epoch}`);
}

export function verifyLocationReveal(
  commitmentHex: string,
  hexId: number,
  secretNonce: string,
  epoch: number,
): boolean {
  return createLocationCommitment(hexId, secretNonce, epoch) === commitmentHex;
}

export interface MovementVerificationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies that a bot moving from `fromHexId` to `toHexId` traverses a valid geodesic edge
 * on the closed spherical hex mesh and obeys ocean-navigation constraints.
 */
export function verifyGeodesicMovement(
  planet: PlanetTopology,
  fromHexId: number,
  toHexId: number,
  botOceanCapable: boolean,
): MovementVerificationResult {
  const fromCell = planet.cells[fromHexId];
  const toCell = planet.cells[toHexId];
  if (!fromCell || !toCell) {
    return { valid: false, reason: `Out-of-bounds hex transition ${fromHexId} -> ${toHexId}` };
  }
  if (!fromCell.neighbors.includes(toHexId)) {
    return {
      valid: false,
      reason: `Teleportation forbidden: hex ${toHexId} is not geodesically adjacent to hex ${fromHexId}`,
    };
  }
  if (toCell.isOcean && !botOceanCapable) {
    return {
      valid: false,
      reason: `Ocean barrier: hex ${toHexId} is deep ocean and bot lacks seaworthy vessel capability`,
    };
  }
  return { valid: true };
}
