import { DbQueryable, pool } from '../db/pool';

export interface MemberEntity {
  id: number;
  groupId: number;
  name: string;
  createdAt: Date;
}

interface MemberRow {
  id: number;
  group_id: number;
  name: string;
  created_at: Date;
}

function toMemberEntity(row: MemberRow): MemberEntity {
  return {
    id: row.id,
    groupId: row.group_id,
    name: row.name,
    createdAt: row.created_at,
  };
}

export class MemberRepository {
  async findByGroupId(groupId: number, db: DbQueryable = pool): Promise<MemberEntity[]> {
    const { rows } = await db.query<MemberRow>(
      'SELECT id, group_id, name, created_at FROM members WHERE group_id = $1 ORDER BY id ASC',
      [groupId],
    );
    return rows.map(toMemberEntity);
  }

  async findById(id: number, db: DbQueryable = pool): Promise<MemberEntity | null> {
    const { rows } = await db.query<MemberRow>(
      'SELECT id, group_id, name, created_at FROM members WHERE id = $1',
      [id],
    );
    return rows[0] ? toMemberEntity(rows[0]) : null;
  }

  async findByIdsInGroup(
    groupId: number,
    ids: readonly number[],
    db: DbQueryable = pool,
  ): Promise<MemberEntity[]> {
    if (ids.length === 0) return [];
    const placeholders = ids.map((_, idx) => `$${idx + 2}`).join(', ');
    const { rows } = await db.query<MemberRow>(
      `SELECT id, group_id, name, created_at FROM members WHERE group_id = $1 AND id IN (${placeholders}) ORDER BY id ASC`,
      [groupId, ...ids],
    );
    return rows.map(toMemberEntity);
  }

  async create(groupId: number, name: string, db: DbQueryable = pool): Promise<MemberEntity> {
    const { rows } = await db.query<MemberRow>(
      'INSERT INTO members (group_id, name) VALUES ($1, $2) RETURNING id, group_id, name, created_at',
      [groupId, name],
    );
    return toMemberEntity(rows[0]);
  }
}

export const memberRepository = new MemberRepository();

