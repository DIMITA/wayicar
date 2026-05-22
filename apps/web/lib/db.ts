import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

declare global {
  // eslint-disable-next-line no-var
  var __carpoolPgPool: Pool | undefined;
}

const pool =
  global.__carpoolPgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
  });

if (process.env.NODE_ENV !== 'production') global.__carpoolPgPool = pool;

export const db = drizzle(pool);
export { pool };
