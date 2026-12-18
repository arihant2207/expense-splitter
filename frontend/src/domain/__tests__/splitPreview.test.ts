import { describe, expect, it } from 'vitest';
import { computeEqualSplitPreview, parseRupeesToPaise } from '../splitPreview';

describe('frontend splitPreview parity with backend domain', () => {
  it('parses valid rupee strings and rejects invalid edge-case inputs', () => {
    expect(parseRupeesToPaise('900')).toBe(90000);
    expect(parseRupeesToPaise('100.50')).toBe(10050);
    expect(parseRupeesToPaise('0.01')).toBe(1);

    // Edge cases: empty, zero, negative, scientific notation, > 2 decimals
    expect(parseRupeesToPaise('')).toBeNull();
    expect(parseRupeesToPaise('   ')).toBeNull();
    expect(parseRupeesToPaise('0')).toBeNull();
    expect(parseRupeesToPaise('0.00')).toBeNull();
    expect(parseRupeesToPaise('-5')).toBeNull();
    expect(parseRupeesToPaise('1e3')).toBeNull();
    expect(parseRupeesToPaise('0.001')).toBeNull();
    expect(parseRupeesToPaise('12.345')).toBeNull();
  });

  it('matches backend deterministic remainder distribution for 100.00 / 3, 0.01 / 3, and 10.00 / 7', () => {
    expect(computeEqualSplitPreview(10000, 1, [3, 1, 2])).toEqual([
      { memberId: 1, sharePaise: 3334 },
      { memberId: 2, sharePaise: 3333 },
      { memberId: 3, sharePaise: 3333 },
    ]);

    expect(computeEqualSplitPreview(1, 10, [30, 10, 20])).toEqual([
      { memberId: 10, sharePaise: 1 },
      { memberId: 20, sharePaise: 0 },
      { memberId: 30, sharePaise: 0 },
    ]);

    expect(computeEqualSplitPreview(1000, 1, [1, 2, 3, 4, 5, 6, 7]).map((s) => s.sharePaise)).toEqual([
      143, 143, 143, 143, 143, 143, 142,
    ]);
  });

  it('auto-includes payer when omitted from participantIds', () => {
    expect(computeEqualSplitPreview(90000, 1, [2, 3])).toEqual([
      { memberId: 1, sharePaise: 30000 },
      { memberId: 2, sharePaise: 30000 },
      { memberId: 3, sharePaise: 30000 },
    ]);
  });
});

