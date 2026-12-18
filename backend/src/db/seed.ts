import { computeEqualSplit, rupeesToPaise } from '../domain';
import { runMigrations } from './migrate';
import { pool, withTransaction } from './pool';

export async function seedDatabase(): Promise<void> {
  await runMigrations(pool);

  await withTransaction(async (client) => {
    const existingGroup = await client.query<{ id: number }>(
      'SELECT id FROM groups WHERE name = $1',
      ['Goa Trip'],
    );

    if (existingGroup.rows.length > 0) {
      process.stdout.write('Seed data already exists ("Goa Trip"). Skipping.\n');
      return;
    }

    const groupResult = await client.query<{ id: number }>(
      'INSERT INTO groups (name) VALUES ($1) RETURNING id',
      ['Goa Trip'],
    );
    const groupId = groupResult.rows[0].id;

    const memberNames = ['Aarav', 'Diya', 'Kabir'];
    const memberIds = new Map<string, number>();

    for (const name of memberNames) {
      const res = await client.query<{ id: number }>(
        'INSERT INTO members (group_id, name) VALUES ($1, $2) RETURNING id',
        [groupId, name],
      );
      memberIds.set(name, res.rows[0].id);
    }

    const aaravId = memberIds.get('Aarav')!;
    const diyaId = memberIds.get('Diya')!;
    const kabirId = memberIds.get('Kabir')!;

    const seedExpenses = [
      {
        title: 'Villa Booking (Assignment Case 1)',
        amountPaise: rupeesToPaise(900),
        paidBy: aaravId,
        participantIds: [aaravId, diyaId, kabirId],
      },
      {
        title: 'Scooter Rental (Assignment Case 2)',
        amountPaise: rupeesToPaise(300),
        paidBy: diyaId,
        participantIds: [aaravId, diyaId],
      },
      {
        title: 'Beach Shack Dinner (Uneven Remainder)',
        amountPaise: rupeesToPaise(100),
        paidBy: kabirId,
        participantIds: [aaravId, diyaId, kabirId],
      },
    ];

    for (const exp of seedExpenses) {
      const expRes = await client.query<{ id: number }>(
        'INSERT INTO expenses (group_id, title, amount_paise, paid_by) VALUES ($1, $2, $3, $4) RETURNING id',
        [groupId, exp.title, exp.amountPaise, exp.paidBy],
      );
      const expenseId = expRes.rows[0].id;
      const shares = computeEqualSplit(exp.amountPaise, exp.paidBy, exp.participantIds);

      for (const share of shares) {
        await client.query(
          'INSERT INTO expense_participants (expense_id, member_id, share_paise) VALUES ($1, $2, $3)',
          [expenseId, share.memberId, share.sharePaise],
        );
      }
    }

    process.stdout.write('Seeded "Goa Trip" with Aarav, Diya, Kabir and 3 expenses.\n');
  });
}

if (require.main === module) {
  seedDatabase()
    .then(() => pool.end())
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await pool.end();
      process.exit(1);
    });
}

