import { z } from 'zod';
import { ValidationError } from '../errors/AppError';

const positiveIntSchema = z.coerce.number().int().positive();

export function parsePositiveInt(raw: unknown, fieldName: string): number {
  const result = positiveIntSchema.safeParse(raw);
  if (!result.success) {
    throw new ValidationError(`Invalid ${fieldName}: must be a positive integer`, [
      { field: fieldName, message: 'Must be a positive integer' },
    ]);
  }
  return result.data;
}

export function parseOptionalPositiveInt(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === '') {
    return undefined;
  }
  return parsePositiveInt(raw, fieldName);
}

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, 'Group name is required').max(100),
});

export const createMemberSchema = z.object({
  name: z.string().trim().min(1, 'Member name is required').max(100),
  groupId: z.number().int().positive().optional(),
});

export const createExpenseSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100),
  amount: z.union([z.number().finite().positive(), z.string().trim().min(1).max(20)]),
  paidBy: z.number().int().positive(),
  participantIds: z
    .array(z.number().int().positive())
    .min(1, 'At least one participant is required')
    .max(200),
  groupId: z.number().int().positive().optional(),
});

