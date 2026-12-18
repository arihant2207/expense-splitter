export interface SplitPreviewItem {
  memberId: number;
  sharePaise: number;
}

/**
 * Parses a rupee string into integer paise for live UI preview.
 * Returns null if the input is empty, invalid, <= 0, or has > 2 decimal places.
 */
export function parseRupeesToPaise(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) return null;
  const whole = Number(match[1]);
  const frac = Number((match[2] ?? '').padEnd(2, '0'));
  const paise = whole * 100 + frac;
  if (!Number.isSafeInteger(paise) || paise <= 0) return null;
  return paise;
}

/**
 * Mirrors backend's deterministic equal-split remainder algorithm so the
 * live preview matches persisted database shares paisa-for-paisa.
 */
export function computeEqualSplitPreview(
  totalPaise: number,
  paidBy: number,
  participantIds: readonly number[],
): SplitPreviewItem[] {
  const unique = new Set(participantIds);
  unique.add(paidBy);

  const sortedIds = Array.from(unique).sort((a, b) => a - b);
  const count = sortedIds.length;
  if (count === 0) return [];

  const base = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;

  return sortedIds.map((memberId, index) => ({
    memberId,
    sharePaise: index < remainder ? base + 1 : base,
  }));
}

export function formatINR(amountInRupees: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountInRupees);
}

export function formatPaiseINR(paise: number): string {
  return formatINR(paise / 100);
}

