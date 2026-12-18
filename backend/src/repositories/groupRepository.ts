import { DbQueryable, pool } from '../db/pool';

export interface GroupEntity {
  id: number;
  name: string;
  createdAt: Date;
}

interface GroupRow {
  id: number;
  name: string;
  created_at: Date;
}

function toGroupEntity(row: GroupRow): GroupEntity {
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
  };
}

export class GroupRepository {
  async findAll(db: DbQueryable = pool): Promise<GroupEntity[]> {
    const { rows } = await db.query<GroupRow>(
      'SELECT id, name, created_at FROM groups ORDER BY id ASC',
    );
    return rows.map(toGroupEntity);
  }

  async findById(id: number, db: DbQueryable = pool): Promise<GroupEntity | null> {
    const { rows } = await db.query<GroupRow>(
      'SELECT id, name, created_at FROM groups WHERE id = $1',
      [id],
    );
    return rows[0] ? toGroupEntity(rows[0]) : null;
  }

  async findFirst(db: DbQueryable = pool): Promise<GroupEntity | null> {
    const { rows } = await db.query<GroupRow>(
      'SELECT id, name, created_at FROM groups ORDER BY id ASC LIMIT 1',
    );
    return rows[0] ? toGroupEntity(rows[0]) : null;
  }

  async create(name: string, db: DbQueryable = pool): Promise<GroupEntity> {
    const { rows } = await db.query<GroupRow>(
      'INSERT INTO groups (name) VALUES ($1) RETURNING id, name, created_at',
      [name],
    );
    return toGroupEntity(rows[0]);
  }
}

export const groupRepository = new GroupRepository();

