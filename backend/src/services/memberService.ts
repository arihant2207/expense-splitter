import { ConflictError, ValidationError } from '../errors/AppError';
import { MemberEntity, memberRepository } from '../repositories/memberRepository';
import { groupService } from './groupService';

export class MemberService {
  async listMembers(groupId?: number): Promise<MemberEntity[]> {
    const resolvedGroupId = await groupService.resolveGroupId(groupId);
    return memberRepository.findByGroupId(resolvedGroupId);
  }

  async createMember(rawName: string, groupId?: number): Promise<MemberEntity> {
    const name = rawName.trim();
    if (name.length < 1 || name.length > 100) {
      throw new ValidationError('Member name must be between 1 and 100 characters', [
        { field: 'name', message: 'Must be 1-100 characters' },
      ]);
    }

    const resolvedGroupId = await groupService.resolveGroupId(groupId);

    try {
      return await memberRepository.create(resolvedGroupId, name);
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: string }).code === '23505'
      ) {
        throw new ConflictError(`Member "${name}" already exists in this group`);
      }
      throw err;
    }
  }
}

export const memberService = new MemberService();

