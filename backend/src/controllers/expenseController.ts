import { NextFunction, Request, Response } from 'express';
import { expenseService } from '../services/expenseService';
import {
  createExpenseSchema,
  parseOptionalPositiveInt,
  parsePositiveInt,
} from './validation';

export async function createExpense(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const parsed = createExpenseSchema.parse(req.body);
    const expense = await expenseService.createExpense(parsed);
    res.status(201).json({ expense });
  } catch (err) {
    next(err);
  }
}

export async function listExpenses(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const groupId = parseOptionalPositiveInt(req.query.groupId, 'groupId');
    const memberId = parseOptionalPositiveInt(req.query.memberId, 'memberId');
    const expenses = await expenseService.listExpenses(groupId, memberId);
    res.status(200).json({ expenses });
  } catch (err) {
    next(err);
  }
}

export async function deleteExpense(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const id = parsePositiveInt(req.params.id, 'id');
    await expenseService.deleteExpense(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

