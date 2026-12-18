import fs from 'node:fs/promises';
import path from 'node:path';
import { Pool } from 'pg';
import { pool, withTransaction } from './pool';

export async function runMigrations(targetPool: Pool = pool): Promise<string[]> {
  await targetPool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename VARCHAR(255) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const migrationsDir = path.resolve(__dirname, '../../migrations');
  const entries = await fs.readdir(migrationsDir);
  const sqlFiles = entries.filter((f) => f.endsWith('.sql')).sort();

  const { rows: appliedRows } = await targetPool.query<{ filename: string }>(
    'SELECT filename FROM schema_migrations',
  );
  const applied = new Set(appliedRows.map((r) => r.filename));

  const newlyApplied: string[] = [];

  for (const filename of sqlFiles) {
    if (applied.has(filename)) {
      continue;
    }

    const sql = await fs.readFile(path.join(migrationsDir, filename), 'utf-8');
    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (filename) VALUES ($1)', [filename]);
    }, targetPool);

    newlyApplied.push(filename);
  }

  return newlyApplied;
}

if (require.main === module) {
  runMigrations()
    .then((applied) => {
      if (applied.length === 0) {
        process.stdout.write('No pending migrations.\n');
      } else {
        process.stdout.write(`Applied migrations: ${applied.join(', ')}\n`);
      }
      return pool.end();
    })
    .catch(async (err) => {
      console.error('Migration failed:', err);
      await pool.end();
      process.exit(1);
    });
}

