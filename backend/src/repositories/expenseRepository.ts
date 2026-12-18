import { DbQueryable, pool } from '../db/pool';

export interface ExpenseShareEntity {
  memberId: number;
  memberName: string;
  sharePaise: number;
}

export interface ExpenseEntity {
  id: number;
  groupId: number;
  title: string;
  amountPaise: number;
  paidBy: number;
  paidByName: string;
  createdAt: Date;
  shares: ExpenseShareEntity[];
}

interface ExpenseRow {
  id: number;
  group_id: number;
  title: string;
  amount_paise: string | number;
  paid_by: number;
  paid_by_name: string;
  created_at: Date;
}

interface ShareRow {
  expense_id: number;
  member_id: number;
  member_name: string;
  share_paise: string | number;
}

function toSafePaise(value: string | number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isSafeInteger(num)) {
    throw new Error(`Unsafe integer paise value from DB: ${String(value)}`);
  }
  return num;
}

export class ExpenseRepository {
  async createExpense(
    params: {
      groupId: number;
      title: string;
      amountPaise: number;
      paidBy: number;
    },
    db: DbQueryable,
  ): Promise<{ id: number; createdAt: Date }> {
    const { rows } = await db.query<{ id: number; created_at: Date }>(
      `INSERT INTO expenses (group_id, title, amount_paise, paid_by)
       VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`,
      [params.groupId, params.title, params.amountPaise, params.paidBy],
    );
    return { id: rows[0].id, createdAt: rows[0].created_at };
  }

  async insertParticipants(
    expenseId: number,
    shares: ReadonlyArray<{ memberId: number; sharePaise: number }>,
    db: DbQueryable,
  ): Promise<void> {
    if (shares.length === 0) return;

    const values: unknown[] = [];
    const placeholders = shares.map((share, idx) => {
      const base = idx * 3;
      values.push(expenseId, share.memberId, share.sharePaise);
      return `($${base + 1}, $${base + 2}, $${base + 3})`;
    });

    await db.query(
      `INSERT INTO expense_participants (expense_id, member_id, share_paise)
       VALUES ${placeholders.join(', ')}`,
      values,
    );
  }

  async findById(id: number, db: DbQueryable = pool): Promise<ExpenseEntity | null> {
    const { rows } = await db.query<ExpenseRow>(
      `SELECT e.id, e.group_id, e.title, e.amount_paise, e.paid_by, m.name AS paid_by_name, e.created_at
       FROM expenses e
       JOIN members m ON m.id = e.paid_by
       WHERE e.id = $1`,
      [id],
    );

    if (rows.length === 0) return null;
    const sharesMap = await this.findSharesByExpenseIds([rows[0].id], db);
    return this.assembleExpense(rows[0], sharesMap.get(rows[0].id) ?? []);
  }

  async findByGroup(
    groupId: number,
    memberId?: number,
    db: DbQueryable = pool,
  ): Promise<ExpenseEntity[]> {
    const params: unknown[] = [groupId];
    let memberFilterClause = '';

    if (memberId !== undefined) {
      params.push(memberId);
      memberFilterClause = `
        AND (
          e.paid_by = $2
          OR e.id IN (
            SELECT ep.expense_id FROM expense_participants ep
            WHERE ep.member_id = $2
          )
        )`;
    }

    const { rows } = await db.query<ExpenseRow>(
      `SELECT e.id, e.group_id, e.title, e.amount_paise, e.paid_by, m.name AS paid_by_name, e.created_at
       FROM expenses e
       JOIN members m ON m.id = e.paid_by
       WHERE e.group_id = $1
       ${memberFilterClause}
       ORDER BY e.created_at DESC, e.id DESC`,
      params,
    );

    if (rows.length === 0) return [];

    const expenseIds = rows.map((r) => r.id);
    const sharesMap = await this.findSharesByExpenseIds(expenseIds, db);

    return rows.map((row) => this.assembleExpense(row, sharesMap.get(row.id) ?? []));
  }

  async deleteById(id: number, db: DbQueryable = pool): Promise<boolean> {
    const result = await db.query('DELETE FROM expenses WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  private async findSharesByExpenseIds(
    expenseIds: readonly number[],
    db: DbQueryable,
  ): Promise<Map<number, ExpenseShareEntity[]>> {
    if (expenseIds.length === 0) return new Map();
    const placeholders = expenseIds.map((_, idx) => `$${idx + 1}`).join(', ');
    const { rows } = await db.query<ShareRow>(
      `SELECT ep.expense_id, ep.member_id, m.name AS member_name, ep.share_paise
       FROM expense_participants ep
       JOIN members m ON m.id = ep.member_id
       WHERE ep.expense_id IN (${placeholders})
       ORDER BY ep.member_id ASC`,
      [...expenseIds],
    );

    const map = new Map<number, ExpenseShareEntity[]>();
    for (const row of rows) {
      const list = map.get(row.expense_id) ?? [];
      list.push({
        memberId: row.member_id,
        memberName: row.member_name,
        sharePaise: toSafePaise(row.share_paise),
      });
      map.set(row.expense_id, list);
    }
    return map;
  }

  private assembleExpense(row: ExpenseRow, shares: ExpenseShareEntity[]): ExpenseEntity {
    return {
      id: row.id,
      groupId: row.group_id,
      title: row.title,
      amountPaise: toSafePaise(row.amount_paise),
      paidBy: row.paid_by,
      paidByName: row.paid_by_name,
      createdAt: row.created_at,
      shares,
    };
  }
}

export const expenseRepository = new ExpenseRepository();

