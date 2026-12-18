import { ConflictError, NotFoundError, ValidationError } from '../errors/AppError';
import { GroupEntity, groupRepository } from '../repositories/groupRepository';

export class GroupService {
  async listGroups(): Promise<GroupEntity[]> {
    return groupRepository.findAll();
  }

  async resolveGroupId(groupId?: number): Promise<number> {
    if (groupId !== undefined) {
      const group = await groupRepository.findById(groupId);
      if (!group) {
        throw new NotFoundError(`Group ${groupId} not found`);
      }
      return group.id;
    }

    const first = await groupRepository.findFirst();
    if (!first) {
      throw new NotFoundError('No groups exist yet');
    }
    return first.id;
  }

  async createGroup(rawName: string): Promise<GroupEntity> {
    const name = rawName.trim();
    if (name.length < 1 || name.length > 100) {
      throw new ValidationError('Group name must be between 1 and 100 characters', [
        { field: 'name', message: 'Must be 1-100 characters' },
      ]);
    }

    try {
      return await groupRepository.create(name);
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: string }).code === '23505'
      ) {
        throw new ConflictError(`Group "${name}" already exists`);
      }
      throw err;
    }
  }
}

export const groupService = new GroupService();

