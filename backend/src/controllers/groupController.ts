import { NextFunction, Request, Response } from 'express';
import { groupService } from '../services/groupService';
import { createGroupSchema } from './validation';

export async function listGroups(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const groups = await groupService.listGroups();
    res.status(200).json({ groups });
  } catch (err) {
    next(err);
  }
}

export async function createGroup(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = createGroupSchema.parse(req.body);
    const group = await groupService.createGroup(parsed.name);
    res.status(201).json({ group });
  } catch (err) {
    next(err);
  }
}

