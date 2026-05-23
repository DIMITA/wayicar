// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Client } from 'pg';
import { readFileSync } from 'node:fs';
import path from 'node:path';

let container: StartedPostgreSqlContainer;
let client: Client;

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:16-alpine')
    .withUsername('carpool')
    .withPassword('carpool')
    .withDatabase('carpool')
    .start();

  client = new Client({ connectionString: container.getConnectionUri() });
  await client.connect();

  const bootstrap = readFileSync(path.join(__dirname, '../../../infra/postgres/bootstrap.sql'), 'utf-8');
  await client.query(bootstrap);

  // Strip Drizzle-specific --> statement-breakpoint markers before running raw SQL
  const rawMigration = readFileSync(path.join(__dirname, '../../../packages/db/src/migrations/0000_init.sql'), 'utf-8');
  const migration = rawMigration.replace(/--> statement-breakpoint/g, '');
  await client.query(migration);
}, 60_000);

afterAll(async () => {
  await client.end();
  await container.stop();
});

describe('db schema', () => {
  it('inserts a waitlist row', async () => {
    const r = await client.query(
      `INSERT INTO waitlist (phone, role, city) VALUES ($1, $2, $3) RETURNING id`,
      ['+221770000001', 'host', 'dakar'],
    );
    expect(r.rows).toHaveLength(1);
  });

  it('enforces unique phone', async () => {
    await client.query(`INSERT INTO waitlist (phone, role, city) VALUES ($1, $2, $3)`, ['+221770000002', 'host', 'dakar']);
    await expect(
      client.query(`INSERT INTO waitlist (phone, role, city) VALUES ($1, $2, $3)`, ['+221770000002', 'guest', 'abidjan']),
    ).rejects.toThrow(/duplicate key/);
  });

  it('emits pg_notify on INSERT', async () => {
    const listener = new Client({ connectionString: container.getConnectionUri() });
    await listener.connect();
    await listener.query('LISTEN waitlist_inserted');

    const got = new Promise<void>((resolve) => {
      listener.on('notification', (msg) => {
        if (msg.channel === 'waitlist_inserted') resolve();
      });
    });

    await client.query(`INSERT INTO waitlist (phone, role, city) VALUES ($1, $2, $3)`, ['+221770000003', 'host', 'dakar']);
    await got;
    await listener.end();
  });

  it('rejects invalid role check constraint', async () => {
    await expect(
      client.query(`INSERT INTO waitlist (phone, role, city) VALUES ($1, $2, $3)`, ['+221770000004', 'admin', 'dakar']),
    ).rejects.toThrow(/check/i);
  });
});
