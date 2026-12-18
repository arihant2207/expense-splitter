import {
  assertZeroSumBalances,
  computeEqualSplit,
  computeMemberBalances,
  computeSettlements,
  ExpenseLedgerEntry,
  formatPaise,
  MAX_AMOUNT_PAISE,
  MemberBalance,
  MemberRecord,
  paiseToRupees,
  rupeesToPaise,
} from '../index';

describe('money conversion', () => {
  it('converts valid rupee numbers and strings to integer paise', () => {
    expect(rupeesToPaise(100)).toBe(10000);
    expect(rupeesToPaise(900.5)).toBe(90050);
    expect(rupeesToPaise(0.01)).toBe(1);
    expect(rupeesToPaise('19.99')).toBe(1999);
    expect(rupeesToPaise(' 42.1 ')).toBe(4210);
  });

  it('rejects zero, negative, non-finite, and >2 decimal amounts', () => {
    expect(() => rupeesToPaise(0)).toThrow();
    expect(() => rupeesToPaise(-10)).toThrow();
    expect(() => rupeesToPaise(Number.NaN)).toThrow();
    expect(() => rupeesToPaise(Number.POSITIVE_INFINITY)).toThrow();
    expect(() => rupeesToPaise(12.345)).toThrow();
    expect(() => rupeesToPaise('12.345')).toThrow();
    expect(() => rupeesToPaise('abc')).toThrow();
    expect(() => rupeesToPaise((MAX_AMOUNT_PAISE / 100) + 1)).toThrow();
  });

  it('converts paise back to rupees and formatted strings', () => {
    expect(paiseToRupees(3334)).toBe(33.34);
    expect(paiseToRupees(-15000)).toBe(-150);
    expect(formatPaise(3334)).toBe('33.34');
    expect(formatPaise(-15000)).toBe('-150.00');
    expect(formatPaise(5)).toBe('0.05');
    expect(() => paiseToRupees(12.5)).toThrow();
    expect(() => formatPaise(12.5)).toThrow();
    expect(() => rupeesToPaise('0.00')).toThrow();
    expect(() => rupeesToPaise({} as unknown as number)).toThrow();
  });
});

describe('computeEqualSplit', () => {
  it('distributes remainder deterministically by ascending memberId (100.00 / 3)', () => {
    const shares = computeEqualSplit(10000, 1, [3, 1, 2]);
    expect(shares).toEqual([
      { memberId: 1, sharePaise: 3334 },
      { memberId: 2, sharePaise: 3333 },
      { memberId: 3, sharePaise: 3333 },
    ]);
    expect(shares.reduce((s, x) => s + x.sharePaise, 0)).toBe(10000);
  });

  it('handles 0.01 / 3 (1 paisa among 3 members)', () => {
    const shares = computeEqualSplit(1, 10, [30, 10, 20]);
    expect(shares).toEqual([
      { memberId: 10, sharePaise: 1 },
      { memberId: 20, sharePaise: 0 },
      { memberId: 30, sharePaise: 0 },
    ]);
    expect(shares.reduce((s, x) => s + x.sharePaise, 0)).toBe(1);
  });

  it('handles 10.00 / 7 (1000 paise among 7 members)', () => {
    const shares = computeEqualSplit(1000, 1, [1, 2, 3, 4, 5, 6, 7]);
    // 1000 = 7 * 142 + 6 -> first 6 get 143, 7th gets 142
    expect(shares.map((s) => s.sharePaise)).toEqual([143, 143, 143, 143, 143, 143, 142]);
    expect(shares.reduce((s, x) => s + x.sharePaise, 0)).toBe(1000);
  });

  it('auto-includes payer when omitted from participantIds', () => {
    const shares = computeEqualSplit(90000, 1, [2, 3]);
    expect(shares).toEqual([
      { memberId: 1, sharePaise: 30000 },
      { memberId: 2, sharePaise: 30000 },
      { memberId: 3, sharePaise: 30000 },
    ]);
  });

  it('supports single-participant expense (payer only)', () => {
    const shares = computeEqualSplit(50000, 2, [2]);
    expect(shares).toEqual([{ memberId: 2, sharePaise: 50000 }]);
  });

  it('rejects empty, invalid, or duplicate participantIds and invalid paidBy', () => {
    expect(() => computeEqualSplit(1000, 1, [])).toThrow();
    expect(() => computeEqualSplit(1000, 1, [1, 2, 2])).toThrow();
    expect(() => computeEqualSplit(1000, 1, [0, 2])).toThrow();
    expect(() => computeEqualSplit(1000, 0, [1, 2])).toThrow();
    expect(() => computeEqualSplit(0, 1, [1, 2])).toThrow();
  });
});

describe('computeMemberBalances & assignment scenario', () => {
  const members: MemberRecord[] = [
    { id: 1, name: 'Aarav' },
    { id: 2, name: 'Diya' },
    { id: 3, name: 'Kabir' },
  ];

  it('computes exact nets for the assignment scenario (A pays 900 split A,B,C; B pays 300 split A,B)', () => {
    const exp1Amount = rupeesToPaise(900);
    const exp2Amount = rupeesToPaise(300);

    const expenses: ExpenseLedgerEntry[] = [
      {
        id: 1,
        amountPaise: exp1Amount,
        paidBy: 1,
        shares: computeEqualSplit(exp1Amount, 1, [1, 2, 3]), // 300 each
      },
      {
        id: 2,
        amountPaise: exp2Amount,
        paidBy: 2,
        shares: computeEqualSplit(exp2Amount, 2, [1, 2]), // 150 each
      },
    ];

    const summary = computeMemberBalances(members, expenses);
    expect(summary.totalExpensesPaise).toBe(120000);
    expect(summary.balances).toEqual([
      { memberId: 1, name: 'Aarav', paidPaise: 90000, owedPaise: 45000, netPaise: 45000 },
      { memberId: 2, name: 'Diya', paidPaise: 30000, owedPaise: 45000, netPaise: -15000 },
      { memberId: 3, name: 'Kabir', paidPaise: 0, owedPaise: 30000, netPaise: -30000 },
    ]);
  });

  it('documents the alternate interpretation yielding +500 / -100 / -400 when BOTH expenses are split among all 3', () => {
    // Note: The assignment prompt mentions "+500 / -100 / -400", which is mathematically
    // inconsistent with "B pays 300 shared by A and B". That outcome only occurs when BOTH
    // expenses (900 and 300) are split equally among all 3 members (400 share each).
    // Our primary implementation follows the stated per-expense participant rule (+450 / -150 / -300).
    const exp1Amount = rupeesToPaise(900);
    const exp2Amount = rupeesToPaise(300);

    const expenses: ExpenseLedgerEntry[] = [
      {
        id: 1,
        amountPaise: exp1Amount,
        paidBy: 1,
        shares: computeEqualSplit(exp1Amount, 1, [1, 2, 3]),
      },
      {
        id: 2,
        amountPaise: exp2Amount,
        paidBy: 2,
        shares: computeEqualSplit(exp2Amount, 2, [1, 2, 3]),
      },
    ];

    const summary = computeMemberBalances(members, expenses);
    expect(summary.balances.map((b) => b.netPaise)).toEqual([50000, -10000, -40000]);
  });

  it('maintains zero-sum net balance invariant across randomized expense batches', () => {
    // Deterministic LCG so test is 100% reproducible
    let seed = 1337;
    const nextInt = (max: number): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed % max;
    };

    const groupMembers: MemberRecord[] = [
      { id: 1, name: 'M1' },
      { id: 2, name: 'M2' },
      { id: 3, name: 'M3' },
      { id: 4, name: 'M4' },
      { id: 5, name: 'M5' },
    ];

    for (let trial = 0; trial < 50; trial++) {
      const expenseCount = 1 + nextInt(15);
      const expenses: ExpenseLedgerEntry[] = [];

      for (let i = 0; i < expenseCount; i++) {
        const amountPaise = 1 + nextInt(500000);
        const paidBy = groupMembers[nextInt(groupMembers.length)].id;
        const participants = groupMembers
          .filter(() => nextInt(2) === 0)
          .map((m) => m.id);
        const finalParticipants = participants.length > 0 ? participants : [paidBy];

        expenses.push({
          id: i + 1,
          amountPaise,
          paidBy,
          shares: computeEqualSplit(amountPaise, paidBy, finalParticipants),
        });
      }

      const { balances } = computeMemberBalances(groupMembers, expenses);
      const netSum = balances.reduce((acc, b) => acc + b.netPaise, 0);
      expect(netSum).toBe(0);

      // Applying settlements must zero out every balance
      const transfers = computeSettlements(balances);
      const after = new Map(balances.map((b) => [b.memberId, b.netPaise]));
      for (const t of transfers) {
        after.set(t.fromMemberId, (after.get(t.fromMemberId) ?? 0) + t.amountPaise);
        after.set(t.toMemberId, (after.get(t.toMemberId) ?? 0) - t.amountPaise);
      }
      for (const val of after.values()) {
        expect(val).toBe(0);
      }
    }
  });

  it('rejects non-zero-sum balances in assertZeroSumBalances', () => {
    const broken: MemberBalance[] = [
      { memberId: 1, name: 'A', paidPaise: 100, owedPaise: 0, netPaise: 100 },
      { memberId: 2, name: 'B', paidPaise: 0, owedPaise: 50, netPaise: -50 },
    ];
    expect(() => assertZeroSumBalances(broken)).toThrow();
  });

  it('rejects corrupted ledger entries in computeMemberBalances', () => {
    expect(() =>
      computeMemberBalances(members, [{ id: 1, amountPaise: 0, paidBy: 1, shares: [] }]),
    ).toThrow();
    expect(() =>
      computeMemberBalances(members, [
        { id: 1, amountPaise: 100, paidBy: 999, shares: [{ memberId: 1, sharePaise: 100 }] },
      ]),
    ).toThrow();
    expect(() =>
      computeMemberBalances(members, [
        { id: 1, amountPaise: 100, paidBy: 1, shares: [{ memberId: 999, sharePaise: 100 }] },
      ]),
    ).toThrow();
    expect(() =>
      computeMemberBalances(members, [
        { id: 1, amountPaise: 100, paidBy: 1, shares: [{ memberId: 1, sharePaise: 50 }] },
      ]),
    ).toThrow();
  });
});

describe('computeSettlements', () => {
  it('produces minimum greedy transfers and brings all balances to zero', () => {
    const balances: MemberBalance[] = [
      { memberId: 1, name: 'Aarav', paidPaise: 90000, owedPaise: 45000, netPaise: 45000 },
      { memberId: 2, name: 'Diya', paidPaise: 30000, owedPaise: 45000, netPaise: -15000 },
      { memberId: 3, name: 'Kabir', paidPaise: 0, owedPaise: 30000, netPaise: -30000 },
    ];

    const transfers = computeSettlements(balances);
    expect(transfers).toEqual([
      { fromMemberId: 3, fromName: 'Kabir', toMemberId: 1, toName: 'Aarav', amountPaise: 30000 },
      { fromMemberId: 2, fromName: 'Diya', toMemberId: 1, toName: 'Aarav', amountPaise: 15000 },
    ]);
  });

  it('returns empty transfers when everyone is settled', () => {
    const settled: MemberBalance[] = [
      { memberId: 1, name: 'A', paidPaise: 1000, owedPaise: 1000, netPaise: 0 },
      { memberId: 2, name: 'B', paidPaise: 0, owedPaise: 0, netPaise: 0 },
    ];
    expect(computeSettlements(settled)).toEqual([]);
  });
});

