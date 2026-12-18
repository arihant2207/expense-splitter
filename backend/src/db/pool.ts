import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';
import { env } from '../config/env';

export interface DbQueryable {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: readonly unknown[],
  ): Promise<QueryResult<T>>;
}

export const pool = new Pool({
  connectionString: env.databaseUrl,
});

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
  targetPool: Pool = pool,
): Promise<T> {
  const client = await targetPool.connect();
  let rollbackError: unknown;
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rbErr) {
      rollbackError = rbErr;
    }
    throw err;
  } finally {
    client.release(rollbackError instanceof Error ? rollbackError : Boolean(rollbackError));
  }
}

