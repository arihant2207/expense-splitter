import dotenv from 'dotenv';
import path from 'node:path';
import { DataType, newDb } from 'pg-mem';
import { Pool, PoolClient } from 'pg';
import request from 'supertest';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

let activePool: Pool;
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const isRealPostgres = Boolean(testDatabaseUrl);

function assertSafeTestDatabaseUrl(rawUrl: string): void {
  const parsed = new URL(rawUrl);
  const dbName = parsed.pathname.replace(/^\//, '').toLowerCase();
  if (!dbName.includes('test')) {
    throw new Error(
      `Refusing to run destructive test reset against database "${dbName}": TEST_DATABASE_URL database name must contain "test"`,
    );
  }
}

if (testDatabaseUrl) {
  assertSafeTestDatabaseUrl(testDatabaseUrl);
  activePool = new Pool({ connectionString: testDatabaseUrl });
} else {
  const memDb = newDb({ autoCreateForeignKeyIndices: true });
  memDb.public.registerFunction({
    name: 'trim',
    args: [DataType.text],
    returns: DataType.text,
    implementation: (val: string) => val.trim(),
  });
  memDb.public.registerFunction({
    name: 'char_length',
    args: [DataType.text],
    returns: DataType.integer,
    implementation: (val: string) => val.length,
  });
  const pgAdapter = memDb.adapters.createPg();
  activePool = new pgAdapter.Pool() as unknown as Pool;
  const originalConnect = activePool.connect.bind(activePool);
  (activePool as unknown as { connect: () => Promise<PoolClient> }).connect = async () => {
    const client = await originalConnect();
    let backup: ReturnType<typeof memDb.backup> | null = null;
    const origQuery = client.query.bind(client);
    (client as unknown as { query: (...args: unknown[]) => Promise<unknown> }).query = async (
      ...args: unknown[]
    ) => {
      const sql = typeof args[0] === 'string' ? args[0].trim().toUpperCase() : '';
      if (sql === 'BEGIN') {
        backup = memDb.backup();
      } else if (sql === 'ROLLBACK' && backup) {
        backup.restore();
        backup = null;
      } else if (sql === 'COMMIT') {
        backup = null;
      }
      return (origQuery as (...a: unknown[]) => Promise<unknown>)(...args);
    };
    return client;
  };
}

jest.mock('../db/pool', () => ({
  get pool() {
    return activePool;
  },
  withTransaction: async <T>(
    fn: (client: PoolClient) => Promise<T>,
    targetPool: Pool = activePool,
  ): Promise<T> => {
    const client = await targetPool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
}));

import { createApp } from '../app';
import { runMigrations } from '../db/migrate';
import { expenseRepository } from '../repositories/expenseRepository';

const app = createApp();

async function resetAppTables(): Promise<void> {
  if (isRealPostgres) {
    if (!testDatabaseUrl) {
      throw new Error('TEST_DATABASE_URL is required for TRUNCATE reset');
    }
    assertSafeTestDatabaseUrl(testDatabaseUrl);
    await activePool.query(
      'TRUNCATE TABLE expense_participants, expenses, members, groups RESTART IDENTITY CASCADE',
    );
  } else {
    await activePool.query('DELETE FROM expense_participants');
    await activePool.query('DELETE FROM expenses');
    await activePool.query('DELETE FROM members');
    await activePool.query('DELETE FROM groups');
  }
}

beforeAll(async () => {
  await runMigrations(activePool);
  await resetAppTables();
}, 30000);

beforeEach(async () => {
  await resetAppTables();
}, 30000);

afterAll(async () => {
  await activePool.end();
}, 30000);

async function seedGroupWithMembers(): Promise<{
  groupId: number;
  aaravId: number;
  diyaId: number;
  kabirId: number;
}> {
  const groupRes = await activePool.query<{ id: number }>(
    'INSERT INTO groups (name) VALUES ($1) RETURNING id',
    ['Goa Trip'],
  );
  const groupId = groupRes.rows[0].id;

  const membersRes = await activePool.query<{ id: number; name: string }>(
    `INSERT INTO members (group_id, name)
     VALUES ($1, 'Aarav'), ($1, 'Diya'), ($1, 'Kabir')
     RETURNING id, name`,
    [groupId],
  );

  const byName = new Map(membersRes.rows.map((r) => [r.name, r.id]));
  return {
    groupId,
    aaravId: byName.get('Aarav')!,
    diyaId: byName.get('Diya')!,
    kabirId: byName.get('Kabir')!,
  };
}

describe('expense-splitter API Integration Tests', () => {
  it('GET /api/health returns 200 ok and enforces non-wildcard CORS from FRONTEND_ORIGIN', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173')
      .expect(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.timestamp).toBe('string');
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).not.toBe('*');

    const disallowed = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com')
      .expect(200);
    expect(disallowed.headers['access-control-allow-origin']).not.toBe('https://evil.example.com');
    expect(disallowed.headers['access-control-allow-origin']).not.toBe('*');
  });

  it('creates groups and members and rejects duplicates with 409', async () => {
    const g1 = await request(app).post('/api/groups').send({ name: 'Goa Trip' }).expect(201);
    expect(g1.body.group.name).toBe('Goa Trip');

    const dupGroup = await request(app).post('/api/groups').send({ name: 'Goa Trip' }).expect(409);
    expect(dupGroup.body.error.code).toBe('CONFLICT');

    await request(app)
      .post('/api/members')
      .send({ name: 'Aarav', groupId: g1.body.group.id })
      .expect(201);

    const dupMember = await request(app)
      .post('/api/members')
      .send({ name: 'Aarav', groupId: g1.body.group.id })
      .expect(409);
    expect(dupMember.body.error.code).toBe('CONFLICT');
  });

  it('creates expenses, auto-includes payer, computes balances and settlements', async () => {
    const { groupId, aaravId, diyaId, kabirId } = await seedGroupWithMembers();

    // Expense 1: Aarav pays 900, shared by Aarav, Diya, Kabir
    const exp1 = await request(app)
      .post('/api/expenses')
      .send({
        title: 'Villa Booking',
        amount: 900,
        paidBy: aaravId,
        participantIds: [diyaId, kabirId], // Aarav omitted -> auto-included!
        groupId,
      })
      .expect(201);

    expect(exp1.body.expense.amount).toBe(900);
    expect(exp1.body.expense.amountPaise).toBe(90000);
    expect(exp1.body.expense.shares).toHaveLength(3);
    expect(exp1.body.expense.shares.map((s: { share: number }) => s.share)).toEqual([300, 300, 300]);

    // Expense 2: Diya pays 300, shared by Aarav and Diya
    await request(app)
      .post('/api/expenses')
      .send({
        title: 'Scooter Rental',
        amount: 300,
        paidBy: diyaId,
        participantIds: [aaravId, diyaId],
        groupId,
      })
      .expect(201);

    const balancesRes = await request(app).get(`/api/balances?groupId=${groupId}`).expect(200);
    expect(balancesRes.body.totalExpenses).toBe(1200);
    expect(balancesRes.body.balances).toEqual([
      { memberId: aaravId, name: 'Aarav', paid: 900, owed: 450, net: 450 },
      { memberId: diyaId, name: 'Diya', paid: 300, owed: 450, net: -150 },
      { memberId: kabirId, name: 'Kabir', paid: 0, owed: 300, net: -300 },
    ]);

    const netSum = balancesRes.body.balances.reduce(
      (sum: number, b: { net: number }) => sum + b.net,
      0,
    );
    expect(netSum).toBe(0);

    expect(balancesRes.body.settlements).toEqual([
      { from: kabirId, fromName: 'Kabir', to: aaravId, toName: 'Aarav', amount: 300, amountPaise: 30000 },
      { from: diyaId, fromName: 'Diya', to: aaravId, toName: 'Aarav', amount: 150, amountPaise: 15000 },
    ]);
  });

  it('filters expenses by memberId (paid OR participated) in newest-first order', async () => {
    const { groupId, aaravId, diyaId, kabirId } = await seedGroupWithMembers();

    await request(app)
      .post('/api/expenses')
      .send({
        title: 'First Expense',
        amount: 900,
        paidBy: aaravId,
        participantIds: [aaravId, diyaId, kabirId],
        groupId,
      })
      .expect(201);

    await request(app)
      .post('/api/expenses')
      .send({
        title: 'Second Expense',
        amount: 300,
        paidBy: diyaId,
        participantIds: [aaravId, diyaId],
        groupId,
      })
      .expect(201);

    const allRes = await request(app).get(`/api/expenses?groupId=${groupId}`).expect(200);
    expect(allRes.body.expenses.map((e: { title: string }) => e.title)).toEqual([
      'Second Expense',
      'First Expense',
    ]);

    const kabirRes = await request(app)
      .get(`/api/expenses?groupId=${groupId}&memberId=${kabirId}`)
      .expect(200);
    expect(kabirRes.body.expenses).toHaveLength(1);
    expect(kabirRes.body.expenses[0].title).toBe('First Expense');
  });

  it('rejects invalid expense payloads with 400 VALIDATION_ERROR', async () => {
    const { groupId, aaravId, diyaId } = await seedGroupWithMembers();
    const otherGroup = await request(app).post('/api/groups').send({ name: 'Other' }).expect(201);
    const outsider = await request(app)
      .post('/api/members')
      .send({ name: 'Outsider', groupId: otherGroup.body.group.id })
      .expect(201);
    const outsiderId = outsider.body.member.id as number;

    const invalidCases = [
      { title: '   ', amount: 100, paidBy: aaravId, participantIds: [aaravId], groupId },
      { title: 'Zero', amount: 0, paidBy: aaravId, participantIds: [aaravId], groupId },
      { title: 'Negative', amount: -50, paidBy: aaravId, participantIds: [aaravId], groupId },
      { title: 'TooManyDecimals', amount: 10.123, paidBy: aaravId, participantIds: [aaravId], groupId },
      { title: 'BadPayer', amount: 100, paidBy: 99999, participantIds: [aaravId], groupId },
      { title: 'OutsiderPayer', amount: 100, paidBy: outsiderId, participantIds: [aaravId], groupId },
      { title: 'OutsiderPart', amount: 100, paidBy: aaravId, participantIds: [aaravId, outsiderId], groupId },
      { title: 'DuplicatePart', amount: 100, paidBy: aaravId, participantIds: [diyaId, diyaId], groupId },
      { title: 'EmptyPart', amount: 100, paidBy: aaravId, participantIds: [], groupId },
    ];

    for (const payload of invalidCases) {
      const res = await request(app).post('/api/expenses').send(payload).expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('deletes expense with 204, returns 404 when missing, and 400 for invalid id', async () => {
    const { groupId, aaravId, diyaId } = await seedGroupWithMembers();

    const created = await request(app)
      .post('/api/expenses')
      .send({
        title: 'Temp Expense',
        amount: 100,
        paidBy: aaravId,
        participantIds: [aaravId, diyaId],
        groupId,
      })
      .expect(201);

    const expenseId = created.body.expense.id as number;

    await request(app).delete(`/api/expenses/${expenseId}`).expect(204);
    await request(app).delete(`/api/expenses/${expenseId}`).expect(404);
    await request(app).delete('/api/expenses/not-a-number').expect(400);

    const balancesAfterDelete = await request(app)
      .get(`/api/balances?groupId=${groupId}`)
      .expect(200);
    expect(balancesAfterDelete.body.totalExpenses).toBe(0);
  });

  it('rolls back entire expense creation transaction and releases client if participant insert fails', async () => {
    const { groupId, aaravId, diyaId } = await seedGroupWithMembers();

    let releaseSpy: jest.SpyInstance | undefined;
    const origConnect = activePool.connect.bind(activePool);
    const connectSpy = jest.spyOn(activePool, 'connect').mockImplementationOnce(async () => {
      const client = (await origConnect()) as PoolClient;
      releaseSpy = jest.spyOn(client, 'release');
      return client;
    });

    const insertSpy = jest
      .spyOn(expenseRepository, 'insertParticipants')
      .mockRejectedValueOnce(new Error('Simulated DB failure during participant insert'));

    await request(app)
      .post('/api/expenses')
      .send({
        title: 'Should Rollback',
        amount: 500,
        paidBy: aaravId,
        participantIds: [aaravId, diyaId],
        groupId,
      })
      .expect(500);

    insertSpy.mockRestore();
    connectSpy.mockRestore();

    expect(releaseSpy).toBeDefined();
    expect(releaseSpy).toHaveBeenCalledTimes(1);

    const listRes = await request(app).get(`/api/expenses?groupId=${groupId}`).expect(200);
    expect(listRes.body.expenses).toHaveLength(0);
  });

  it('defaults to the first group when groupId is omitted on expenses and balances endpoints', async () => {
    const { aaravId, diyaId, kabirId } = await seedGroupWithMembers();

    await request(app)
      .post('/api/expenses')
      .send({
        title: 'Default Group Expense',
        amount: 300,
        paidBy: aaravId,
        participantIds: [aaravId, diyaId, kabirId],
      })
      .expect(201);

    const expensesRes = await request(app).get('/api/expenses').expect(200);
    expect(expensesRes.body.expenses).toHaveLength(1);
    expect(expensesRes.body.expenses[0].title).toBe('Default Group Expense');

    const balancesRes = await request(app).get('/api/balances').expect(200);
    expect(balancesRes.body.totalExpenses).toBe(300);
    expect(balancesRes.body.balances.reduce((s: number, b: { net: number }) => s + b.net, 0)).toBe(0);
  });
});
