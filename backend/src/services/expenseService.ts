import { Pool } from 'pg';
import { pool, withTransaction } from '../db/pool';
import { computeEqualSplit, paiseToRupees, rupeesToPaise } from '../domain';
import { NotFoundError, ValidationError } from '../errors/AppError';
import { ExpenseEntity, expenseRepository } from '../repositories/expenseRepository';
import { memberRepository } from '../repositories/memberRepository';
import { groupService } from './groupService';

export interface CreateExpenseInput {
  title: string;
  amount: number | string;
  paidBy: number;
  participantIds: number[];
  groupId?: number;
}

export interface ExpenseDto {
  id: number;
  groupId: number;
  title: string;
  amount: number;
  amountPaise: number;
  paidBy: number;
  paidByName: string;
  createdAt: string;
  shares: Array<{
    memberId: number;
    memberName: string;
    share: number;
    sharePaise: number;
  }>;
}

export function toExpenseDto(entity: ExpenseEntity): ExpenseDto {
  return {
    id: entity.id,
    groupId: entity.groupId,
    title: entity.title,
    amount: paiseToRupees(entity.amountPaise),
    amountPaise: entity.amountPaise,
    paidBy: entity.paidBy,
    paidByName: entity.paidByName,
    createdAt: entity.createdAt.toISOString(),
    shares: entity.shares.map((s) => ({
      memberId: s.memberId,
      memberName: s.memberName,
      share: paiseToRupees(s.sharePaise),
      sharePaise: s.sharePaise,
    })),
  };
}

export class ExpenseService {
  constructor(private readonly dbPool: Pool = pool) {}

  async createExpense(input: CreateExpenseInput): Promise<ExpenseDto> {
    const title = input.title.trim();
    if (title.length < 1 || title.length > 100) {
      throw new ValidationError('Title must be between 1 and 100 characters', [
        { field: 'title', message: 'Must be 1-100 characters' },
      ]);
    }

    let amountPaise: number;
    try {
      amountPaise = rupeesToPaise(input.amount);
    } catch (err) {
      throw new ValidationError(err instanceof Error ? err.message : 'Invalid amount', [
        { field: 'amount', message: err instanceof Error ? err.message : 'Invalid amount' },
      ]);
    }

    if (input.participantIds.length === 0) {
      throw new ValidationError('At least one participant is required', [
        { field: 'participantIds', message: 'Must be non-empty' },
      ]);
    }

    const uniqueParticipantIds = new Set(input.participantIds);
    if (uniqueParticipantIds.size !== input.participantIds.length) {
      throw new ValidationError('participantIds must not contain duplicates', [
        { field: 'participantIds', message: 'Duplicate participant IDs are not allowed' },
      ]);
    }

    const resolvedGroupId = await groupService.resolveGroupId(input.groupId);

    const payer = await memberRepository.findById(input.paidBy, this.dbPool);
    if (!payer) {
      throw new ValidationError(`Payer member ${input.paidBy} does not exist`, [
        { field: 'paidBy', message: 'Member not found' },
      ]);
    }
    if (payer.groupId !== resolvedGroupId) {
      throw new ValidationError(`Payer member ${input.paidBy} does not belong to group ${resolvedGroupId}`, [
        { field: 'paidBy', message: 'Member belongs to a different group' },
      ]);
    }

    const foundParticipants = await memberRepository.findByIdsInGroup(
      resolvedGroupId,
      input.participantIds,
      this.dbPool,
    );
    if (foundParticipants.length !== input.participantIds.length) {
      const foundSet = new Set(foundParticipants.map((m) => m.id));
      const missing = input.participantIds.filter((id) => !foundSet.has(id));
      throw new ValidationError(
        `Participants [${missing.join(', ')}] do not exist in group ${resolvedGroupId}`,
        [{ field: 'participantIds', message: 'All participants must belong to the group' }],
      );
    }

    const shares = computeEqualSplit(amountPaise, input.paidBy, input.participantIds);

    const createdId = await withTransaction(async (client) => {
      const { id: expenseId } = await expenseRepository.createExpense(
        {
          groupId: resolvedGroupId,
          title,
          amountPaise,
          paidBy: input.paidBy,
        },
        client,
      );

      await expenseRepository.insertParticipants(expenseId, shares, client);
      return expenseId;
    }, this.dbPool);

    const created = await expenseRepository.findById(createdId, this.dbPool);
    if (!created) {
      throw new Error(`Created expense ${createdId} could not be reloaded`);
    }

    return toExpenseDto(created);
  }

  async listExpenses(groupId?: number, memberId?: number): Promise<ExpenseDto[]> {
    const resolvedGroupId = await groupService.resolveGroupId(groupId);

    if (memberId !== undefined) {
      const member = await memberRepository.findById(memberId, this.dbPool);
      if (!member || member.groupId !== resolvedGroupId) {
        throw new NotFoundError(`Member ${memberId} not found in group ${resolvedGroupId}`);
      }
    }

    const entities = await expenseRepository.findByGroup(resolvedGroupId, memberId, this.dbPool);
    return entities.map(toExpenseDto);
  }

  async deleteExpense(id: number): Promise<void> {
    const deleted = await expenseRepository.deleteById(id, this.dbPool);
    if (!deleted) {
      throw new NotFoundError(`Expense ${id} not found`);
    }
  }
}

export const expenseService = new ExpenseService();

