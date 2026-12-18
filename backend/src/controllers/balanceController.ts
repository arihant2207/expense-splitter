import { NextFunction, Request, Response } from 'express';
import { balanceService } from '../services/balanceService';
import { parseOptionalPositiveInt } from './validation';

export async function getBalances(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const groupId = parseOptionalPositiveInt(req.query.groupId, 'groupId');
    const summary = await balanceService.getGroupBalances(groupId);
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
}

