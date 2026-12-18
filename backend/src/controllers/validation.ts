import { z } from 'zod';
import { ValidationError } from '../errors/AppError';

export function parsePositiveInt(raw: unknown, fieldName: string): number {
  const num = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new ValidationError(`Invalid ${fieldName}: must be a positive integer`, [
      { field: fieldName, message: 'Must be a positive integer' },
    ]);
  }
  return num;
}

export function parseOptionalPositiveInt(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === '') {
    return undefined;
  }
  return parsePositiveInt(raw, fieldName);
}

export const createGroupSchema = z.object({
  name: z.string({ required_error: 'Group name is required' }).trim().min(1).max(100),
});

export const createMemberSchema = z.object({
  name: z.string({ required_error: 'Member name is required' }).trim().min(1).max(100),
  groupId: z.number().int().positive().optional(),
});

export const createExpenseSchema = z.object({
  title: z.string({ required_error: 'Title is required' }).trim().min(1).max(100),
  amount: z.union([z.number(), z.string()], { required_error: 'Amount is required' }),
  paidBy: z.number({ required_error: 'paidBy is required' }).int().positive(),
  participantIds: z
    .array(z.number().int().positive(), { required_error: 'participantIds is required' })
    .min(1, 'At least one participant is required'),
  groupId: z.number().int().positive().optional(),
});

