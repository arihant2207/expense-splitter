export interface ParticipantShare {
  memberId: number;
  sharePaise: number;
}

/**
 * Computes an exact equal split in integer paise.
 *
 * Rules:
 * - `participantIds` must be non-empty and contain no duplicates.
 * - `paidBy` is always included in the split; if omitted by caller, it is added automatically.
 * - Participants are sorted ascending by `memberId` so remainder distribution is deterministic.
 * - First `totalPaise % N` participants receive `floor(totalPaise / N) + 1` paise.
 * - Guaranteed invariant: sum of all `sharePaise` === `totalPaise`.
 */
export function computeEqualSplit(
  totalPaise: number,
  paidBy: number,
  participantIds: readonly number[],
): ParticipantShare[] {
  if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0) {
    throw new Error('totalPaise must be a positive safe integer');
  }
  if (!Number.isSafeInteger(paidBy) || paidBy <= 0) {
    throw new Error('paidBy must be a positive integer');
  }
  if (participantIds.length === 0) {
    throw new Error('participantIds must be non-empty');
  }

  const seen = new Set<number>();
  for (const id of participantIds) {
    if (!Number.isSafeInteger(id) || id <= 0) {
      throw new Error('Each participantId must be a positive integer');
    }
    if (seen.has(id)) {
      throw new Error(`Duplicate participantId: ${id}`);
    }
    seen.add(id);
  }

  // Payer is always included in the split
  if (!seen.has(paidBy)) {
    seen.add(paidBy);
  }

  const sortedIds = Array.from(seen).sort((a, b) => a - b);
  const count = sortedIds.length;
  const baseShare = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;

  const shares: ParticipantShare[] = sortedIds.map((memberId, index) => ({
    memberId,
    sharePaise: index < remainder ? baseShare + 1 : baseShare,
  }));

  const computedSum = shares.reduce((acc, s) => acc + s.sharePaise, 0);
  if (computedSum !== totalPaise) {
    throw new Error(`Split invariant violated: sum ${computedSum} !== total ${totalPaise}`);
  }

  return shares;
}

