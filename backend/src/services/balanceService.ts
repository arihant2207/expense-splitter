import {
  computeMemberBalances,
  computeSettlements,
  ExpenseLedgerEntry,
  paiseToRupees,
} from '../domain';
import { expenseRepository } from '../repositories/expenseRepository';
import { memberRepository } from '../repositories/memberRepository';
import { groupService } from './groupService';

export interface MemberBalanceDto {
  memberId: number;
  name: string;
  paid: number;
  owed: number;
  net: number;
}

export interface SettlementDto {
  from: number;
  fromName: string;
  to: number;
  toName: string;
  amount: number;
  amountPaise: number;
}

export interface GroupBalancesResponseDto {
  groupId: number;
  totalExpenses: number;
  balances: MemberBalanceDto[];
  settlements: SettlementDto[];
}

export class BalanceService {
  async getGroupBalances(groupId?: number): Promise<GroupBalancesResponseDto> {
    const resolvedGroupId = await groupService.resolveGroupId(groupId);
    const [members, expenses] = await Promise.all([
      memberRepository.findByGroupId(resolvedGroupId),
      expenseRepository.findByGroup(resolvedGroupId),
    ]);

    const ledger: ExpenseLedgerEntry[] = expenses.map((e) => ({
      id: e.id,
      amountPaise: e.amountPaise,
      paidBy: e.paidBy,
      shares: e.shares.map((s) => ({
        memberId: s.memberId,
        sharePaise: s.sharePaise,
      })),
    }));

    const summary = computeMemberBalances(
      members.map((m) => ({ id: m.id, name: m.name })),
      ledger,
    );

    const settlements = computeSettlements(summary.balances);

    return {
      groupId: resolvedGroupId,
      totalExpenses: paiseToRupees(summary.totalExpensesPaise),
      balances: summary.balances.map((b) => ({
        memberId: b.memberId,
        name: b.name,
        paid: paiseToRupees(b.paidPaise),
        owed: paiseToRupees(b.owedPaise),
        net: paiseToRupees(b.netPaise),
      })),
      settlements: settlements.map((t) => ({
        from: t.fromMemberId,
        fromName: t.fromName,
        to: t.toMemberId,
        toName: t.toName,
        amount: paiseToRupees(t.amountPaise),
        amountPaise: t.amountPaise,
      })),
    };
  }
}

export const balanceService = new BalanceService();

