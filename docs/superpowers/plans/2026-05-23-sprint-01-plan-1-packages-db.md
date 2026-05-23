# Sprint 1 Plan 1/5 — packages/db extraction

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extract the Drizzle schema and client (currently in `apps/web/lib/`) into a new `packages/db` workspace so `apps/api`, `apps/admin`, and `apps/web` can share a single source of truth for the DB schema.

**Architecture:** New workspace `@carpool/db` exports `db`, `pool`, schema tables, and inferred types. The Drizzle migrations directory moves with it. `apps/web` updates its imports from `@/lib/db` to `@carpool/db`. The Postgres database, the schema content, and the table names stay unchanged — this is purely a code reorganization.

**Tech Stack:** Drizzle ORM 0.36+ · node-postgres 8.13+ · pnpm workspaces · TypeScript 5.6+. No new runtime dependencies.

**Reference spec:** `docs/superpowers/specs/2026-05-23-sprint-01-design.md` §4

---

## Task 1: Create `packages/db` workspace + move schema + client

**Files:**
- Create: `packages/db/package.json`
- Create: `packages/db/tsconfig.json`
- Create: `packages/db/drizzle.config.ts`
- Create: `packages/db/src/client.ts` (was `apps/web/lib/db.ts`)
- Create: `packages/db/src/schema/waitlist.ts` (extracted from `apps/web/lib/schema.ts`)
- Create: `packages/db/src/schema/index.ts`
- Create: `packages/db/src/index.ts`
- Move: `apps/web/lib/migrations/0000_init.sql` → `packages/db/src/migrations/0000_init.sql`
- Move: `apps/web/lib/migrations/meta/*` → `packages/db/src/migrations/meta/*`
- Delete: `apps/web/lib/db.ts`
- Delete: `apps/web/lib/schema.ts`
- Delete: `apps/web/lib/migrations/` (entire directory after move)
- Delete: `apps/web/drizzle.config.ts`

- [ ] **Step 1: Read current `apps/web/lib/db.ts` and `apps/web/lib/schema.ts`**

Confirm the actual content matches the design spec. Note the exact `Pool` config (max, idleTimeoutMillis) and the `getInitialCount` helper (added during landing carousel task) — these MUST be preserved.

- [ ] **Step 2: Create `packages/db/package.json`**

```json
{
  "name": "@carpool/db",
  "version": "0.0.0",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "lint": "tsc --noEmit",
    "typecheck": "tsc --noEmit",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "drizzle-kit migrate"
  },
  "dependencies": {
    "drizzle-orm": "^0.36.4",
    "pg": "^8.13.1"
  },
  "devDependencies": {
    "drizzle-kit": "^0.28.1",
    "@types/pg": "^8.11.10",
    "typescript": "^5.6.3"
  }
}
```

- [ ] **Step 3: Create `packages/db/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "declaration": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true
  },
  "include": ["src/**/*"]
}
```

- [ ] **Step 4: Create `packages/db/src/client.ts`** (mirror of `apps/web/lib/db.ts`)

```typescript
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

export async function getInitialCount(): Promise<number> {
  try {
    const r = await pool.query('SELECT count(*)::int AS count FROM waitlist');
    return Number(r.rows[0].count);
  } catch {
    return 0;
  }
}
```

- [ ] **Step 5: Create `packages/db/src/schema/waitlist.ts`**

```typescript
import { pgTable, uuid, text, timestamp, index, check } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const waitlist = pgTable(
  'waitlist',
  {
    id:          uuid('id').primaryKey().defaultRandom(),
    phone:       text('phone').notNull().unique(),
    role:        text('role').notNull(),
    city:        text('city').notNull(),
    locale:      text('locale').notNull().default('fr'),
    utmSource:   text('utm_source'),
    utmCampaign: text('utm_campaign'),
    utmMedium:   text('utm_medium'),
    createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    createdAtIdx: index('waitlist_created_at_idx').on(t.createdAt.desc()),
    roleCheck:    check('waitlist_role_check', sql`${t.role} in ('host','guest','both')`),
  })
);

export const notifLog = pgTable('notif_log', {
  id:             uuid('id').primaryKey().defaultRandom(),
  waitlistId:     uuid('waitlist_id').references(() => waitlist.id, { onDelete: 'cascade' }),
  channel:        text('channel').notNull(),
  status:         text('status').notNull(),
  providerMsgid:  text('provider_msgid'),
  error:          text('error'),
  createdAt:      timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type WaitlistRow = typeof waitlist.$inferSelect;
export type WaitlistInsert = typeof waitlist.$inferInsert;
export type NotifLogInsert = typeof notifLog.$inferInsert;
```

- [ ] **Step 6: Create `packages/db/src/schema/index.ts`**

```typescript
export * from './waitlist';
```

- [ ] **Step 7: Create `packages/db/src/index.ts`**

```typescript
export * from './client';
export * from './schema';
```

- [ ] **Step 8: Create `packages/db/drizzle.config.ts`**

```typescript
import type { Config } from 'drizzle-kit';

export default {
  schema: './src/schema/index.ts',
  out: './src/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://carpool:carpool@localhost:5432/carpool',
  },
  strict: true,
  verbose: true,
} satisfies Config;
```

- [ ] **Step 9: Move migrations directory**

```bash
mkdir -p packages/db/src/migrations
mv apps/web/lib/migrations/* packages/db/src/migrations/
rmdir apps/web/lib/migrations
```

If `apps/web/lib/migrations/meta/` exists, it was moved too. Verify with:
```bash
ls packages/db/src/migrations/
ls packages/db/src/migrations/meta/
```

Both should list the existing migration files (`0000_init.sql` and `_journal.json`).

- [ ] **Step 10: Install dependencies**

```bash
pnpm install
```

Expected: `@carpool/db` is recognized as a workspace package. New dependencies (`drizzle-orm`, `pg`, `drizzle-kit`, `@types/pg`) are linked via root node_modules.

- [ ] **Step 11: Verify typecheck on the new package**

```bash
pnpm --filter @carpool/db typecheck
```

Expected: no errors (the package only depends on its own files and the external libs).

- [ ] **Step 12: Verify Drizzle can still see the migrations**

```bash
cd packages/db && DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool pnpm exec drizzle-kit migrate
```

Expected: "No new migrations to apply" or similar (the 0000_init has already been applied during Sprint 0). DB state is unchanged.

- [ ] **Step 13: Commit the new package**

```bash
git add packages/db
git commit -m "feat(db): extract Drizzle schema + client into @carpool/db package"
```

(Do NOT delete the old `apps/web/lib/db.ts`, `schema.ts`, `drizzle.config.ts` yet — that's Task 2 to avoid breaking the build mid-commit.)

---

## Task 2: Migrate `apps/web` imports + delete old files

**Files:**
- Modify: `apps/web/package.json` (add `@carpool/db` workspace dep, remove `drizzle-orm`/`pg`/`drizzle-kit`/`@types/pg`)
- Modify: `apps/web/app/actions/waitlist.ts` (import path change)
- Modify: `apps/web/app/api/counter/route.ts` (import path change)
- Modify: `apps/web/app/api/counter/stream/route.ts` (import path change)
- Modify: `apps/web/components/sections/CounterBanner.tsx` (no change needed but verify no `db` imports)
- Modify: `apps/web/app/[locale]/page.tsx` and the 2 other persona pages (`getInitialCount` import path change)
- Delete: `apps/web/lib/db.ts`
- Delete: `apps/web/lib/schema.ts`
- Delete: `apps/web/drizzle.config.ts`

- [ ] **Step 1: Find all imports referencing the old paths**

```bash
grep -rn "@/lib/db\|@/lib/schema\|from '.*lib/db'\|from '.*lib/schema'" apps/web/ --include="*.ts" --include="*.tsx"
```

Expected output: list of files referencing `@/lib/db`, `@/lib/schema`. Note them.

The expected files to modify (from the design spec and prior tasks):
- `apps/web/app/actions/waitlist.ts` (imports `db`, schema tables)
- `apps/web/app/api/counter/route.ts` (imports `pool`)
- `apps/web/app/api/counter/stream/route.ts` (imports `pool`)
- `apps/web/app/[locale]/page.tsx` (imports `getInitialCount`)
- `apps/web/app/[locale]/locataire/page.tsx` (imports `getInitialCount`)
- `apps/web/app/[locale]/guest/page.tsx` (imports `getInitialCount`)
- `apps/web/app/actions/waitlist.test.ts` (mocks `@/lib/db`)
- `apps/web/app/api/counter/route.test.ts` (mocks `@/lib/db`)

- [ ] **Step 2: Update `apps/web/package.json`**

Add to `dependencies`:

```json
"@carpool/db": "workspace:*"
```

Remove these (now provided by `@carpool/db`):

```json
"drizzle-orm": ...    // REMOVE from apps/web dependencies
"pg": ...             // REMOVE from apps/web dependencies
```

And from `devDependencies`:

```json
"drizzle-kit": ...    // REMOVE
"@types/pg": ...      // REMOVE
```

Run: `pnpm install`

Expected: workspace symlink for `@carpool/db` is created in `apps/web/node_modules/@carpool/db`.

- [ ] **Step 3: Update import in `apps/web/app/actions/waitlist.ts`**

Find lines like:
```typescript
import { db } from '@/lib/db';
import { waitlist, notifLog } from '@/lib/schema';
```

Replace with:
```typescript
import { db, waitlist, notifLog } from '@carpool/db';
```

- [ ] **Step 4: Update import in `apps/web/app/api/counter/route.ts`**

Find:
```typescript
import { pool } from '@/lib/db';
```

Replace with:
```typescript
import { pool } from '@carpool/db';
```

- [ ] **Step 5: Update import in `apps/web/app/api/counter/stream/route.ts`**

This file uses a local `ssePool` declaration; check if it also imports anything from `@/lib/db`. If yes, update it. The local `ssePool` stays — only standalone imports change.

- [ ] **Step 6: Update imports in the 3 persona pages**

In each of `apps/web/app/[locale]/page.tsx`, `apps/web/app/[locale]/locataire/page.tsx`, `apps/web/app/[locale]/guest/page.tsx`:

Find:
```typescript
import { getInitialCount } from '@/lib/db';
```

Replace with:
```typescript
import { getInitialCount } from '@carpool/db';
```

- [ ] **Step 7: Update test mock paths**

In `apps/web/app/actions/waitlist.test.ts`, find:
```typescript
vi.mock('@/lib/db', () => ({ ... }));
```

Replace with:
```typescript
vi.mock('@carpool/db', () => ({ ... }));
```

Same for `apps/web/app/api/counter/route.test.ts`:
```typescript
vi.mock('@carpool/db', () => ({
  pool: {
    query: vi.fn().mockResolvedValue({ rows: [{ count: '42' }] }),
  },
}));
```

- [ ] **Step 8: Delete the old files**

```bash
rm apps/web/lib/db.ts apps/web/lib/schema.ts apps/web/drizzle.config.ts
```

- [ ] **Step 9: Run all web tests, ensure no regression**

```bash
cd apps/web && pnpm test
```

Expected: **70 tests passing** (same as before the migration). If any test fails due to a missed import or mock path, fix it before proceeding.

- [ ] **Step 10: Run build**

```bash
pnpm --filter @carpool/web build
```

Expected: build succeeds. The standalone output is produced.

- [ ] **Step 11: Smoke test live**

```bash
docker compose -f infra/docker-compose.dev.yml up -d postgres
node apps/web/.next/standalone/projects/carPool/apps/web/server.js > /tmp/server.log 2>&1 &
sleep 8
curl -s -o /dev/null -w "/fr: %{http_code}\n" http://localhost:3000/fr
curl -s -o /dev/null -w "/api/counter: %{http_code}\n" http://localhost:3000/api/counter
curl -s http://localhost:3000/api/counter | head -1
lsof -i :3000 -t | xargs -r kill -9 2>/dev/null
```

Expected: `/fr` returns 200, `/api/counter` returns 200 with JSON `{"count":<N>}`. Page renders and the counter endpoint queries the DB through `@carpool/db`.

- [ ] **Step 12: Commit**

```bash
git add -A
git commit -m "refactor(web): migrate imports to @carpool/db, delete local lib/db lib/schema"
```

---

## Acceptance criteria summary

- `packages/db` exists with schema + client + migrations + drizzle config
- `@carpool/db` exports `db`, `pool`, `getInitialCount`, `waitlist`, `notifLog` and types
- `apps/web/lib/db.ts`, `apps/web/lib/schema.ts`, `apps/web/lib/migrations/`, `apps/web/drizzle.config.ts` no longer exist
- `apps/web` imports updated to `@carpool/db`
- `apps/web/package.json` no longer lists `drizzle-orm`, `pg`, `drizzle-kit`, `@types/pg` directly
- 70 web tests still pass
- `pnpm --filter @carpool/web build` succeeds
- Smoke test on live prod build: `/fr` 200 + `/api/counter` 200 with valid count
- `pnpm --filter @carpool/db typecheck` exits 0
- `pnpm exec drizzle-kit migrate` from `packages/db/` reports "no new migrations" (existing DB state preserved)

---

*Plan 1/5 — exécuter ce plan complètement avant de passer au Plan 2 (apps/api NestJS). Le Plan 2 dépend du package `@carpool/db` créé ici.*
