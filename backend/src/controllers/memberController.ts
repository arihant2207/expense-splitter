import { NextFunction, Request, Response } from 'express';
import { memberService } from '../services/memberService';
import { createMemberSchema, parseOptionalPositiveInt } from './validation';

export async function listMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const groupId = parseOptionalPositiveInt(req.query.groupId, 'groupId');
    const members = await memberService.listMembers(groupId);
    res.status(200).json({ members });
  } catch (err) {
    next(err);
  }
}

export async function createMember(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = createMemberSchema.parse(req.body);
    const member = await memberService.createMember(parsed.name, parsed.groupId);
    res.status(201).json({ member });
  } catch (err) {
    next(err);
  }
}

