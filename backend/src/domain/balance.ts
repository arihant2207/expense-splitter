import { ParticipantShare } from './split';

export interface MemberRecord {
  id: number;
  name: string;
}

export interface ExpenseLedgerEntry {
  id: number;
  amountPaise: number;
  paidBy: number;
  shares: readonly ParticipantShare[];
}

export interface MemberBalance {
  memberId: number;
  name: string;
  paidPaise: number;
  owedPaise: number;
  netPaise: number;
}

export interface SettlementTransfer {
  fromMemberId: number;
  fromName: string;
  toMemberId: number;
  toName: string;
  amountPaise: number;
}

export interface GroupBalanceSummary {
  balances: MemberBalance[];
  totalExpensesPaise: number;
}

/**
 * Asserts the fundamental accounting invariant: the sum of all member net balances is exactly 0.
 */
export function assertZeroSumBalances(balances: readonly MemberBalance[]): void {
  const netSum = balances.reduce((acc, b) => acc + b.netPaise, 0);
  if (netSum !== 0) {
    throw new Error(`Balance invariant violated: sum of net balances is ${netSum}, expected 0`);
  }
}

/**
 * Computes per-member paid, owed, and net balances in integer paise from ledger entries.
 * Net balance = paidPaise - owedPaise (positive = gets back, negative = owes).
 */
export function computeMemberBalances(
  members: readonly MemberRecord[],
  expenses: readonly ExpenseLedgerEntry[],
): GroupBalanceSummary {
  const map = new Map<number, { name: string; paidPaise: number; owedPaise: number }>();

  for (const m of members) {
    map.set(m.id, { name: m.name, paidPaise: 0, owedPaise: 0 });
  }

  let totalExpensesPaise = 0;

  for (const expense of expenses) {
    if (!Number.isSafeInteger(expense.amountPaise) || expense.amountPaise <= 0) {
      throw new Error(`Invalid expense amountPaise on expense ${expense.id}`);
    }

    const payer = map.get(expense.paidBy);
    if (!payer) {
      throw new Error(`Expense ${expense.id} references unknown payer ${expense.paidBy}`);
    }
    payer.paidPaise += expense.amountPaise;
    totalExpensesPaise += expense.amountPaise;

    let shareSum = 0;
    for (const share of expense.shares) {
      const participant = map.get(share.memberId);
      if (!participant) {
        throw new Error(`Expense ${expense.id} references unknown participant ${share.memberId}`);
      }
      participant.owedPaise += share.sharePaise;
      shareSum += share.sharePaise;
    }

    if (shareSum !== expense.amountPaise) {
      throw new Error(
        `Expense ${expense.id} shares (${shareSum}) do not sum to amount (${expense.amountPaise})`,
      );
    }
  }

  const balances: MemberBalance[] = members.map((m) => {
    const entry = map.get(m.id)!;
    return {
      memberId: m.id,
      name: entry.name,
      paidPaise: entry.paidPaise,
      owedPaise: entry.owedPaise,
      netPaise: entry.paidPaise - entry.owedPaise,
    };
  });

  assertZeroSumBalances(balances);

  return { balances, totalExpensesPaise };
}

/**
 * Computes minimum-transaction settlement transfers using greedy largest-debtor to largest-creditor matching.
 * All arithmetic is exact integer paise.
 */
export function computeSettlements(balances: readonly MemberBalance[]): SettlementTransfer[] {
  assertZeroSumBalances(balances);

  interface Bucket {
    memberId: number;
    name: string;
    remaining: number;
  }

  const creditors: Bucket[] = [];
  const debtors: Bucket[] = [];

  for (const b of balances) {
    if (b.netPaise > 0) {
      creditors.push({ memberId: b.memberId, name: b.name, remaining: b.netPaise });
    } else if (b.netPaise < 0) {
      debtors.push({ memberId: b.memberId, name: b.name, remaining: -b.netPaise });
    }
  }

  // Sort descending by remaining amount, tie-break by memberId ascending for deterministic order
  const byAmountDesc = (a: Bucket, b: Bucket): number =>
    b.remaining !== a.remaining ? b.remaining - a.remaining : a.memberId - b.memberId;

  creditors.sort(byAmountDesc);
  debtors.sort(byAmountDesc);

  const transfers: SettlementTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.remaining, creditor.remaining);

    if (transferAmount > 0) {
      transfers.push({
        fromMemberId: debtor.memberId,
        fromName: debtor.name,
        toMemberId: creditor.memberId,
        toName: creditor.name,
        amountPaise: transferAmount,
      });
    }

    debtor.remaining -= transferAmount;
    creditor.remaining -= transferAmount;

    if (debtor.remaining === 0) i++;
    if (creditor.remaining === 0) j++;
  }

  return transfers;
}

