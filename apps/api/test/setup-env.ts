// apps/api/test/setup-env.ts
// Loads .env before any test suite runs, so @carpool/db picks up DATABASE_URL.
import * as dotenv from 'dotenv';
import * as path from 'path';

export default async function globalSetup() {
  dotenv.config({ path: path.resolve(__dirname, '../.env') });
}
