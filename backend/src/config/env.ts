import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

export const env = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgresql://expense_splitter:expense_splitter_secret@localhost:5432/expense_splitter',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
};

