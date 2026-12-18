export const MAX_AMOUNT_PAISE = 100_000_000_00; // ₹10,00,00,000 (10 crore)

/**
 * Converts a rupee amount (number or decimal string) into integer paise.
 * Rejects non-positive values, > 2 decimal places, non-finite numbers, and amounts above MAX_AMOUNT_PAISE.
 */
export function rupeesToPaise(amount: number | string): number {
  let raw: string;

  if (typeof amount === 'number') {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Amount must be a positive finite number');
    }
    raw = amount.toString();
  } else if (typeof amount === 'string') {
    raw = amount.trim();
  } else {
    throw new Error('Amount must be a number or numeric string');
  }

  // Reject scientific notation, negative signs, or more than 2 decimal places
  const match = /^(\d+)(?:\.(\d+))?$/.exec(raw);
  if (!match) {
    throw new Error('Amount must be a positive decimal number with at most 2 decimal places');
  }

  const wholePart = match[1];
  const fracPart = match[2] ?? '';

  if (fracPart.length > 2) {
    throw new Error('Amount cannot have more than 2 decimal places');
  }

  const paise = Number(wholePart) * 100 + Number(fracPart.padEnd(2, '0'));

  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw new Error('Amount must be greater than zero');
  }

  if (paise > MAX_AMOUNT_PAISE) {
    throw new Error(`Amount exceeds maximum allowed limit of ${MAX_AMOUNT_PAISE / 100}`);
  }

  return paise;
}

/**
 * Converts integer paise to a rupee number rounded to 2 decimal places for API responses.
 */
export function paiseToRupees(paise: number): number {
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Paise amount must be a safe integer');
  }
  return Number((paise / 100).toFixed(2));
}

/**
 * Formats integer paise as a fixed 2-decimal rupee string (e.g. 3334 -> "33.34").
 */
export function formatPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Paise amount must be a safe integer');
  }
  const sign = paise < 0 ? '-' : '';
  const abs = Math.abs(paise);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  return `${sign}${whole}.${frac}`;
}

