import { DbQueryable } from '../db/pool';
import { computeMemberBalances } from '../domain';
import { ExpenseRepository } from '../repositories/expenseRepository';

describe('BIGINT string-to-number conversion at repository boundary', () => {
  it('converts stringified BIGINT amount_paise and share_paise from node-postgres into safe numbers', async () => {
    const repo = new ExpenseRepository();

    // Simulate node-postgres returning BIGINT (int8) columns as strings
    const mockDb: DbQueryable = {
      query: jest.fn().mockImplementation(async (sql: string) => {
        if (sql.includes('FROM expenses e')) {
          return {
            rows: [
              {
                id: 1,
                group_id: 1,
                title: 'Villa Booking',
                amount_paise: '90000',
                paid_by: 1,
                paid_by_name: 'Aarav',
                created_at: new Date('2026-01-01T00:00:00Z'),
              },
              {
                id: 2,
                group_id: 1,
                title: 'Scooter Rental',
                amount_paise: '30000',
                paid_by: 2,
                paid_by_name: 'Diya',
                created_at: new Date('2026-01-02T00:00:00Z'),
              },
            ],
          };
        }
        if (sql.includes('FROM expense_participants ep')) {
          return {
            rows: [
              { expense_id: 1, member_id: 1, member_name: 'Aarav', share_paise: '30000' },
              { expense_id: 1, member_id: 2, member_name: 'Diya', share_paise: '30000' },
              { expense_id: 1, member_id: 3, member_name: 'Kabir', share_paise: '30000' },
              { expense_id: 2, member_id: 1, member_name: 'Aarav', share_paise: '15000' },
              { expense_id: 2, member_id: 2, member_name: 'Diya', share_paise: '15000' },
            ],
          };
        }
        return { rows: [] };
      }),
    };

    const expenses = await repo.findByGroup(1, undefined, mockDb);

    expect(typeof expenses[0].amountPaise).toBe('number');
    expect(typeof expenses[0].shares[0].sharePaise).toBe('number');
    expect(expenses[0].amountPaise).toBe(90000);
    expect(expenses[1].amountPaise).toBe(30000);

    const summary = computeMemberBalances(
      [
        { id: 1, name: 'Aarav' },
        { id: 2, name: 'Diya' },
        { id: 3, name: 'Kabir' },
      ],
      expenses.map((e) => ({
        id: e.id,
        amountPaise: e.amountPaise,
        paidBy: e.paidBy,
        shares: e.shares.map((s) => ({ memberId: s.memberId, sharePaise: s.sharePaise })),
      })),
    );

    // Would be "09000030000" if string-concatenated instead of numeric addition
    expect(summary.totalExpensesPaise).toBe(120000);
    expect(summary.balances.map((b) => b.netPaise)).toEqual([45000, -15000, -30000]);
  });
});

