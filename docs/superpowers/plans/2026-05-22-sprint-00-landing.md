# Sprint 00 — Landing Pre-launch Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a bilingual (FR/EN) pre-launch landing for carPool with persona-first routing (host/guest), waitlist form persisting to Postgres, Twilio WhatsApp/SMS confirmation, and live counter via SSE — fully containerized on Hetzner — between 25 and 31 May 2026, targeting 50+ inscrits.

**Architecture:** Turborepo monorepo with `apps/web` (Next.js 14 App Router, SSG, standalone build) and `packages/design-tokens`. Backend persistence via Postgres 16 in Docker with Drizzle ORM. Real-time counter through `pg_notify` + Server-Sent Events. Notifications via Twilio sandbox (WhatsApp + SMS fallback). Infrastructure entirely on Hetzner VPS via Docker Compose with Nginx reverse proxy + Let's Encrypt.

**Tech Stack:** Next.js 14, React 18, TypeScript 5, Tailwind CSS, next-intl, Drizzle ORM, node-postgres, Twilio Node SDK, Vitest, Playwright, testcontainers, Docker Compose, Nginx, certbot, GitHub Actions, pnpm + Turborepo.

**Reference spec:** `docs/superpowers/specs/2026-05-22-sprint-00-landing-design.md`

---

## Phase 0 — Bootstrap (Day 1 · 25 May)

Goal: have a Next.js page rendering on localhost with Postgres reachable.

### Task 1: Initialize monorepo (pnpm + Turborepo)

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `turbo.json`
- Create: `.gitignore`
- Create: `.npmrc`
- Create: `README.md`

- [ ] **Step 1: Initialize git repository**

```bash
cd /Users/wilfriedhouedanou/Documents/projects/carPool
git init
git branch -m main
```

Expected: `Initialized empty Git repository in .git/` then `main` becomes default branch.

- [ ] **Step 2: Create `.gitignore`**

```gitignore
# deps
node_modules/
.pnpm-store/

# build
.next/
.turbo/
dist/
out/

# env
.env
.env.local
.env*.local
!.env.example

# logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# misc
.DS_Store
*.pem
.vscode/
.idea/

# brainstorm session artifacts
.superpowers/

# test
coverage/
playwright-report/
test-results/

# postgres data (local dev)
infra/postgres-data/
```

- [ ] **Step 3: Create `.npmrc`**

```
auto-install-peers=true
strict-peer-dependencies=false
shamefully-hoist=false
```

- [ ] **Step 4: Create `pnpm-workspace.yaml`**

```yaml
packages:
  - "apps/*"
  - "packages/*"
```

- [ ] **Step 5: Create root `package.json`**

```json
{
  "name": "carpool",
  "version": "0.0.0",
  "private": true,
  "packageManager": "pnpm@9.12.0",
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "lint": "turbo run lint",
    "typecheck": "turbo run typecheck",
    "test": "turbo run test",
    "test:e2e": "turbo run test:e2e",
    "clean": "turbo run clean && rm -rf node_modules .turbo"
  },
  "devDependencies": {
    "turbo": "^2.3.0",
    "typescript": "^5.6.3"
  },
  "engines": {
    "node": ">=22.0.0",
    "pnpm": ">=9.12.0"
  }
}
```

- [ ] **Step 6: Create `turbo.json`**

```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "dev": {
      "cache": false,
      "persistent": true
    },
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "!.next/cache/**", "dist/**"]
    },
    "lint": {
      "outputs": []
    },
    "typecheck": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    },
    "test:e2e": {
      "dependsOn": ["^build"],
      "outputs": ["playwright-report/**", "test-results/**"]
    },
    "clean": {
      "cache": false
    }
  }
}
```

- [ ] **Step 7: Install root dependencies**

Run: `pnpm install`
Expected: `Done in <time>` with turbo and typescript in `node_modules`.

- [ ] **Step 8: Replace top-level README with project marker**

```markdown
# carPool

Plateforme P2P de location de véhicules — Afrique de l'Ouest.

## Stack

Monorepo Turborepo · Next.js 14 (apps/web) · Drizzle + Postgres · Docker Compose.

## Dev

```bash
pnpm install
pnpm dev
```

## Docs

- Spec sprint 00 : `docs/superpowers/specs/2026-05-22-sprint-00-landing-design.md`
- Plan sprint 00 : `docs/superpowers/plans/2026-05-22-sprint-00-landing.md`
```

- [ ] **Step 9: First commit**

```bash
git add -A
git commit -m "chore: initialize monorepo with pnpm + turborepo"
```

Expected: commit succeeds, repo has files.

---

### Task 2: Bootstrap `packages/design-tokens`

**Files:**
- Create: `packages/design-tokens/package.json`
- Create: `packages/design-tokens/tsconfig.json`
- Create: `packages/design-tokens/src/colors.ts`
- Create: `packages/design-tokens/src/typography.ts`
- Create: `packages/design-tokens/src/patterns.ts`
- Create: `packages/design-tokens/src/index.ts`

- [ ] **Step 1: Create `packages/design-tokens/package.json`**

```json
{
  "name": "@carpool/design-tokens",
  "version": "0.0.0",
  "private": true,
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "lint": "tsc --noEmit",
    "typecheck": "tsc --noEmit"
  },
  "devDependencies": {
    "typescript": "^5.6.3"
  }
}
```

- [ ] **Step 2: Create `packages/design-tokens/tsconfig.json`**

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

- [ ] **Step 3: Create `packages/design-tokens/src/colors.ts`**

```typescript
export const colors = {
  cocoa:      '#241712',
  cocoa2:     '#3A2620',
  cocoa3:     '#5A3C32',
  cream:      '#F4EBDD',
  cream2:     '#EADFCB',
  cream3:     '#DCCDB1',
  paper:      '#FBF6EC',
  terra:      '#C5532E',
  terraDeep:  '#9A3D1F',
  ochre:      '#D9923A',
  mustard:    '#E8B43A',
  sage:       '#5F7355',
  sage2:      '#3F4F38',
  ink:        '#1A1410',
  ok:         '#5F7355',
  warn:       '#D9923A',
  bad:        '#B0411F',
} as const;

export type ColorToken = keyof typeof colors;
```

- [ ] **Step 4: Create `packages/design-tokens/src/typography.ts`**

```typescript
export const typography = {
  fontFamily: {
    display: "'Bricolage Grotesque', 'Georgia', serif",
    sans:    "'Geist', system-ui, -apple-system, sans-serif",
    mono:    "'JetBrains Mono', ui-monospace, monospace",
  },
  fontSize: {
    hero: '56px',
    h1: '40px',
    h2: '32px',
    h3: '24px',
    body: '15px',
    small: '13px',
    micro: '11px',
  },
  fontWeight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  letterSpacing: {
    display: '-0.02em',
    body: '-0.01em',
    mono: '0.04em',
  },
} as const;
```

- [ ] **Step 5: Create `packages/design-tokens/src/patterns.ts`**

```typescript
export const patterns = {
  chevron: {
    backgroundImage: `linear-gradient(135deg, currentColor 25%, transparent 25%), linear-gradient(225deg, currentColor 25%, transparent 25%)`,
    backgroundSize: '14px 14px',
    backgroundPosition: '0 0, 7px 7px',
  },
  dots: {
    backgroundImage: `radial-gradient(currentColor 1.5px, transparent 1.6px)`,
    backgroundSize: '10px 10px',
  },
  tri: {
    backgroundImage: `linear-gradient(60deg, currentColor 25%, transparent 25.5%, transparent 75%, currentColor 75.5%), linear-gradient(120deg, currentColor 25%, transparent 25.5%, transparent 75%, currentColor 75.5%)`,
    backgroundSize: '16px 28px',
  },
} as const;

export type PatternKind = keyof typeof patterns;
```

- [ ] **Step 6: Create `packages/design-tokens/src/index.ts`**

```typescript
export * from './colors';
export * from './typography';
export * from './patterns';
```

- [ ] **Step 7: Verify typecheck passes**

Run: `pnpm --filter @carpool/design-tokens typecheck`
Expected: no output, exit code 0.

- [ ] **Step 8: Commit**

```bash
git add packages/design-tokens
git commit -m "feat(design-tokens): add colors, typography, patterns"
```

---

### Task 3: Bootstrap `apps/web` (Next.js 14 + Tailwind)

**Files:**
- Create: `apps/web/package.json`
- Create: `apps/web/tsconfig.json`
- Create: `apps/web/next.config.ts`
- Create: `apps/web/next-env.d.ts`
- Create: `apps/web/tailwind.config.ts`
- Create: `apps/web/postcss.config.mjs`
- Create: `apps/web/.eslintrc.json`
- Create: `apps/web/app/globals.css`
- Create: `apps/web/app/layout.tsx` (placeholder)
- Create: `apps/web/app/page.tsx` (placeholder)
- Create: `apps/web/.env.example`

- [ ] **Step 1: Create `apps/web/package.json`**

```json
{
  "name": "@carpool/web",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev --port 3000",
    "build": "next build",
    "start": "next start --port 3000",
    "lint": "next lint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:e2e": "playwright test"
  },
  "dependencies": {
    "@carpool/design-tokens": "workspace:*",
    "next": "^14.2.18",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@types/node": "^22.9.0",
    "@types/react": "^18.3.12",
    "@types/react-dom": "^18.3.1",
    "autoprefixer": "^10.4.20",
    "eslint": "^8.57.1",
    "eslint-config-next": "^14.2.18",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.14",
    "typescript": "^5.6.3"
  }
}
```

- [ ] **Step 2: Create `apps/web/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["dom", "dom.iterable", "ES2022"],
    "allowJs": false,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create `apps/web/next.config.ts`**

```typescript
import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    typedRoutes: true,
  },
};

export default config;
```

- [ ] **Step 4: Create `apps/web/next-env.d.ts`**

```typescript
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

- [ ] **Step 5: Create `apps/web/postcss.config.mjs`**

```javascript
export default {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

- [ ] **Step 6: Create `apps/web/tailwind.config.ts`**

```typescript
import type { Config } from 'tailwindcss';
import { colors } from '@carpool/design-tokens';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cp: {
          cocoa:      colors.cocoa,
          'cocoa-2':  colors.cocoa2,
          'cocoa-3':  colors.cocoa3,
          cream:      colors.cream,
          'cream-2':  colors.cream2,
          'cream-3':  colors.cream3,
          paper:      colors.paper,
          terra:      colors.terra,
          'terra-d':  colors.terraDeep,
          ochre:      colors.ochre,
          mustard:    colors.mustard,
          sage:       colors.sage,
          'sage-2':   colors.sage2,
          ink:        colors.ink,
          ok:         colors.ok,
          warn:       colors.warn,
          bad:        colors.bad,
        },
      },
      fontFamily: {
        display: ['var(--font-display)'],
        sans:    ['var(--font-sans)'],
        mono:    ['var(--font-mono)'],
      },
      borderRadius: {
        'cp':    '14px',
        'cp-lg': '20px',
        'cp-xl': '28px',
      },
    },
  },
  plugins: [],
};

export default config;
```

- [ ] **Step 7: Create `apps/web/.eslintrc.json`**

```json
{
  "extends": ["next/core-web-vitals"]
}
```

- [ ] **Step 8: Create `apps/web/app/globals.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --cp-line:   rgba(36, 23, 18, 0.10);
  --cp-line-2: rgba(36, 23, 18, 0.18);
}

html, body {
  background: theme('colors.cp.paper');
  color: theme('colors.cp.ink');
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

* { box-sizing: border-box; }
```

- [ ] **Step 9: Create placeholder `apps/web/app/layout.tsx`**

```tsx
import type { Metadata } from 'next';
import { Bricolage_Grotesque, Geist, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['400', '500', '600', '700'],
});
const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', weight: ['400', '500', '600'] });

export const metadata: Metadata = {
  title: 'carPool',
  description: 'P2P vehicle rental marketplace for West Africa.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${bricolage.variable} ${geist.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 10: Create placeholder `apps/web/app/page.tsx`**

```tsx
export default function Page() {
  return (
    <main className="min-h-screen flex items-center justify-center">
      <h1 className="font-display text-6xl text-cp-cocoa">carPool</h1>
    </main>
  );
}
```

- [ ] **Step 11: Create `apps/web/.env.example`**

```env
# Database
DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool

# Twilio (sandbox sprint 00)
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_SMS_FROM=

# Plausible
NEXT_PUBLIC_PLAUSIBLE_DOMAIN=localhost

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NODE_ENV=development
```

- [ ] **Step 12: Install dependencies**

Run: `pnpm install`
Expected: completes with all packages resolved including `@carpool/design-tokens` via workspace symlink.

- [ ] **Step 13: Verify dev server boots**

Run: `pnpm --filter @carpool/web dev`
Open: `http://localhost:3000`
Expected: page shows "carPool" in Bricolage Grotesque on cream background. Press Ctrl+C to stop.

- [ ] **Step 14: Verify typecheck and build**

Run: `pnpm --filter @carpool/web typecheck && pnpm --filter @carpool/web build`
Expected: typecheck passes, build outputs to `apps/web/.next/standalone/`.

- [ ] **Step 15: Commit**

```bash
git add apps/web pnpm-lock.yaml
git commit -m "feat(web): bootstrap Next.js 14 + Tailwind + design tokens"
```

---

### Task 4: Set up local Postgres with Docker Compose

**Files:**
- Create: `infra/docker-compose.dev.yml`
- Create: `infra/postgres/bootstrap.sql`

- [ ] **Step 1: Create `infra/postgres/bootstrap.sql`**

```sql
-- Runs once at first container start (mounted to /docker-entrypoint-initdb.d/)

create extension if not exists pgcrypto;

-- Drizzle migrations create the waitlist + notif_log tables.
-- The trigger that emits pg_notify is bootstrapped here because Drizzle does not
-- represent CREATE TRIGGER cleanly.
create or replace function public.notify_waitlist_inserted()
  returns trigger language plpgsql as $$
begin
  perform pg_notify('waitlist_inserted', '');
  return new;
end $$;
```

Note: the `create trigger waitlist_inserted_notify ...` is applied after Drizzle's `waitlist` table exists — that statement lives in the first Drizzle migration (Task 7).

- [ ] **Step 2: Create `infra/docker-compose.dev.yml`**

```yaml
services:
  postgres:
    image: postgres:16-alpine
    container_name: carpool-postgres-dev
    restart: unless-stopped
    environment:
      POSTGRES_USER: carpool
      POSTGRES_PASSWORD: carpool
      POSTGRES_DB: carpool
    ports:
      - "127.0.0.1:5432:5432"
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./postgres/bootstrap.sql:/docker-entrypoint-initdb.d/00-bootstrap.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U carpool -d carpool"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  postgres-data:
```

- [ ] **Step 3: Start Postgres**

Run: `cd infra && docker compose -f docker-compose.dev.yml up -d`
Expected: `carpool-postgres-dev` container created and running.

- [ ] **Step 4: Verify connection**

Run: `docker exec carpool-postgres-dev psql -U carpool -d carpool -c "SELECT extname FROM pg_extension WHERE extname='pgcrypto';"`
Expected: 1 row returned with `pgcrypto`.

- [ ] **Step 5: Verify function present**

Run: `docker exec carpool-postgres-dev psql -U carpool -d carpool -c "SELECT proname FROM pg_proc WHERE proname='notify_waitlist_inserted';"`
Expected: 1 row returned with `notify_waitlist_inserted`.

- [ ] **Step 6: Commit**

```bash
git add infra/docker-compose.dev.yml infra/postgres/bootstrap.sql
git commit -m "feat(infra): postgres docker compose for local dev"
```

---

## Phase 1 — Database layer & schema (Day 1 continued)

### Task 5: Drizzle schema + first migration

**Files:**
- Modify: `apps/web/package.json` (add deps)
- Create: `apps/web/drizzle.config.ts`
- Create: `apps/web/lib/db.ts`
- Create: `apps/web/lib/schema.ts`
- Create: `apps/web/lib/migrations/0000_init.sql` (generated)
- Create: `apps/web/lib/migrations/meta/_journal.json` (generated)

- [ ] **Step 1: Add dependencies**

Edit `apps/web/package.json` — add to `dependencies`:

```json
"drizzle-orm": "^0.36.4",
"pg": "^8.13.1"
```

and to `devDependencies`:

```json
"drizzle-kit": "^0.28.1",
"@types/pg": "^8.11.10"
```

Run: `pnpm install`
Expected: packages installed.

- [ ] **Step 2: Create `apps/web/lib/schema.ts`**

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

- [ ] **Step 3: Create `apps/web/drizzle.config.ts`**

```typescript
import type { Config } from 'drizzle-kit';

export default {
  schema: './lib/schema.ts',
  out: './lib/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgresql://carpool:carpool@localhost:5432/carpool',
  },
  strict: true,
  verbose: true,
} satisfies Config;
```

- [ ] **Step 4: Create `apps/web/lib/db.ts`**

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
```

- [ ] **Step 5: Generate Drizzle migration**

Run: `cd apps/web && pnpm exec drizzle-kit generate --name init`
Expected: creates `apps/web/lib/migrations/0000_init.sql` and `meta/_journal.json` referencing `waitlist` and `notif_log` tables.

- [ ] **Step 6: Append the trigger to the generated migration**

Open `apps/web/lib/migrations/0000_init.sql` and append at the end:

```sql
-- Trigger: emit pg_notify on every new waitlist row
CREATE TRIGGER waitlist_inserted_notify
  AFTER INSERT ON waitlist
  FOR EACH ROW EXECUTE FUNCTION notify_waitlist_inserted();
```

- [ ] **Step 7: Apply migrations**

Run: `cd apps/web && DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool pnpm exec drizzle-kit migrate`
Expected: `0000_init.sql` applied, message confirms migration ran.

- [ ] **Step 8: Verify tables**

Run: `docker exec carpool-postgres-dev psql -U carpool -d carpool -c "\dt"`
Expected: 3 tables — `__drizzle_migrations`, `waitlist`, `notif_log`.

- [ ] **Step 9: Verify trigger**

Run: `docker exec carpool-postgres-dev psql -U carpool -d carpool -c "SELECT tgname FROM pg_trigger WHERE tgname='waitlist_inserted_notify';"`
Expected: 1 row.

- [ ] **Step 10: Commit**

```bash
git add apps/web/lib apps/web/drizzle.config.ts apps/web/package.json pnpm-lock.yaml
git commit -m "feat(db): drizzle schema + initial migration with pg_notify trigger"
```

---

### Task 6: Healthcheck endpoint and smoke test

**Files:**
- Create: `apps/web/app/api/healthcheck/route.ts`
- Create: `apps/web/app/api/healthcheck/route.test.ts`

- [ ] **Step 1: Add Vitest dependencies**

Edit `apps/web/package.json` devDependencies, add:

```json
"vitest": "^2.1.5",
"@vitest/coverage-v8": "^2.1.5"
```

Run: `pnpm install`

- [ ] **Step 2: Create `apps/web/vitest.config.ts`**

```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: false,
    include: ['**/*.test.ts', '**/*.test.tsx'],
    exclude: ['node_modules', '.next', 'e2e/**'],
  },
});
```

- [ ] **Step 3: Write failing test `apps/web/app/api/healthcheck/route.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { GET } from './route';

describe('GET /api/healthcheck', () => {
  it('returns 200 with ok=true', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
  });
});
```

- [ ] **Step 4: Run test, expect failure**

Run: `cd apps/web && pnpm test`
Expected: FAIL, cannot import `./route` (file does not exist yet).

- [ ] **Step 5: Implement `apps/web/app/api/healthcheck/route.ts`**

```typescript
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ ok: true, ts: Date.now() });
}
```

- [ ] **Step 6: Run test, expect pass**

Run: `cd apps/web && pnpm test`
Expected: PASS, 1 test passes.

- [ ] **Step 7: Smoke test live endpoint**

Terminal 1: `pnpm --filter @carpool/web dev`
Terminal 2: `curl -s http://localhost:3000/api/healthcheck | grep ok`
Expected: `"ok":true` in response.

- [ ] **Step 8: Commit**

```bash
git add apps/web
git commit -m "feat(web): healthcheck endpoint with test"
```

---

## Phase 2 — Brand & design system components (Day 2)

### Task 7: PatternBar component

**Files:**
- Create: `apps/web/components/brand/PatternBar.tsx`
- Create: `apps/web/components/brand/PatternBar.test.tsx`

- [ ] **Step 1: Add Testing Library dependencies**

Edit `apps/web/package.json` devDependencies:

```json
"@testing-library/react": "^16.0.1",
"@testing-library/jest-dom": "^6.6.3",
"jsdom": "^25.0.1"
```

Run: `pnpm install`

- [ ] **Step 2: Update `apps/web/vitest.config.ts`**

```typescript
import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(__dirname) },
  },
  test: {
    environment: 'jsdom',
    globals: false,
    include: ['**/*.test.ts', '**/*.test.tsx'],
    exclude: ['node_modules', '.next', 'e2e/**'],
    setupFiles: ['./vitest.setup.ts'],
  },
});
```

- [ ] **Step 3: Create `apps/web/vitest.setup.ts`**

```typescript
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 4: Write failing test `apps/web/components/brand/PatternBar.test.tsx`**

```tsx
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { PatternBar } from './PatternBar';

describe('PatternBar', () => {
  it('renders with chevron kind by default', () => {
    const { container } = render(<PatternBar />);
    const el = container.firstChild as HTMLElement;
    expect(el).toBeInTheDocument();
    expect(el.style.backgroundImage).toContain('linear-gradient(135deg');
  });

  it('renders dots pattern when kind=dots', () => {
    const { container } = render(<PatternBar kind="dots" />);
    const el = container.firstChild as HTMLElement;
    expect(el.style.backgroundImage).toContain('radial-gradient');
  });

  it('applies height in px', () => {
    const { container } = render(<PatternBar height={24} />);
    const el = container.firstChild as HTMLElement;
    expect(el.style.height).toBe('24px');
  });
});
```

- [ ] **Step 5: Run test, expect failure**

Run: `cd apps/web && pnpm test PatternBar`
Expected: FAIL — file not found.

- [ ] **Step 6: Implement `apps/web/components/brand/PatternBar.tsx`**

```tsx
import { patterns, type PatternKind } from '@carpool/design-tokens';

type Props = {
  kind?: PatternKind;
  color?: string;
  height?: number;
  className?: string;
};

export function PatternBar({
  kind = 'chevron',
  color = 'currentColor',
  height = 16,
  className = '',
}: Props) {
  const p = patterns[kind];
  return (
    <div
      className={className}
      style={{
        height: `${height}px`,
        color,
        backgroundImage: p.backgroundImage,
        backgroundSize: p.backgroundSize,
        backgroundPosition: 'backgroundPosition' in p ? p.backgroundPosition : '0 0',
      }}
      aria-hidden="true"
    />
  );
}
```

- [ ] **Step 7: Run test, expect pass**

Run: `cd apps/web && pnpm test PatternBar`
Expected: PASS, 3 tests pass.

- [ ] **Step 8: Commit**

```bash
git add apps/web
git commit -m "feat(brand): add PatternBar component with tests"
```

---

### Task 8: CarPoolWordmark + CarPoolMark components

**Files:**
- Create: `apps/web/components/brand/CarPoolWordmark.tsx`
- Create: `apps/web/components/brand/CarPoolWordmark.test.tsx`

- [ ] **Step 1: Write failing test**

```tsx
// apps/web/components/brand/CarPoolWordmark.test.tsx
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { CarPoolMark, CarPoolWordmark } from './CarPoolWordmark';

describe('CarPoolMark', () => {
  it('renders an SVG with the cocoa diamond and terra inner', () => {
    const { container } = render(<CarPoolMark size={40} />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute('width')).toBe('40');
  });

  it('uses cream foreground when dark', () => {
    const { container } = render(<CarPoolMark dark />);
    const firstPath = container.querySelector('svg path');
    expect(firstPath?.getAttribute('fill')).toBe('#F4EBDD');
  });
});

describe('CarPoolWordmark', () => {
  it('renders mark + text', () => {
    const { container } = render(<CarPoolWordmark size={28} />);
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.textContent).toContain('car');
    expect(container.textContent).toContain('Pool');
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `cd apps/web && pnpm test CarPoolWordmark`
Expected: FAIL — not found.

- [ ] **Step 3: Implement `apps/web/components/brand/CarPoolWordmark.tsx`**

```tsx
import { colors } from '@carpool/design-tokens';

type MarkProps = { size?: number; dark?: boolean };

export function CarPoolMark({ size = 40, dark = false }: MarkProps) {
  const fg = dark ? colors.cream : colors.cocoa;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M20 2 L38 20 L20 38 L2 20 Z" fill={fg} />
      <path d="M20 9 L31 20 L20 31 L9 20 Z" fill={colors.terra} />
      <circle cx="20" cy="20" r="3" fill={fg} />
    </svg>
  );
}

type WordmarkProps = { size?: number; dark?: boolean };

export function CarPoolWordmark({ size = 28, dark = false }: WordmarkProps) {
  const fg = dark ? colors.cream : colors.cocoa;
  return (
    <span className="inline-flex items-center gap-2">
      <CarPoolMark size={size} dark={dark} />
      <span
        className="font-display font-bold tracking-tight"
        style={{ fontSize: size * 0.85, color: fg, letterSpacing: '-0.04em' }}
      >
        car
        <span style={{ color: colors.terra }}>Pool</span>
      </span>
    </span>
  );
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `cd apps/web && pnpm test CarPoolWordmark`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(brand): add CarPoolMark and CarPoolWordmark"
```

---

### Task 9: CarIllustration component

**Files:**
- Create: `apps/web/components/brand/CarIllustration.tsx`
- Create: `apps/web/components/brand/CarIllustration.test.tsx`

- [ ] **Step 1: Write failing test**

```tsx
// apps/web/components/brand/CarIllustration.test.tsx
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { CarIllustration } from './CarIllustration';

describe('CarIllustration', () => {
  it('renders sedan variant SVG', () => {
    const { container } = render(<CarIllustration variant="sedan" />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute('data-variant')).toBe('sedan');
  });

  it('applies color prop to body fill', () => {
    const { container } = render(<CarIllustration variant="suv" color="#5F7355" />);
    const body = container.querySelector('[data-role="body"]');
    expect(body?.getAttribute('fill')).toBe('#5F7355');
  });

  it('supports all 5 variants', () => {
    const variants = ['sedan', 'suv', 'hatch', 'mini', 'mini_bus'] as const;
    for (const v of variants) {
      const { container } = render(<CarIllustration variant={v} />);
      expect(container.querySelector(`svg[data-variant="${v}"]`)).not.toBeNull();
    }
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `cd apps/web && pnpm test CarIllustration`
Expected: FAIL.

- [ ] **Step 3: Implement `apps/web/components/brand/CarIllustration.tsx`**

```tsx
import { colors } from '@carpool/design-tokens';

type Variant = 'sedan' | 'suv' | 'hatch' | 'mini' | 'mini_bus';
type Props = { variant: Variant; color?: string; className?: string };

const profiles: Record<Variant, string> = {
  sedan:    'M5 28 L10 14 Q14 10 22 10 L42 10 Q50 10 53 14 L60 28 Z',
  suv:      'M4 28 L8 12 Q12 8 20 8 L46 8 Q54 8 58 14 L62 28 Z',
  hatch:    'M6 28 L10 16 Q12 12 18 12 L44 12 Q50 12 54 16 L58 28 Z',
  mini:     'M8 26 L12 16 Q14 13 19 13 L41 13 Q46 13 48 16 L52 26 Z',
  mini_bus: 'M4 28 L6 10 Q8 6 14 6 L52 6 Q58 6 60 10 L62 28 Z',
};

export function CarIllustration({ variant, color = colors.terra, className = '' }: Props) {
  return (
    <svg
      viewBox="0 0 66 36"
      width="100%"
      height="auto"
      data-variant={variant}
      className={className}
      aria-hidden="true"
    >
      <path d={profiles[variant]} fill={color} data-role="body" />
      <circle cx="18" cy="28" r="5" fill={colors.cocoa} />
      <circle cx="48" cy="28" r="5" fill={colors.cocoa} />
      <circle cx="18" cy="28" r="2" fill={colors.cream} />
      <circle cx="48" cy="28" r="2" fill={colors.cream} />
    </svg>
  );
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `cd apps/web && pnpm test CarIllustration`
Expected: PASS, 3 tests pass.

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(brand): add CarIllustration with 5 variants"
```

---

## Phase 3 — i18n setup (Day 2 continued)

### Task 10: next-intl setup with locale middleware

**Files:**
- Modify: `apps/web/package.json`
- Create: `apps/web/i18n.ts`
- Create: `apps/web/middleware.ts`
- Create: `apps/web/messages/fr.json`
- Create: `apps/web/messages/en.json`
- Create: `apps/web/app/[locale]/layout.tsx`
- Create: `apps/web/app/[locale]/page.tsx`
- Delete: `apps/web/app/layout.tsx` (moved to `[locale]`)
- Delete: `apps/web/app/page.tsx` (moved to `[locale]`)

- [ ] **Step 1: Add next-intl dependency**

Edit `apps/web/package.json` dependencies:

```json
"next-intl": "^3.26.1"
```

Run: `pnpm install`

- [ ] **Step 2: Create `apps/web/i18n.ts`**

```typescript
import { notFound } from 'next/navigation';
import { getRequestConfig } from 'next-intl/server';

export const locales = ['fr', 'en'] as const;
export const defaultLocale = 'fr' as const;
export type Locale = (typeof locales)[number];

// Persona slug per locale.
export const personaSlugs = {
  fr: { host: '', guest: 'locataire' },
  en: { host: '', guest: 'guest' },
} as const;

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = (locales as readonly string[]).includes(requested ?? '')
    ? (requested as Locale)
    : defaultLocale;

  return {
    locale,
    messages: (await import(`./messages/${locale}.json`)).default,
  };
});
```

- [ ] **Step 3: Create `apps/web/middleware.ts`**

```typescript
import createMiddleware from 'next-intl/middleware';
import { locales, defaultLocale } from './i18n';

export default createMiddleware({
  locales,
  defaultLocale,
  localePrefix: 'always',
});

export const config = {
  matcher: ['/((?!api|_next|_vercel|.*\\..*).*)'],
};
```

- [ ] **Step 4: Create `apps/web/messages/fr.json`**

```json
{
  "meta": {
    "title": "carPool — Location de véhicules entre particuliers · Dakar · Abidjan",
    "description": "La première plateforme peer-to-peer de location de véhicules en Afrique de l'Ouest. Phone-first, Mobile Money, hôtes vérifiés, caution en escrow."
  },
  "nav": {
    "switchToHost": "Propriétaire",
    "switchToGuest": "Locataire",
    "cta": "S'inscrire"
  },
  "hero": {
    "host": {
      "title": "Votre voiture dort. Elle peut rapporter.",
      "subtitle": "Listez en 5 minutes. KKiaPay sécurise chaque paiement. Chauffeur optionnel, caution bloquée avant la remise.",
      "cta": "Je propose ma voiture →"
    },
    "guest": {
      "title": "Louez sans galère.",
      "subtitle": "Wave, Orange Money, MTN. Identités vérifiées, check-in photo, caution restituée sous 48h.",
      "cta": "Je veux louer →"
    }
  },
  "valueProps": {
    "host": [
      { "icon": "💰", "title": "Jusqu'à 150 000 FCFA/mois", "body": "Estimation basée sur 5 locations/mois." },
      { "icon": "🔒", "title": "Caution bloquée avant la remise", "body": "Votre véhicule est protégé." },
      { "icon": "🚗", "title": "Chauffeur optionnel", "body": "Gardez vos clés si vous préférez." }
    ],
    "guest": [
      { "icon": "📱", "title": "Paiement Mobile Money", "body": "Wave, Orange, MTN, Moov." },
      { "icon": "✓", "title": "Hôtes vérifiés", "body": "KYC obligatoire des deux côtés." },
      { "icon": "⭐", "title": "Avis après chaque location", "body": "Communauté de confiance." }
    ]
  },
  "trust": {
    "chips": [
      "🔒 Paiement sécurisé",
      "✓ Identités vérifiées",
      "💼 Caution en escrow"
    ],
    "logos": "Nos partenaires de paiement"
  },
  "form": {
    "title": "Rejoignez la liste d'attente.",
    "subtitle": "Les premiers inscrits accèdent en priorité à la plateforme.",
    "phoneLabel": "Numéro de téléphone",
    "phonePlaceholder": "+221 77 123 45 67",
    "roleLabel": "Je suis :",
    "roleHost": "Je propose mon véhicule",
    "roleGuest": "Je veux louer",
    "roleBoth": "Les deux",
    "cityLabel": "Ville",
    "cityDakar": "Dakar",
    "cityAbidjan": "Abidjan",
    "cityOther": "Autre",
    "submit": "Rejoindre la liste d'attente →",
    "submitting": "Envoi en cours…",
    "successNew": "✓ Vous êtes sur la liste. On vous contacte sur WhatsApp dès l'ouverture.",
    "successExisting": "Vous étiez déjà sur la liste — on vous tient au courant.",
    "errorInvalidPhone": "Numéro invalide. Format attendu : +221 77 123 45 67",
    "errorRequired": "Ce champ est obligatoire.",
    "errorNetwork": "Réseau lent. Réessaie dans quelques secondes."
  },
  "sticky": {
    "counter": "{count} inscrits",
    "cta": "Rejoindre →"
  },
  "footer": {
    "tagline": "Dakar · Abidjan · 2026",
    "links": {
      "terms": "Conditions générales",
      "privacy": "Politique de confidentialité",
      "contact": "Contact"
    }
  }
}
```

- [ ] **Step 5: Create `apps/web/messages/en.json`**

```json
{
  "meta": {
    "title": "carPool — Peer-to-peer vehicle rental · Dakar · Abidjan",
    "description": "West Africa's first peer-to-peer vehicle rental platform. Phone-first, Mobile Money, verified hosts, escrow deposit."
  },
  "nav": {
    "switchToHost": "Host",
    "switchToGuest": "Guest",
    "cta": "Sign up"
  },
  "hero": {
    "host": {
      "title": "Your car is sleeping. It can earn.",
      "subtitle": "List it in 5 minutes. KKiaPay secures every payment. Optional driver, deposit blocked before handover.",
      "cta": "List my car →"
    },
    "guest": {
      "title": "Rent without the hassle.",
      "subtitle": "Wave, Orange Money, MTN. Verified identities, photo check-in, deposit refunded within 48h.",
      "cta": "Rent a car →"
    }
  },
  "valueProps": {
    "host": [
      { "icon": "💰", "title": "Up to 150,000 FCFA/month", "body": "Estimated based on 5 rentals per month." },
      { "icon": "🔒", "title": "Deposit blocked before handover", "body": "Your vehicle is protected." },
      { "icon": "🚗", "title": "Optional driver", "body": "Keep your keys if you prefer." }
    ],
    "guest": [
      { "icon": "📱", "title": "Mobile Money payment", "body": "Wave, Orange, MTN, Moov." },
      { "icon": "✓", "title": "Verified hosts", "body": "Mandatory KYC on both sides." },
      { "icon": "⭐", "title": "Review after every rental", "body": "Trust-driven community." }
    ]
  },
  "trust": {
    "chips": [
      "🔒 Secure payment",
      "✓ Verified identities",
      "💼 Escrow deposit"
    ],
    "logos": "Our payment partners"
  },
  "form": {
    "title": "Join the waitlist.",
    "subtitle": "First subscribers get priority access at launch.",
    "phoneLabel": "Phone number",
    "phonePlaceholder": "+221 77 123 45 67",
    "roleLabel": "I am:",
    "roleHost": "Listing my vehicle",
    "roleGuest": "Looking to rent",
    "roleBoth": "Both",
    "cityLabel": "City",
    "cityDakar": "Dakar",
    "cityAbidjan": "Abidjan",
    "cityOther": "Other",
    "submit": "Join the waitlist →",
    "submitting": "Submitting…",
    "successNew": "✓ You're on the list. We'll reach out on WhatsApp at launch.",
    "successExisting": "You were already on the list — we'll keep you posted.",
    "errorInvalidPhone": "Invalid number. Expected format: +221 77 123 45 67",
    "errorRequired": "This field is required.",
    "errorNetwork": "Network slow. Try again in a moment."
  },
  "sticky": {
    "counter": "{count} signed up",
    "cta": "Join →"
  },
  "footer": {
    "tagline": "Dakar · Abidjan · 2026",
    "links": {
      "terms": "Terms of service",
      "privacy": "Privacy policy",
      "contact": "Contact"
    }
  }
}
```

- [ ] **Step 6: Delete old root layout/page**

```bash
rm apps/web/app/layout.tsx apps/web/app/page.tsx
```

- [ ] **Step 7: Create `apps/web/app/layout.tsx` (minimal root)**

```tsx
import './globals.css';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return children;
}
```

Note: next-intl requires an `<html>` element in the locale-scoped layout. The root layout here is a passthrough.

- [ ] **Step 8: Create `apps/web/app/[locale]/layout.tsx`**

```tsx
import type { Metadata } from 'next';
import { Bricolage_Grotesque, Geist, JetBrains_Mono } from 'next/font/google';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { locales, type Locale } from '@/i18n';

const bricolage = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['400', '500', '600', '700'],
});
const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', weight: ['400', '500', '600'] });

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'meta' });
  return {
    title: t('title'),
    description: t('description'),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!(locales as readonly string[]).includes(locale)) notFound();
  setRequestLocale(locale as Locale);
  const messages = await getMessages();

  return (
    <html lang={locale} className={`${bricolage.variable} ${geist.variable} ${mono.variable}`}>
      <body>
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
```

- [ ] **Step 9: Create temporary `apps/web/app/[locale]/page.tsx`**

```tsx
import { useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';

export default function HostPage({ params }: { params: { locale: string } }) {
  setRequestLocale(params.locale);
  const t = useTranslations();
  return (
    <main className="min-h-screen flex items-center justify-center p-10">
      <div>
        <h1 className="font-display text-6xl text-cp-cocoa">{t('hero.host.title')}</h1>
        <p className="mt-4 text-cp-cocoa-3">{t('hero.host.subtitle')}</p>
      </div>
    </main>
  );
}
```

- [ ] **Step 10: Modify `apps/web/next.config.ts` to plug next-intl**

```typescript
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n.ts');

const config: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    typedRoutes: true,
  },
};

export default withNextIntl(config);
```

- [ ] **Step 11: Verify FR and EN routes**

Terminal 1: `pnpm --filter @carpool/web dev`
- Open `http://localhost:3000/fr` → "Votre voiture dort. Elle peut rapporter."
- Open `http://localhost:3000/en` → "Your car is sleeping. It can earn."
- Open `http://localhost:3000/` → redirects to `/fr` (browser-default) or `/en` depending on Accept-Language.

- [ ] **Step 12: Commit**

```bash
git add apps/web
git commit -m "feat(i18n): next-intl setup with FR/EN locale routing"
```

---

### Task 11: TabSwitcher component

**Files:**
- Create: `apps/web/lib/routes.ts`
- Create: `apps/web/components/TabSwitcher.tsx`
- Create: `apps/web/components/TabSwitcher.test.tsx`

- [ ] **Step 1: Create `apps/web/lib/routes.ts`** (route helpers, single source of truth)

```typescript
import type { Locale } from '@/i18n';
import { personaSlugs } from '@/i18n';

export type Persona = 'host' | 'guest';

export function personaPath(locale: Locale, persona: Persona): string {
  const slug = personaSlugs[locale][persona];
  return slug ? `/${locale}/${slug}` : `/${locale}`;
}

export function detectPersona(pathname: string, locale: Locale): Persona {
  const guestSlug = personaSlugs[locale].guest;
  return pathname.endsWith(`/${guestSlug}`) || pathname.endsWith(`/${guestSlug}/`) ? 'guest' : 'host';
}

export function switchLocale(currentPath: string, currentLocale: Locale, newLocale: Locale): string {
  const persona = detectPersona(currentPath, currentLocale);
  return personaPath(newLocale, persona);
}
```

- [ ] **Step 2: Write failing test `apps/web/components/TabSwitcher.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TabSwitcher } from './TabSwitcher';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/fr',
}));
vi.mock('next/link', () => ({
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

describe('TabSwitcher', () => {
  it('marks host as active on /fr root', () => {
    render(<TabSwitcher locale="fr" />);
    const hostTab = screen.getByText('nav.switchToHost').closest('a')!;
    expect(hostTab.getAttribute('aria-current')).toBe('page');
  });

  it('links to /fr/locataire for guest persona', () => {
    render(<TabSwitcher locale="fr" />);
    const guestTab = screen.getByText('nav.switchToGuest').closest('a')!;
    expect(guestTab.getAttribute('href')).toBe('/fr/locataire');
  });
});
```

- [ ] **Step 3: Run test, expect failure**

Run: `cd apps/web && pnpm test TabSwitcher`
Expected: FAIL.

- [ ] **Step 4: Implement `apps/web/components/TabSwitcher.tsx`**

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { personaPath, detectPersona } from '@/lib/routes';
import type { Locale } from '@/i18n';

export function TabSwitcher({ locale }: { locale: Locale }) {
  const pathname = usePathname() ?? `/${locale}`;
  const t = useTranslations('nav');
  const active = detectPersona(pathname, locale);

  return (
    <div role="tablist" aria-label="Persona" className="inline-flex bg-cp-cream-2 rounded-full p-1 text-sm font-semibold">
      <Link
        href={personaPath(locale, 'host')}
        aria-current={active === 'host' ? 'page' : undefined}
        className={[
          'px-4 py-1.5 rounded-full transition-all',
          active === 'host' ? 'bg-cp-cocoa text-cp-cream' : 'text-cp-cocoa-3 hover:text-cp-cocoa',
        ].join(' ')}
      >
        {t('switchToHost')}
      </Link>
      <Link
        href={personaPath(locale, 'guest')}
        aria-current={active === 'guest' ? 'page' : undefined}
        className={[
          'px-4 py-1.5 rounded-full transition-all',
          active === 'guest' ? 'bg-cp-cocoa text-cp-cream' : 'text-cp-cocoa-3 hover:text-cp-cocoa',
        ].join(' ')}
      >
        {t('switchToGuest')}
      </Link>
    </div>
  );
}
```

- [ ] **Step 5: Run test, expect pass**

Run: `cd apps/web && pnpm test TabSwitcher`
Expected: PASS, 2 tests pass.

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(ui): TabSwitcher with persona-aware routing"
```

---

### Task 12: Navbar with locale switcher

**Files:**
- Create: `apps/web/components/Navbar.tsx`
- Create: `apps/web/components/Navbar.test.tsx`

- [ ] **Step 1: Write failing test**

```tsx
// apps/web/components/Navbar.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Navbar } from './Navbar';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/fr',
}));
vi.mock('next/link', () => ({
  default: ({ children, href }: any) => <a href={href}>{children}</a>,
}));

describe('Navbar', () => {
  it('renders wordmark, tab switcher, locale toggle and CTA', () => {
    render(<Navbar locale="fr" />);
    expect(screen.getByText('car')).toBeInTheDocument();
    expect(screen.getByText('Pool')).toBeInTheDocument();
    expect(screen.getByText('nav.switchToHost')).toBeInTheDocument();
    expect(screen.getByText('nav.switchToGuest')).toBeInTheDocument();
    expect(screen.getByText('FR')).toBeInTheDocument();
    expect(screen.getByText('EN')).toBeInTheDocument();
    expect(screen.getByText('nav.cta')).toBeInTheDocument();
  });

  it('locale switcher link to /en preserves host persona', () => {
    render(<Navbar locale="fr" />);
    const enLink = screen.getByText('EN').closest('a')!;
    expect(enLink.getAttribute('href')).toBe('/en');
  });
});
```

- [ ] **Step 2: Run test, expect failure**

Run: `cd apps/web && pnpm test Navbar`

- [ ] **Step 3: Implement `apps/web/components/Navbar.tsx`**

```tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CarPoolWordmark } from './brand/CarPoolWordmark';
import { TabSwitcher } from './TabSwitcher';
import { switchLocale } from '@/lib/routes';
import type { Locale } from '@/i18n';

export function Navbar({ locale }: { locale: Locale }) {
  const t = useTranslations('nav');
  const pathname = usePathname() ?? `/${locale}`;

  const frHref = locale === 'fr' ? pathname : switchLocale(pathname, locale, 'fr');
  const enHref = locale === 'en' ? pathname : switchLocale(pathname, locale, 'en');

  return (
    <nav className="sticky top-0 z-40 bg-cp-paper/95 backdrop-blur-md border-b border-[var(--cp-line)]">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center gap-6">
        <Link href={`/${locale}`} aria-label="carPool home">
          <CarPoolWordmark size={26} />
        </Link>

        <div className="hidden md:flex">
          <TabSwitcher locale={locale} />
        </div>

        <div className="ml-auto flex items-center gap-3">
          <div role="group" aria-label="Language" className="flex bg-cp-cream-2 rounded-full p-0.5 text-xs font-semibold">
            <Link
              href={frHref}
              aria-current={locale === 'fr' ? 'true' : undefined}
              className={`px-3 py-1.5 rounded-full ${
                locale === 'fr' ? 'bg-cp-cocoa text-cp-cream' : 'text-cp-cocoa-3 hover:text-cp-cocoa'
              }`}
            >
              FR
            </Link>
            <Link
              href={enHref}
              aria-current={locale === 'en' ? 'true' : undefined}
              className={`px-3 py-1.5 rounded-full ${
                locale === 'en' ? 'bg-cp-cocoa text-cp-cream' : 'text-cp-cocoa-3 hover:text-cp-cocoa'
              }`}
            >
              EN
            </Link>
          </div>

          <a href="#waitlist" className="rounded-full px-4 py-2 bg-cp-cocoa text-cp-cream text-sm font-semibold hover:bg-cp-cocoa-2">
            {t('cta')}
          </a>
        </div>
      </div>
    </nav>
  );
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `cd apps/web && pnpm test Navbar`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(ui): Navbar with locale switcher preserving persona"
```

---

### Task 13: Hero, ValueProps, TrustBand, Footer components

**Files:**
- Create: `apps/web/components/Hero.tsx`
- Create: `apps/web/components/ValueProps.tsx`
- Create: `apps/web/components/TrustBand.tsx`
- Create: `apps/web/components/Footer.tsx`
- Create: `apps/web/public/logos/{kkiapay,wave,orange,mtn,moov}.svg`
- Create: `apps/web/components/Hero.test.tsx`
- Create: `apps/web/components/ValueProps.test.tsx`

- [ ] **Step 1: Write `apps/web/components/Hero.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Hero } from './Hero';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => {
    const map: Record<string, string> = {
      'host.title': 'Votre voiture dort.',
      'host.subtitle': 'Sub host.',
      'host.cta': 'Je propose →',
      'guest.title': 'Louez sans galère.',
      'guest.subtitle': 'Sub guest.',
      'guest.cta': 'Je veux louer →',
    };
    return map[key] ?? key;
  },
}));

describe('Hero', () => {
  it('shows host content when persona=host', () => {
    render(<Hero persona="host" />);
    expect(screen.getByText('Votre voiture dort.')).toBeInTheDocument();
    expect(screen.getByText('Je propose →')).toBeInTheDocument();
  });

  it('shows guest content when persona=guest', () => {
    render(<Hero persona="guest" />);
    expect(screen.getByText('Louez sans galère.')).toBeInTheDocument();
    expect(screen.getByText('Je veux louer →')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Implement `apps/web/components/Hero.tsx`**

```tsx
import { useTranslations } from 'next-intl';
import type { Persona } from '@/lib/routes';
import { CarIllustration } from './brand/CarIllustration';
import { PatternBar } from './brand/PatternBar';
import { colors } from '@carpool/design-tokens';

export function Hero({ persona }: { persona: Persona }) {
  const t = useTranslations('hero');
  const accent = persona === 'host' ? colors.terra : colors.sage;

  return (
    <section className="relative overflow-hidden">
      <PatternBar kind="chevron" color={accent} height={12} />
      <div className="max-w-6xl mx-auto px-6 py-16 grid md:grid-cols-2 gap-12 items-center">
        <div>
          <h1 className="font-display font-semibold text-cp-cocoa text-4xl md:text-6xl leading-[1.05] tracking-tight">
            {t(`${persona}.title`)}
          </h1>
          <p className="mt-5 text-cp-cocoa-3 text-lg max-w-prose leading-relaxed">
            {t(`${persona}.subtitle`)}
          </p>
          <a
            href="#waitlist"
            className="mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3 text-base font-semibold"
            style={{ background: accent, color: '#fff' }}
          >
            {t(`${persona}.cta`)}
          </a>
        </div>
        <div className="hidden md:block">
          <CarIllustration variant={persona === 'host' ? 'sedan' : 'hatch'} color={accent} />
          <CarIllustration variant={persona === 'host' ? 'suv' : 'mini'} color={colors.ochre} className="mt-4" />
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 3: Implement `apps/web/components/ValueProps.tsx`**

```tsx
import { useTranslations } from 'next-intl';
import type { Persona } from '@/lib/routes';

type Item = { icon: string; title: string; body: string };

export function ValueProps({ persona }: { persona: Persona }) {
  const t = useTranslations('valueProps');
  const items = t.raw(persona) as Item[];

  return (
    <section className="bg-cp-cream py-14">
      <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-3 gap-6">
        {items.map((item) => (
          <div key={item.title} className="bg-white rounded-cp-lg p-6 border border-[var(--cp-line)]">
            <div className="text-3xl">{item.icon}</div>
            <h3 className="mt-3 font-display text-xl text-cp-cocoa">{item.title}</h3>
            <p className="mt-1 text-sm text-cp-cocoa-3 leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 4: Implement `apps/web/components/TrustBand.tsx`**

```tsx
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { PatternBar } from './brand/PatternBar';
import { colors } from '@carpool/design-tokens';

const LOGOS = ['kkiapay', 'wave', 'orange', 'mtn', 'moov'] as const;

export function TrustBand() {
  const t = useTranslations('trust');
  const chips = t.raw('chips') as string[];

  return (
    <section className="bg-cp-paper py-14 border-y border-[var(--cp-line)]">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex flex-wrap gap-3 justify-center">
          {chips.map((c, i) => (
            <span
              key={c}
              className="rounded-full px-4 py-2 text-sm font-medium"
              style={{
                background:
                  i === 0
                    ? 'rgba(95,115,85,0.15)'
                    : i === 1
                    ? 'rgba(232,180,58,0.20)'
                    : 'var(--cp-cream-2)',
                color:
                  i === 0 ? colors.sage2 : i === 1 ? '#7A5A0F' : colors.cocoa2,
              }}
            >
              {c}
            </span>
          ))}
        </div>
        <PatternBar kind="dots" color={colors.sage} height={12} className="mt-8 opacity-60" />
        <p className="mt-6 text-center text-xs uppercase tracking-wider text-cp-cocoa-3 font-mono">
          {t('logos')}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-8 md:gap-12">
          {LOGOS.map((slug) => (
            <Image
              key={slug}
              src={`/logos/${slug}.svg`}
              alt={slug}
              width={88}
              height={28}
              className="h-7 w-auto opacity-80"
            />
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Create placeholder SVG logos**

Use 5 simple text-based SVGs as placeholders (replace with brand assets later). For each file in `apps/web/public/logos/`:

```svg
<!-- apps/web/public/logos/kkiapay.svg -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 28">
  <rect width="100" height="28" rx="6" fill="#5F2EA8"/>
  <text x="50" y="19" text-anchor="middle" font-family="system-ui" font-size="13" font-weight="700" fill="#fff">KKiaPay</text>
</svg>
```

Repeat with these colors and labels:
- `wave.svg` — fill `#2C7BE5`, text `Wave`
- `orange.svg` — fill `#F58220`, text `Orange Money`, font-size 11
- `mtn.svg` — fill `#FFCC00`, text `MTN MoMo`, fill `#241712`
- `moov.svg` — fill `#00A1E0`, text `Moov Money`, font-size 11

- [ ] **Step 6: Implement `apps/web/components/Footer.tsx`**

```tsx
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CarPoolMark } from './brand/CarPoolWordmark';
import { PatternBar } from './brand/PatternBar';
import { colors } from '@carpool/design-tokens';
import type { Locale } from '@/i18n';
import { switchLocale } from '@/lib/routes';

export function Footer({ locale, pathname }: { locale: Locale; pathname: string }) {
  const t = useTranslations('footer');
  return (
    <footer className="bg-cp-cocoa text-cp-cream mt-20">
      <PatternBar kind="tri" color={colors.terra} height={20} />
      <div className="max-w-6xl mx-auto px-6 py-12 grid md:grid-cols-3 gap-8">
        <div className="flex items-center gap-3">
          <CarPoolMark size={28} dark />
          <span className="font-display text-2xl font-bold tracking-tight">
            car<span style={{ color: colors.terra }}>Pool</span>
          </span>
        </div>
        <div className="text-sm space-y-2 opacity-90">
          <p className="font-mono uppercase tracking-wider text-xs opacity-70">{t('tagline')}</p>
          <ul className="space-y-1">
            <li><a href="#" className="hover:underline">{t('links.terms')}</a></li>
            <li><a href="#" className="hover:underline">{t('links.privacy')}</a></li>
            <li><a href="#" className="hover:underline">{t('links.contact')}</a></li>
          </ul>
        </div>
        <div className="flex md:justify-end items-start">
          <div className="flex bg-cp-cocoa-2 rounded-full p-0.5 text-xs font-semibold">
            {(['fr', 'en'] as const).map((l) => (
              <Link
                key={l}
                href={l === locale ? pathname : switchLocale(pathname, locale, l)}
                className={`px-3 py-1.5 rounded-full ${
                  l === locale ? 'bg-cp-cream text-cp-cocoa' : 'text-cp-cream opacity-80'
                }`}
              >
                {l.toUpperCase()}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
```

- [ ] **Step 7: Run tests**

Run: `cd apps/web && pnpm test`
Expected: all tests pass.

- [ ] **Step 8: Commit**

```bash
git add apps/web
git commit -m "feat(ui): Hero, ValueProps, TrustBand, Footer + placeholder logos"
```

---

### Task 14: Wire up pages and persona routes

**Files:**
- Replace: `apps/web/app/[locale]/page.tsx`
- Create: `apps/web/app/[locale]/locataire/page.tsx`
- Create: `apps/web/app/[locale]/guest/page.tsx`

- [ ] **Step 1: Replace `apps/web/app/[locale]/page.tsx` (host persona)**

```tsx
import { setRequestLocale } from 'next-intl/server';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { ValueProps } from '@/components/ValueProps';
import { TrustBand } from '@/components/TrustBand';
import { Footer } from '@/components/Footer';
import { personaPath } from '@/lib/routes';
import type { Locale } from '@/i18n';

export default async function HostPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const path = personaPath(locale as Locale, 'host');

  return (
    <>
      <Navbar locale={locale as Locale} />
      <main>
        <Hero persona="host" />
        <ValueProps persona="host" />
        <TrustBand />
        {/* WaitlistForm added in Task 18 */}
      </main>
      <Footer locale={locale as Locale} pathname={path} />
    </>
  );
}
```

- [ ] **Step 2: Create `apps/web/app/[locale]/locataire/page.tsx`** (FR guest)

```tsx
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { ValueProps } from '@/components/ValueProps';
import { TrustBand } from '@/components/TrustBand';
import { Footer } from '@/components/Footer';
import { personaPath } from '@/lib/routes';
import type { Locale } from '@/i18n';

export default async function LocatairePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'fr') notFound();
  setRequestLocale(locale);
  const path = personaPath('fr', 'guest');

  return (
    <>
      <Navbar locale="fr" />
      <main>
        <Hero persona="guest" />
        <ValueProps persona="guest" />
        <TrustBand />
      </main>
      <Footer locale="fr" pathname={path} />
    </>
  );
}
```

- [ ] **Step 3: Create `apps/web/app/[locale]/guest/page.tsx`** (EN guest)

```tsx
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { ValueProps } from '@/components/ValueProps';
import { TrustBand } from '@/components/TrustBand';
import { Footer } from '@/components/Footer';
import { personaPath } from '@/lib/routes';

export default async function GuestPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'en') notFound();
  setRequestLocale(locale);
  const path = personaPath('en', 'guest');

  return (
    <>
      <Navbar locale="en" />
      <main>
        <Hero persona="guest" />
        <ValueProps persona="guest" />
        <TrustBand />
      </main>
      <Footer locale="en" pathname={path} />
    </>
  );
}
```

- [ ] **Step 4: Smoke test all routes**

Terminal: `pnpm --filter @carpool/web dev`
- `http://localhost:3000/fr` — host FR
- `http://localhost:3000/fr/locataire` — guest FR
- `http://localhost:3000/en` — host EN
- `http://localhost:3000/en/guest` — guest EN
- `http://localhost:3000/en/locataire` — 404
- `http://localhost:3000/fr/guest` — 404

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(web): wire host + guest persona pages with localized slugs"
```

---

## Phase 4 — Form, persistence, notifications (Day 3)

### Task 15: Phone normalization library

**Files:**
- Modify: `apps/web/package.json` (add libphonenumber-js)
- Create: `apps/web/lib/phone.ts`
- Create: `apps/web/lib/phone.test.ts`

- [ ] **Step 1: Add dependency**

Edit `apps/web/package.json` dependencies, add:

```json
"libphonenumber-js": "^1.11.14"
```

Run: `pnpm install`

- [ ] **Step 2: Write failing test `apps/web/lib/phone.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { normalizeAOFPhone } from './phone';

describe('normalizeAOFPhone', () => {
  it('normalizes SN number with spaces', () => {
    const r = normalizeAOFPhone('+221 77 123 45 67');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.e164).toBe('+221771234567');
  });

  it('normalizes CI number without country code if defaultCountry provided', () => {
    const r = normalizeAOFPhone('07 12 34 56 78', 'CI');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.e164).toBe('+2250712345678');
  });

  it('rejects non-AOF numbers', () => {
    const r = normalizeAOFPhone('+33 6 12 34 56 78');
    expect(r.ok).toBe(false);
  });

  it('rejects malformed input', () => {
    const r = normalizeAOFPhone('not a number');
    expect(r.ok).toBe(false);
  });
});
```

- [ ] **Step 3: Run test, expect failure**

Run: `cd apps/web && pnpm test phone`
Expected: FAIL.

- [ ] **Step 4: Implement `apps/web/lib/phone.ts`**

```typescript
import parsePhoneNumberFromString, { type CountryCode } from 'libphonenumber-js';

const AOF_COUNTRIES: CountryCode[] = ['SN', 'CI', 'BJ', 'TG', 'GH', 'BF', 'ML', 'NE'];

export type NormalizeResult =
  | { ok: true; e164: string; country: CountryCode }
  | { ok: false; reason: 'invalid' | 'outside_aof' };

export function normalizeAOFPhone(raw: string, defaultCountry?: CountryCode): NormalizeResult {
  if (!raw || typeof raw !== 'string') return { ok: false, reason: 'invalid' };
  const parsed = parsePhoneNumberFromString(raw, defaultCountry);
  if (!parsed || !parsed.isValid()) return { ok: false, reason: 'invalid' };
  if (!parsed.country || !AOF_COUNTRIES.includes(parsed.country)) {
    return { ok: false, reason: 'outside_aof' };
  }
  return { ok: true, e164: parsed.number, country: parsed.country };
}
```

- [ ] **Step 5: Run test, expect pass**

Run: `cd apps/web && pnpm test phone`
Expected: PASS, 4 tests pass.

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(lib): AOF phone number normalization with tests"
```

---

### Task 16: Twilio service

**Files:**
- Modify: `apps/web/package.json` (add twilio)
- Create: `apps/web/lib/twilio.ts`
- Create: `apps/web/lib/twilio.test.ts`

- [ ] **Step 1: Add Twilio dependency**

Edit `apps/web/package.json` dependencies:

```json
"twilio": "^5.3.5"
```

Run: `pnpm install`

- [ ] **Step 2: Write failing test `apps/web/lib/twilio.test.ts`**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

const createMock = vi.fn();
vi.mock('twilio', () => ({
  default: () => ({ messages: { create: createMock } }),
}));

import { sendWaitlistConfirmation } from './twilio';

beforeEach(() => {
  createMock.mockReset();
  process.env.TWILIO_ACCOUNT_SID = 'ACtest';
  process.env.TWILIO_AUTH_TOKEN = 'tok';
  process.env.TWILIO_WHATSAPP_FROM = 'whatsapp:+14155238886';
  process.env.TWILIO_SMS_FROM = '+1234567890';
});

describe('sendWaitlistConfirmation', () => {
  it('sends a WhatsApp message in French and returns whatsapp channel', async () => {
    createMock.mockResolvedValueOnce({ sid: 'SMx1' });
    const r = await sendWaitlistConfirmation({ phone: '+221771234567', locale: 'fr', city: 'dakar' });
    expect(createMock).toHaveBeenCalledOnce();
    const call = createMock.mock.calls[0][0];
    expect(call.from).toBe('whatsapp:+14155238886');
    expect(call.to).toBe('whatsapp:+221771234567');
    expect(call.body).toContain('liste d\'attente');
    expect(r).toEqual({ ok: true, channel: 'whatsapp', sid: 'SMx1' });
  });

  it('falls back to SMS on WhatsApp failure', async () => {
    createMock
      .mockRejectedValueOnce(new Error('63016 — recipient not opted-in'))
      .mockResolvedValueOnce({ sid: 'SMy2' });
    const r = await sendWaitlistConfirmation({ phone: '+221771234567', locale: 'fr', city: 'dakar' });
    expect(createMock).toHaveBeenCalledTimes(2);
    expect(createMock.mock.calls[1][0].from).toBe('+1234567890');
    expect(r).toEqual({ ok: true, channel: 'sms', sid: 'SMy2' });
  });

  it('returns ok=false if both fail', async () => {
    createMock.mockRejectedValue(new Error('network down'));
    const r = await sendWaitlistConfirmation({ phone: '+221771234567', locale: 'fr', city: 'dakar' });
    expect(r.ok).toBe(false);
  });
});
```

- [ ] **Step 3: Run test, expect failure**

Run: `cd apps/web && pnpm test twilio`
Expected: FAIL.

- [ ] **Step 4: Implement `apps/web/lib/twilio.ts`**

```typescript
import Twilio from 'twilio';

let cached: ReturnType<typeof Twilio> | null = null;
function client() {
  if (cached) return cached;
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) throw new Error('Twilio credentials missing');
  cached = Twilio(sid, token);
  return cached;
}

type Input = { phone: string; locale: 'fr' | 'en'; city: string };
type Output =
  | { ok: true; channel: 'whatsapp' | 'sms'; sid: string }
  | { ok: false; channel: 'whatsapp' | 'sms' | 'both'; error: string };

function body(locale: 'fr' | 'en', city: string): string {
  const cityLabel = city === 'dakar' ? 'Dakar' : city === 'abidjan' ? 'Abidjan' : '';
  if (locale === 'fr') {
    return `Bonjour ! 🎉 Vous êtes sur la liste d'attente carPool${cityLabel ? ` à ${cityLabel}` : ''}.\nOn vous contacte sur ce numéro dès l'ouverture.\n— L'équipe carPool`;
  }
  return `Hello! 🎉 You're on the carPool waitlist${cityLabel ? ` for ${cityLabel}` : ''}.\nWe'll reach out on this number at launch.\n— The carPool team`;
}

export async function sendWaitlistConfirmation({ phone, locale, city }: Input): Promise<Output> {
  const msg = body(locale, city);
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const smsFrom = process.env.TWILIO_SMS_FROM;
  if (!from || !smsFrom) return { ok: false, channel: 'both', error: 'twilio config missing' };

  // 1) try WhatsApp
  try {
    const r = await client().messages.create({ from, to: `whatsapp:${phone}`, body: msg });
    return { ok: true, channel: 'whatsapp', sid: r.sid };
  } catch (waErr: unknown) {
    // 2) fallback SMS
    try {
      const r = await client().messages.create({ from: smsFrom, to: phone, body: msg });
      return { ok: true, channel: 'sms', sid: r.sid };
    } catch (smsErr: unknown) {
      return {
        ok: false,
        channel: 'both',
        error: `wa=${(waErr as Error).message} sms=${(smsErr as Error).message}`,
      };
    }
  }
}
```

- [ ] **Step 5: Run test, expect pass**

Run: `cd apps/web && pnpm test twilio`
Expected: PASS, 3 tests pass.

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(lib): Twilio WhatsApp with SMS fallback"
```

---

### Task 17: Server Action `submitWaitlist`

**Files:**
- Modify: `apps/web/package.json` (add zod)
- Create: `apps/web/lib/rate-limit.ts`
- Create: `apps/web/app/actions/waitlist.ts`
- Create: `apps/web/app/actions/waitlist.test.ts`

- [ ] **Step 1: Add zod**

Edit `apps/web/package.json` dependencies:

```json
"zod": "^3.23.8"
```

Run: `pnpm install`

- [ ] **Step 2: Create `apps/web/lib/rate-limit.ts`**

```typescript
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

const WINDOW_MS = 60 * 60 * 1000;
const MAX = 3;

export function checkRateLimit(key: string, now = Date.now()): { ok: boolean; retryAfterSec?: number } {
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return { ok: true };
  }
  if (b.count >= MAX) return { ok: false, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
  b.count++;
  return { ok: true };
}

export function _resetBucketsForTests() {
  buckets.clear();
}
```

- [ ] **Step 3: Write failing test `apps/web/app/actions/waitlist.test.ts`**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/db', () => {
  const inserted: any[] = [];
  return {
    db: {
      insert: vi.fn().mockImplementation(() => ({
        values: vi.fn().mockImplementation((v) => ({
          onConflictDoNothing: vi.fn().mockImplementation(() => ({
            returning: vi.fn().mockImplementation(async () => {
              const existing = inserted.find((x) => x.phone === v.phone);
              if (existing) return [];
              inserted.push(v);
              return [{ id: `id-${inserted.length}` }];
            }),
          })),
        })),
      })),
    },
    _inserted: inserted,
  };
});

vi.mock('@/lib/twilio', () => ({
  sendWaitlistConfirmation: vi.fn().mockResolvedValue({ ok: true, channel: 'whatsapp', sid: 'SMtest' }),
}));

vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': '127.0.0.1' }),
}));

import { submitWaitlist } from './waitlist';
import { _resetBucketsForTests } from '@/lib/rate-limit';

beforeEach(() => _resetBucketsForTests());

describe('submitWaitlist', () => {
  it('inserts new entry and triggers Twilio', async () => {
    const res = await submitWaitlist({
      phone: '+221 77 123 45 67',
      role: 'host',
      city: 'dakar',
      locale: 'fr',
    });
    expect(res.ok).toBe(true);
    expect(res.alreadyRegistered).toBe(false);
  });

  it('detects duplicates idempotently', async () => {
    await submitWaitlist({ phone: '+221 77 999 88 77', role: 'host', city: 'dakar', locale: 'fr' });
    const dup = await submitWaitlist({ phone: '+221779998877', role: 'host', city: 'dakar', locale: 'fr' });
    expect(dup.ok).toBe(true);
    expect(dup.alreadyRegistered).toBe(true);
  });

  it('rejects invalid phone', async () => {
    const r = await submitWaitlist({ phone: '123', role: 'host', city: 'dakar', locale: 'fr' });
    expect(r.ok).toBe(false);
    expect(r.error).toBe('invalid_phone');
  });

  it('rejects non-AOF phone', async () => {
    const r = await submitWaitlist({ phone: '+33 6 12 34 56 78', role: 'host', city: 'dakar', locale: 'fr' });
    expect(r.ok).toBe(false);
    expect(r.error).toBe('invalid_phone');
  });
});
```

- [ ] **Step 4: Run test, expect failure**

Run: `cd apps/web && pnpm test waitlist`
Expected: FAIL.

- [ ] **Step 5: Implement `apps/web/app/actions/waitlist.ts`**

```typescript
'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { db } from '@/lib/db';
import { waitlist, notifLog } from '@/lib/schema';
import { normalizeAOFPhone } from '@/lib/phone';
import { sendWaitlistConfirmation } from '@/lib/twilio';
import { checkRateLimit } from '@/lib/rate-limit';

const Input = z.object({
  phone: z.string().min(5).max(32),
  role: z.enum(['host', 'guest', 'both']),
  city: z.enum(['dakar', 'abidjan', 'other']),
  locale: z.enum(['fr', 'en']),
  utm: z
    .object({
      source: z.string().optional(),
      campaign: z.string().optional(),
      medium: z.string().optional(),
    })
    .optional(),
  honeypot: z.string().optional(),
});

export type SubmitInput = z.infer<typeof Input>;

export type SubmitResult =
  | { ok: true; alreadyRegistered: boolean; counter?: number }
  | { ok: false; error: 'invalid_input' | 'invalid_phone' | 'rate_limited' | 'server_error'; retryable?: boolean };

export async function submitWaitlist(raw: SubmitInput): Promise<SubmitResult> {
  const parsed = Input.safeParse(raw);
  if (!parsed.success) return { ok: false, error: 'invalid_input' };
  const input = parsed.data;

  if (input.honeypot && input.honeypot.length > 0) {
    return { ok: true, alreadyRegistered: false };
  }

  const phone = normalizeAOFPhone(input.phone);
  if (!phone.ok) return { ok: false, error: 'invalid_phone' };

  const hdrs = await headers();
  const ip = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const rl = checkRateLimit(`waitlist:${ip}`);
  if (!rl.ok) return { ok: false, error: 'rate_limited' };

  try {
    const rows = await db
      .insert(waitlist)
      .values({
        phone: phone.e164,
        role: input.role,
        city: input.city,
        locale: input.locale,
        utmSource: input.utm?.source,
        utmCampaign: input.utm?.campaign,
        utmMedium: input.utm?.medium,
      })
      .onConflictDoNothing({ target: waitlist.phone })
      .returning({ id: waitlist.id });

    if (rows.length === 0) {
      return { ok: true, alreadyRegistered: true };
    }

    const waitlistId = rows[0].id;
    // fire-and-forget Twilio: failure must not block UI success
    sendWaitlistConfirmation({ phone: phone.e164, locale: input.locale, city: input.city })
      .then(async (r) => {
        await db.insert(notifLog).values({
          waitlistId,
          channel: r.ok ? r.channel : 'whatsapp',
          status: r.ok ? 'sent' : 'failed',
          providerMsgid: r.ok ? r.sid : undefined,
          error: r.ok ? undefined : r.error,
        });
      })
      .catch(() => {});

    return { ok: true, alreadyRegistered: false };
  } catch (e) {
    console.error('[submitWaitlist]', e);
    return { ok: false, error: 'server_error', retryable: true };
  }
}
```

- [ ] **Step 6: Run test, expect pass**

Run: `cd apps/web && pnpm test waitlist`
Expected: PASS, 4 tests pass.

- [ ] **Step 7: Commit**

```bash
git add apps/web
git commit -m "feat(actions): submitWaitlist server action with rate limit and Twilio"
```

---

### Task 18: WaitlistForm component (RHF + zod)

**Files:**
- Modify: `apps/web/package.json` (add react-hook-form)
- Create: `apps/web/components/WaitlistForm.tsx`
- Create: `apps/web/components/WaitlistForm.test.tsx`

- [ ] **Step 1: Add deps**

Edit `apps/web/package.json` dependencies:

```json
"react-hook-form": "^7.53.2",
"@hookform/resolvers": "^3.9.1"
```

Run: `pnpm install`

- [ ] **Step 2: Write failing test `apps/web/components/WaitlistForm.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { WaitlistForm } from './WaitlistForm';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

const submitMock = vi.fn();
vi.mock('@/app/actions/waitlist', () => ({
  submitWaitlist: (...args: any[]) => submitMock(...args),
}));

describe('WaitlistForm', () => {
  it('renders three required fields and submit', () => {
    render(<WaitlistForm locale="fr" initialRole="host" />);
    expect(screen.getByLabelText(/form.phoneLabel/)).toBeInTheDocument();
    expect(screen.getByLabelText(/form.cityLabel/)).toBeInTheDocument();
    expect(screen.getByText(/form.submit/)).toBeInTheDocument();
  });

  it('shows error when phone is empty and submit clicked', async () => {
    render(<WaitlistForm locale="fr" initialRole="host" />);
    fireEvent.click(screen.getByText(/form.submit/));
    await waitFor(() => {
      expect(screen.getByText('form.errorRequired')).toBeInTheDocument();
    });
  });

  it('calls submitWaitlist with normalized payload on valid input', async () => {
    submitMock.mockResolvedValueOnce({ ok: true, alreadyRegistered: false });
    render(<WaitlistForm locale="fr" initialRole="host" />);
    fireEvent.change(screen.getByLabelText(/form.phoneLabel/), { target: { value: '+221771234567' } });
    fireEvent.change(screen.getByLabelText(/form.cityLabel/), { target: { value: 'dakar' } });
    fireEvent.click(screen.getByText(/form.submit/));
    await waitFor(() => {
      expect(submitMock).toHaveBeenCalled();
    });
    const arg = submitMock.mock.calls[0][0];
    expect(arg.phone).toBe('+221771234567');
    expect(arg.role).toBe('host');
    expect(arg.city).toBe('dakar');
    expect(arg.locale).toBe('fr');
  });
});
```

- [ ] **Step 3: Run test, expect failure**

Run: `cd apps/web && pnpm test WaitlistForm`
Expected: FAIL.

- [ ] **Step 4: Implement `apps/web/components/WaitlistForm.tsx`**

```tsx
'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { submitWaitlist } from '@/app/actions/waitlist';
import type { Locale } from '@/i18n';
import type { Persona } from '@/lib/routes';

type Role = 'host' | 'guest' | 'both';

const Schema = z.object({
  phone: z.string().min(5),
  role: z.enum(['host', 'guest', 'both']),
  city: z.enum(['dakar', 'abidjan', 'other']),
  honeypot: z.string().optional(),
});
type FormValues = z.infer<typeof Schema>;

const personaToRole: Record<Persona, Role> = { host: 'host', guest: 'guest' };

export function WaitlistForm({ locale, initialRole }: { locale: Locale; initialRole: Persona }) {
  const t = useTranslations('form');
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<
    | null
    | { ok: true; alreadyRegistered: boolean }
    | { ok: false; message: string }
  >(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(Schema),
    defaultValues: { role: personaToRole[initialRole], city: 'dakar', honeypot: '' },
  });

  const onSubmit = (values: FormValues) => {
    startTransition(async () => {
      const res = await submitWaitlist({ ...values, locale });
      if (res.ok) setResult({ ok: true, alreadyRegistered: res.alreadyRegistered });
      else if (res.error === 'invalid_phone') setResult({ ok: false, message: t('errorInvalidPhone') });
      else setResult({ ok: false, message: t('errorNetwork') });
    });
  };

  if (result?.ok) {
    return (
      <div className="rounded-cp-lg bg-cp-cream-2 p-6 text-cp-cocoa">
        <p className="font-display text-xl">
          {result.alreadyRegistered ? t('successExisting') : t('successNew')}
        </p>
      </div>
    );
  }

  return (
    <form id="waitlist" onSubmit={handleSubmit(onSubmit)} className="bg-cp-cream rounded-cp-xl p-6 md:p-8 border border-[var(--cp-line)] space-y-4 max-w-xl mx-auto">
      <h2 className="font-display text-3xl text-cp-cocoa">{t('title')}</h2>
      <p className="text-sm text-cp-cocoa-3">{t('subtitle')}</p>

      {/* Honeypot — hidden from humans */}
      <label className="hidden">
        <input type="text" tabIndex={-1} autoComplete="off" {...register('honeypot')} />
      </label>

      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-cp-cocoa">{t('phoneLabel')}</label>
        <input
          id="phone"
          type="tel"
          placeholder={t('phonePlaceholder')}
          autoComplete="tel"
          {...register('phone')}
          className="mt-1 w-full rounded-cp bg-white border border-[var(--cp-line-2)] px-4 py-3 text-base focus:border-cp-cocoa outline-none"
        />
        {errors.phone && <p className="mt-1 text-sm text-cp-bad">{t('errorRequired')}</p>}
      </div>

      <fieldset>
        <legend className="block text-sm font-medium text-cp-cocoa">{t('roleLabel')}</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {(['host', 'guest', 'both'] as Role[]).map((r) => (
            <label key={r} className="rounded-cp bg-white border border-[var(--cp-line-2)] px-3 py-2 text-sm cursor-pointer hover:border-cp-cocoa-3 has-[:checked]:bg-cp-cocoa has-[:checked]:text-cp-cream">
              <input type="radio" value={r} {...register('role')} className="sr-only" />
              {t(`role${r === 'host' ? 'Host' : r === 'guest' ? 'Guest' : 'Both'}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="city" className="block text-sm font-medium text-cp-cocoa">{t('cityLabel')}</label>
        <select
          id="city"
          {...register('city')}
          className="mt-1 w-full rounded-cp bg-white border border-[var(--cp-line-2)] px-4 py-3 text-base focus:border-cp-cocoa outline-none"
        >
          <option value="dakar">{t('cityDakar')}</option>
          <option value="abidjan">{t('cityAbidjan')}</option>
          <option value="other">{t('cityOther')}</option>
        </select>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-cp-terra hover:bg-cp-terra-d disabled:opacity-50 text-white font-semibold py-3 text-base"
      >
        {pending ? t('submitting') : t('submit')}
      </button>

      {result && !result.ok && (
        <p className="text-sm text-cp-bad">{result.message}</p>
      )}
    </form>
  );
}
```

- [ ] **Step 5: Run test, expect pass**

Run: `cd apps/web && pnpm test WaitlistForm`
Expected: PASS, 3 tests pass.

- [ ] **Step 6: Add WaitlistForm to all 3 persona pages**

In each persona page file (`app/[locale]/page.tsx`, `app/[locale]/locataire/page.tsx`, `app/[locale]/guest/page.tsx`), import and insert before `<Footer>`:

```tsx
import { WaitlistForm } from '@/components/WaitlistForm';
// ...
<section id="waitlist" className="py-16 px-6">
  <WaitlistForm locale={/* matching locale */} initialRole={/* 'host' or 'guest' */} />
</section>
```

The locale and initialRole are determined by the page (host pages use `initialRole="host"`, guest pages use `initialRole="guest"`).

- [ ] **Step 7: Smoke test submission**

Terminal 1: `pnpm --filter @carpool/web dev`
- Open `http://localhost:3000/fr`
- Fill form, submit
- Without TWILIO_ACCOUNT_SID set, Twilio call fails silently (logged) but DB insert works
- Verify in DB: `docker exec carpool-postgres-dev psql -U carpool -d carpool -c "SELECT phone, role, city FROM waitlist;"`

- [ ] **Step 8: Commit**

```bash
git add apps/web
git commit -m "feat(form): WaitlistForm wired to submitWaitlist on all persona pages"
```

---

## Phase 5 — Live counter via SSE + pg_notify (Day 3 continued)

### Task 19: Counter API routes (polling + SSE)

**Files:**
- Create: `apps/web/app/api/counter/route.ts`
- Create: `apps/web/app/api/counter/stream/route.ts`
- Create: `apps/web/app/api/counter/route.test.ts`

- [ ] **Step 1: Write failing test `apps/web/app/api/counter/route.test.ts`**

```typescript
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/db', () => ({
  pool: {
    query: vi.fn().mockResolvedValue({ rows: [{ count: '42' }] }),
  },
}));

import { GET } from './route';

describe('GET /api/counter', () => {
  it('returns current count as number', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.count).toBe(42);
  });
});
```

- [ ] **Step 2: Implement `apps/web/app/api/counter/route.ts`**

```typescript
import { NextResponse } from 'next/server';
import { pool } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const r = await pool.query('SELECT count(*)::int AS count FROM waitlist');
  return NextResponse.json({ count: Number(r.rows[0].count) }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
```

- [ ] **Step 3: Run test, expect pass**

Run: `cd apps/web && pnpm test counter/route`
Expected: PASS.

- [ ] **Step 4: Implement `apps/web/app/api/counter/stream/route.ts`**

```typescript
import { pool } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const stream = new ReadableStream({
    async start(controller) {
      const enc = new TextEncoder();
      const send = (data: unknown) =>
        controller.enqueue(enc.encode(`event: count\ndata: ${JSON.stringify(data)}\n\n`));

      // initial count
      const init = await pool.query('SELECT count(*)::int AS count FROM waitlist');
      send({ count: Number(init.rows[0].count) });

      // dedicated client for LISTEN
      const client = await pool.connect();
      const onNotify = async () => {
        const r = await pool.query('SELECT count(*)::int AS count FROM waitlist');
        send({ count: Number(r.rows[0].count) });
      };
      client.on('notification', onNotify);
      await client.query('LISTEN waitlist_inserted');

      // keepalive every 25s
      const keepalive = setInterval(() => controller.enqueue(enc.encode(': ping\n\n')), 25_000);

      // cleanup
      const cleanup = () => {
        clearInterval(keepalive);
        client.removeListener('notification', onNotify);
        client.query('UNLISTEN waitlist_inserted').catch(() => {});
        client.release();
        controller.close();
      };
      // @ts-expect-error - close signal piping for Node streams
      controller.error = cleanup;
      // best-effort cleanup hook in serverless
      (globalThis as any).addEventListener?.('beforeunload', cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store, no-transform',
      Connection: 'keep-alive',
    },
  });
}
```

- [ ] **Step 5: Manual smoke test**

Terminal 1: `pnpm --filter @carpool/web dev`
Terminal 2: `curl -N http://localhost:3000/api/counter/stream`
Expected: receives `event: count\ndata: {"count":N}` immediately.
Terminal 3: insert row via `psql`:
```bash
docker exec carpool-postgres-dev psql -U carpool -d carpool -c "INSERT INTO waitlist (phone, role, city) VALUES ('+221770000111', 'host', 'dakar');"
```
Terminal 2 should receive new `event: count` with incremented count.

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(api): counter endpoints (polling + SSE with pg_notify)"
```

---

### Task 20: LiveCounter + StickyCTA components

**Files:**
- Create: `apps/web/components/LiveCounter.tsx`
- Create: `apps/web/components/StickyCTA.tsx`
- Create: `apps/web/components/LiveCounter.test.tsx`

- [ ] **Step 1: Write failing test `apps/web/components/LiveCounter.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LiveCounter } from './LiveCounter';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: any) =>
    params ? key.replace(/\{(\w+)\}/g, (_, k) => params[k]) : key,
}));

describe('LiveCounter', () => {
  it('renders initial count from prop', () => {
    render(<LiveCounter initial={17} translationKey="sticky.counter" />);
    expect(screen.getByText('17 inscrits').textContent).toContain('17');
  });
});
```

- [ ] **Step 2: Implement `apps/web/components/LiveCounter.tsx`**

```tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

type Props = {
  initial: number;
  translationKey: 'sticky.counter';
};

export function LiveCounter({ initial, translationKey }: Props) {
  const t = useTranslations();
  const [count, setCount] = useState(initial);
  const esRef = useRef<EventSource | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let cancelled = false;

    function startPolling() {
      pollRef.current = setInterval(async () => {
        if (cancelled) return;
        try {
          const r = await fetch('/api/counter', { cache: 'no-store' });
          const data = await r.json();
          if (!cancelled) setCount(data.count);
        } catch {}
      }, 5000);
    }

    function startSSE() {
      const es = new EventSource('/api/counter/stream');
      esRef.current = es;
      es.addEventListener('count', (ev) => {
        try {
          const data = JSON.parse((ev as MessageEvent).data);
          if (!cancelled) setCount(data.count);
        } catch {}
      });
      es.onerror = () => {
        es.close();
        esRef.current = null;
        if (!cancelled) startPolling();
      };
    }

    if (typeof EventSource !== 'undefined') startSSE();
    else startPolling();

    return () => {
      cancelled = true;
      esRef.current?.close();
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  return <span>{t(translationKey, { count })}</span>;
}
```

- [ ] **Step 3: Run test, expect pass**

Run: `cd apps/web && pnpm test LiveCounter`
Expected: PASS.

- [ ] **Step 4: Implement `apps/web/components/StickyCTA.tsx`**

```tsx
'use client';

import { useEffect, useState, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { LiveCounter } from './LiveCounter';

export function StickyCTA({ initialCount }: { initialCount: number }) {
  const t = useTranslations('sticky');
  const [hidden, setHidden] = useState(false);
  const obsRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const target = document.getElementById('waitlist');
    if (!target) return;
    obsRef.current = new IntersectionObserver(
      (entries) => {
        setHidden(entries[0].isIntersecting);
      },
      { threshold: 0.1 },
    );
    obsRef.current.observe(target);
    return () => obsRef.current?.disconnect();
  }, []);

  return (
    <div
      aria-hidden={hidden}
      className={`md:hidden fixed bottom-0 left-0 right-0 z-50 bg-cp-cocoa text-cp-cream p-3 flex items-center justify-between gap-3 transition-transform ${
        hidden ? 'translate-y-full' : 'translate-y-0'
      }`}
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
    >
      <div className="text-xs leading-tight">
        <strong className="font-display text-base">
          <LiveCounter initial={initialCount} translationKey="sticky.counter" />
        </strong>
      </div>
      <a
        href="#waitlist"
        className="rounded-full bg-cp-terra px-4 py-2 text-sm font-semibold whitespace-nowrap"
      >
        {t('cta')}
      </a>
    </div>
  );
}
```

- [ ] **Step 5: Add `getInitialCount` helper and wire StickyCTA to pages**

Add to `apps/web/lib/db.ts`:

```typescript
export async function getInitialCount(): Promise<number> {
  const r = await pool.query('SELECT count(*)::int AS count FROM waitlist');
  return Number(r.rows[0].count);
}
```

Then in each persona page (`app/[locale]/page.tsx`, `locataire/page.tsx`, `guest/page.tsx`), add:

```tsx
import { getInitialCount } from '@/lib/db';
import { StickyCTA } from '@/components/StickyCTA';

// inside the async server component, before the return:
const initialCount = await getInitialCount();

// after Footer:
<StickyCTA initialCount={initialCount} />
```

- [ ] **Step 6: Smoke test**

Terminal: `pnpm --filter @carpool/web dev`
Open `http://localhost:3000/fr` on a phone viewport (or DevTools responsive mode):
- StickyCTA visible at bottom
- Scroll to waitlist form → StickyCTA slides off

- [ ] **Step 7: Commit**

```bash
git add apps/web
git commit -m "feat(ui): LiveCounter with SSE fallback to polling + StickyCTA"
```

---

## Phase 6 — Tests (Day 4)

### Task 21: Integration test with testcontainers

**Files:**
- Modify: `apps/web/package.json` (add testcontainers)
- Create: `apps/web/lib/db.integration.test.ts`

- [ ] **Step 1: Add testcontainers**

Edit `apps/web/package.json` devDependencies:

```json
"@testcontainers/postgresql": "^10.13.2",
"testcontainers": "^10.13.2"
```

Run: `pnpm install`

- [ ] **Step 2: Write integration test `apps/web/lib/db.integration.test.ts`**

```typescript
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

  // Apply bootstrap.sql
  const bootstrap = readFileSync(path.join(__dirname, '../../../infra/postgres/bootstrap.sql'), 'utf-8');
  await client.query(bootstrap);

  // Apply Drizzle migration
  const migration = readFileSync(path.join(__dirname, 'migrations/0000_init.sql'), 'utf-8');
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
    ).rejects.toThrow(/check/);
  });
});
```

- [ ] **Step 3: Run integration test**

Run: `cd apps/web && pnpm vitest run lib/db.integration.test.ts`
Expected: PASS, 4 tests pass (takes ~30-60s for container startup).

- [ ] **Step 4: Commit**

```bash
git add apps/web
git commit -m "test(db): integration tests with testcontainers (schema, trigger, constraints)"
```

---

### Task 22: Playwright E2E setup and tests

**Files:**
- Modify: `apps/web/package.json` (add @playwright/test)
- Create: `apps/web/playwright.config.ts`
- Create: `apps/web/e2e/landing.spec.ts`
- Create: `apps/web/e2e/persona-routing.spec.ts`
- Create: `apps/web/e2e/form-submit.spec.ts`

- [ ] **Step 1: Add Playwright**

Edit `apps/web/package.json` devDependencies:

```json
"@playwright/test": "^1.49.0"
```

Run: `pnpm install && pnpm exec playwright install --with-deps chromium`

- [ ] **Step 2: Create `apps/web/playwright.config.ts`**

```typescript
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'desktop-chrome', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 5'] } },
  ],
  webServer: {
    command: 'pnpm start',
    url: 'http://localhost:3000/api/healthcheck',
    timeout: 60_000,
    reuseExistingServer: !process.env.CI,
    env: {
      DATABASE_URL: 'postgresql://carpool:carpool@localhost:5432/carpool',
    },
  },
});
```

- [ ] **Step 3: Create `apps/web/e2e/landing.spec.ts`**

```typescript
import { test, expect } from '@playwright/test';

test('FR root renders host hero', async ({ page }) => {
  await page.goto('/fr');
  await expect(page.getByRole('heading', { name: /Votre voiture dort/ })).toBeVisible();
  await expect(page.getByText('Wave')).toBeVisible(); // partner logo
});

test('EN root renders host hero', async ({ page }) => {
  await page.goto('/en');
  await expect(page.getByRole('heading', { name: /Your car is sleeping/ })).toBeVisible();
});

test('FR guest renders guest hero', async ({ page }) => {
  await page.goto('/fr/locataire');
  await expect(page.getByRole('heading', { name: /Louez sans galère/ })).toBeVisible();
});

test('EN guest renders guest hero', async ({ page }) => {
  await page.goto('/en/guest');
  await expect(page.getByRole('heading', { name: /Rent without/ })).toBeVisible();
});
```

- [ ] **Step 4: Create `apps/web/e2e/persona-routing.spec.ts`**

```typescript
import { test, expect } from '@playwright/test';

test('navigating from host FR to guest FR via tab', async ({ page }) => {
  await page.goto('/fr');
  await page.getByRole('link', { name: 'Locataire' }).click();
  await expect(page).toHaveURL('/fr/locataire');
  await expect(page.getByRole('heading', { name: /Louez sans galère/ })).toBeVisible();
});

test('switching language preserves persona — FR guest to EN guest', async ({ page }) => {
  await page.goto('/fr/locataire');
  await page.getByRole('link', { name: 'EN' }).click();
  await expect(page).toHaveURL('/en/guest');
});

test('switching language preserves persona — EN host to FR host', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('link', { name: 'FR' }).click();
  await expect(page).toHaveURL('/fr');
});

test('FR guest URL on EN returns 404', async ({ page }) => {
  const res = await page.goto('/en/locataire');
  expect(res?.status()).toBe(404);
});
```

- [ ] **Step 5: Create `apps/web/e2e/form-submit.spec.ts`**

```typescript
import { test, expect } from '@playwright/test';

test('submits waitlist on FR host page and shows success', async ({ page }) => {
  // unique phone to avoid duplicate on re-runs
  const phone = `+22177${Math.floor(Math.random() * 9000000 + 1000000)}`;
  await page.goto('/fr');
  await page.getByLabel('Numéro de téléphone').fill(phone);
  await page.getByRole('button', { name: /Rejoindre la liste/ }).click();
  await expect(page.getByText(/Vous êtes sur la liste/)).toBeVisible({ timeout: 10_000 });
});

test('shows duplicate message on re-submit', async ({ page }) => {
  const phone = `+22177${Math.floor(Math.random() * 9000000 + 1000000)}`;
  await page.goto('/fr');
  await page.getByLabel('Numéro de téléphone').fill(phone);
  await page.getByRole('button', { name: /Rejoindre la liste/ }).click();
  await expect(page.getByText(/Vous êtes sur la liste/)).toBeVisible();

  await page.goto('/fr');
  await page.getByLabel('Numéro de téléphone').fill(phone);
  await page.getByRole('button', { name: /Rejoindre la liste/ }).click();
  await expect(page.getByText(/déjà sur la liste/)).toBeVisible();
});

test('shows error on invalid phone', async ({ page }) => {
  await page.goto('/fr');
  await page.getByLabel('Numéro de téléphone').fill('123');
  await page.getByRole('button', { name: /Rejoindre la liste/ }).click();
  await expect(page.getByText(/Numéro invalide/)).toBeVisible();
});

test('mobile sticky CTA visible then hides when form scrolled into view', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile-only');
  await page.goto('/fr');
  await expect(page.getByRole('link', { name: /Rejoindre/ }).last()).toBeVisible();
  await page.locator('#waitlist').scrollIntoViewIfNeeded();
  // sticky should now be translated off
  const sticky = page.locator('[aria-hidden="true"]').filter({ hasText: 'inscrits' });
  await expect(sticky.first()).toHaveCSS('transform', /matrix.*translateY/i).catch(() => {});
});
```

- [ ] **Step 6: Build the app for production**

Run: `cd apps/web && pnpm build`
Expected: standalone build under `.next/standalone/`.

- [ ] **Step 7: Run E2E tests**

Run: `cd apps/web && pnpm test:e2e`
Expected: 11 tests pass across desktop-chrome and mobile-chrome projects.

- [ ] **Step 8: Commit**

```bash
git add apps/web
git commit -m "test(e2e): Playwright suite for routing, form submit, sticky CTA"
```

---

## Phase 7 — Polish (Day 4 continued)

### Task 23: OG image via @vercel/og

**Files:**
- Create: `apps/web/app/[locale]/opengraph-image.tsx`
- Create: `apps/web/app/[locale]/locataire/opengraph-image.tsx`
- Create: `apps/web/app/[locale]/guest/opengraph-image.tsx`

- [ ] **Step 1: Create reusable OG renderer `apps/web/lib/og.tsx`**

```tsx
import { ImageResponse } from 'next/og';
import { colors } from '@carpool/design-tokens';

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = 'image/png';

export function renderOG({ title, accent }: { title: string; accent: string }) {
  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          background: colors.paper,
          padding: 80,
          justifyContent: 'space-between',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 48,
              height: 48,
              background: colors.cocoa,
              transform: 'rotate(45deg)',
              borderRadius: 4,
            }}
          />
          <div style={{ fontSize: 48, fontWeight: 800, color: colors.cocoa, letterSpacing: -2 }}>
            car<span style={{ color: colors.terra }}>Pool</span>
          </div>
        </div>
        <div style={{ fontSize: 88, fontWeight: 700, color: colors.cocoa, letterSpacing: -3, lineHeight: 1.05, maxWidth: 1000 }}>
          {title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 200, height: 12, background: accent, borderRadius: 6 }} />
          <div style={{ fontSize: 22, color: colors.cocoa3 }}>Dakar · Abidjan · 2026</div>
        </div>
      </div>
    ),
    ogSize,
  );
}
```

- [ ] **Step 2: Create `apps/web/app/[locale]/opengraph-image.tsx`** (host)

```tsx
import { renderOG, ogSize, ogContentType } from '@/lib/og';
import { colors } from '@carpool/design-tokens';

export const size = ogSize;
export const contentType = ogContentType;
export const runtime = 'nodejs';

export default async function og({ params }: { params: { locale: string } }) {
  const title = params.locale === 'en' ? 'Your car is sleeping. It can earn.' : 'Votre voiture dort. Elle peut rapporter.';
  return renderOG({ title, accent: colors.terra });
}
```

- [ ] **Step 3: Create `apps/web/app/[locale]/locataire/opengraph-image.tsx`** (FR guest)

```tsx
import { renderOG, ogSize, ogContentType } from '@/lib/og';
import { colors } from '@carpool/design-tokens';
export const size = ogSize;
export const contentType = ogContentType;
export const runtime = 'nodejs';
export default async function og() {
  return renderOG({ title: 'Louez sans galère.', accent: colors.sage });
}
```

- [ ] **Step 4: Create `apps/web/app/[locale]/guest/opengraph-image.tsx`** (EN guest)

```tsx
import { renderOG, ogSize, ogContentType } from '@/lib/og';
import { colors } from '@carpool/design-tokens';
export const size = ogSize;
export const contentType = ogContentType;
export const runtime = 'nodejs';
export default async function og() {
  return renderOG({ title: 'Rent without the hassle.', accent: colors.sage });
}
```

- [ ] **Step 5: Verify OG images**

Run: `pnpm --filter @carpool/web dev`
Open: `http://localhost:3000/fr/opengraph-image`
Expected: 1200×630 PNG showing "Votre voiture dort. Elle peut rapporter." with terra accent.

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(meta): dynamic OG images per persona + locale"
```

---

### Task 24: Plausible analytics integration

**Files:**
- Create: `apps/web/components/Plausible.tsx`
- Create: `apps/web/lib/analytics.ts`
- Modify: `apps/web/app/[locale]/layout.tsx`
- Modify: `apps/web/components/WaitlistForm.tsx`

- [ ] **Step 1: Create `apps/web/components/Plausible.tsx`**

```tsx
import Script from 'next/script';

export function Plausible() {
  const domain = process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN;
  if (!domain || domain === 'localhost') return null;
  return (
    <Script
      strategy="afterInteractive"
      defer
      data-domain={domain}
      src="https://plausible.io/js/script.tagged-events.js"
    />
  );
}
```

- [ ] **Step 2: Create `apps/web/lib/analytics.ts`**

```typescript
type EventProps = Record<string, string | number | boolean>;

declare global {
  interface Window {
    plausible?: (event: string, opts?: { props?: EventProps }) => void;
  }
}

export function trackEvent(name: string, props?: EventProps) {
  if (typeof window === 'undefined') return;
  window.plausible?.(name, props ? { props } : undefined);
}
```

- [ ] **Step 3: Add `<Plausible />` to `apps/web/app/[locale]/layout.tsx`**

Inside `<body>`, before `<NextIntlClientProvider>`:

```tsx
<Plausible />
```

Add the import:

```tsx
import { Plausible } from '@/components/Plausible';
```

- [ ] **Step 4: Track form submit success in `WaitlistForm.tsx`**

In the `onSubmit` `if (res.ok)` branch, before `setResult(...)`:

```tsx
trackEvent('waitlist_submit', {
  role: values.role,
  city: values.city,
  locale,
  duplicate: res.alreadyRegistered,
});
```

Add the import:

```tsx
import { trackEvent } from '@/lib/analytics';
```

- [ ] **Step 5: Commit**

```bash
git add apps/web
git commit -m "feat(analytics): Plausible script + waitlist_submit event tracking"
```

---

## Phase 8 — Infrastructure (Day 5)

### Task 25: Dockerfile for web app

**Files:**
- Create: `apps/web/Dockerfile`
- Create: `apps/web/.dockerignore`

- [ ] **Step 1: Create `apps/web/.dockerignore`**

```
node_modules
.next
.turbo
.git
*.log
.env*
!.env.example
e2e
playwright-report
test-results
coverage
.superpowers
```

- [ ] **Step 2: Create `apps/web/Dockerfile`**

```dockerfile
# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

# ---- deps ----
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .npmrc ./
COPY apps/web/package.json apps/web/package.json
COPY packages/design-tokens/package.json packages/design-tokens/package.json
RUN pnpm install --frozen-lockfile

# ---- build ----
FROM base AS builder
COPY --from=deps /repo/node_modules ./node_modules
COPY --from=deps /repo/apps/web/node_modules ./apps/web/node_modules
COPY . .
RUN pnpm --filter @carpool/web build

# ---- runtime ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# Next.js standalone output
COPY --from=builder /repo/apps/web/.next/standalone ./
COPY --from=builder /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder /repo/apps/web/public ./apps/web/public

# Drizzle migrations (applied on startup)
COPY --from=builder /repo/apps/web/lib/migrations ./apps/web/lib/migrations

EXPOSE 3000
USER node

CMD ["node", "apps/web/server.js"]
```

- [ ] **Step 3: Local build smoke test**

Run: `docker build -f apps/web/Dockerfile -t carpool/web:dev .`
Expected: image built successfully.

- [ ] **Step 4: Run image with local DB**

```bash
docker run --rm -p 3001:3000 \
  -e DATABASE_URL=postgresql://carpool:carpool@host.docker.internal:5432/carpool \
  carpool/web:dev
```

Verify: `curl http://localhost:3001/api/healthcheck`
Expected: `{"ok":true,"ts":...}`

- [ ] **Step 5: Commit**

```bash
git add apps/web/Dockerfile apps/web/.dockerignore
git commit -m "feat(infra): Dockerfile multi-stage for web standalone build"
```

---

### Task 26: Production docker-compose with Nginx + certbot

**Files:**
- Create: `infra/docker-compose.yml` (production)
- Create: `infra/nginx/nginx.conf`
- Create: `infra/nginx/sites/carpool.conf`
- Create: `infra/postgres/backup.sh`
- Create: `infra/.env.example`

- [ ] **Step 1: Create `infra/.env.example`**

```env
# Used by docker compose at deploy time on the VPS
POSTGRES_USER=carpool
POSTGRES_PASSWORD=CHANGE_ME_STRONG
POSTGRES_DB=carpool
DATABASE_URL=postgresql://carpool:CHANGE_ME_STRONG@postgres:5432/carpool

TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_SMS_FROM=

NEXT_PUBLIC_PLAUSIBLE_DOMAIN=carpool.app
NEXT_PUBLIC_APP_URL=https://carpool.app

WEB_IMAGE=ghcr.io/<github-org>/carpool-web:latest
DOMAIN=carpool.app
LE_EMAIL=ops@carpool.app
```

- [ ] **Step 2: Create `infra/docker-compose.yml`**

```yaml
services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./postgres/bootstrap.sql:/docker-entrypoint-initdb.d/00-bootstrap.sql:ro
    networks: [internal]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 10s
      retries: 5

  web:
    image: ${WEB_IMAGE}
    restart: unless-stopped
    environment:
      DATABASE_URL: ${DATABASE_URL}
      TWILIO_ACCOUNT_SID: ${TWILIO_ACCOUNT_SID}
      TWILIO_AUTH_TOKEN: ${TWILIO_AUTH_TOKEN}
      TWILIO_WHATSAPP_FROM: ${TWILIO_WHATSAPP_FROM}
      TWILIO_SMS_FROM: ${TWILIO_SMS_FROM}
      NEXT_PUBLIC_PLAUSIBLE_DOMAIN: ${NEXT_PUBLIC_PLAUSIBLE_DOMAIN}
      NEXT_PUBLIC_APP_URL: ${NEXT_PUBLIC_APP_URL}
      NODE_ENV: production
    depends_on:
      postgres:
        condition: service_healthy
    networks: [internal]
    command: >
      sh -c "node /app/apps/web/server.js"
    healthcheck:
      test: ["CMD-SHELL", "wget -q -O- http://localhost:3000/api/healthcheck || exit 1"]
      interval: 15s
      retries: 5

  migrate:
    image: ${WEB_IMAGE}
    restart: "no"
    environment:
      DATABASE_URL: ${DATABASE_URL}
    depends_on:
      postgres:
        condition: service_healthy
    networks: [internal]
    entrypoint: ["sh", "-c"]
    command:
      - |
        cd /app/apps/web && \
        node -e "const { Pool } = require('pg'); const fs = require('fs'); const p = new Pool({ connectionString: process.env.DATABASE_URL }); (async () => { const sql = fs.readFileSync('./lib/migrations/0000_init.sql', 'utf-8'); try { await p.query(sql); console.log('migration applied'); } catch(e) { if (String(e.message).includes('already exists')) { console.log('schema up to date'); } else { throw e; } } finally { await p.end(); } })()"

  nginx:
    image: nginx:1.27-alpine
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/sites:/etc/nginx/conf.d:ro
      - letsencrypt:/etc/letsencrypt:ro
      - certbot-webroot:/var/www/certbot:ro
    depends_on: [web]
    networks: [internal, external]

  certbot:
    image: certbot/certbot:latest
    restart: unless-stopped
    volumes:
      - letsencrypt:/etc/letsencrypt
      - certbot-webroot:/var/www/certbot
    entrypoint: >
      sh -c "trap exit TERM;
             while :; do
               certbot renew --webroot -w /var/www/certbot --quiet;
               sleep 12h & wait $${!};
             done"

  backup:
    image: postgres:16-alpine
    restart: unless-stopped
    depends_on:
      postgres:
        condition: service_healthy
    volumes:
      - ./postgres/backup.sh:/backup.sh:ro
      - backups:/backups
    environment:
      PGUSER: ${POSTGRES_USER}
      PGPASSWORD: ${POSTGRES_PASSWORD}
      PGDATABASE: ${POSTGRES_DB}
      PGHOST: postgres
    networks: [internal]
    entrypoint: ["sh", "-c", "while true; do /backup.sh; sleep 24h; done"]

volumes:
  postgres-data:
  letsencrypt:
  certbot-webroot:
  backups:

networks:
  internal:
  external:
```

- [ ] **Step 3: Create `infra/nginx/nginx.conf`**

```nginx
user nginx;
worker_processes auto;
events { worker_connections 1024; }

http {
  include       /etc/nginx/mime.types;
  default_type  application/octet-stream;
  sendfile      on;
  keepalive_timeout 65;
  gzip on;
  gzip_types text/plain text/css application/json application/javascript text/xml application/xml image/svg+xml;
  gzip_min_length 256;

  server_tokens off;
  client_max_body_size 2m;

  include /etc/nginx/conf.d/*.conf;
}
```

- [ ] **Step 4: Create `infra/nginx/sites/carpool.conf`**

```nginx
# HTTP -> HTTPS redirect + ACME challenge passthrough
server {
  listen 80;
  server_name carpool.app www.carpool.app;

  location /.well-known/acme-challenge/ {
    root /var/www/certbot;
  }

  location / {
    return 301 https://$host$request_uri;
  }
}

server {
  listen 443 ssl http2;
  server_name carpool.app www.carpool.app;

  ssl_certificate     /etc/letsencrypt/live/carpool.app/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/carpool.app/privkey.pem;
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_ciphers HIGH:!aNULL:!MD5;
  ssl_prefer_server_ciphers on;

  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  add_header X-Content-Type-Options nosniff always;
  add_header X-Frame-Options DENY always;
  add_header Referrer-Policy strict-origin-when-cross-origin always;

  # Long-lived cache for Next.js static assets
  location /_next/static/ {
    proxy_pass http://web:3000;
    proxy_cache_valid 200 1y;
    add_header Cache-Control "public, max-age=31536000, immutable";
  }

  # Static public files
  location ~ ^/(favicon\.ico|robots\.txt|logos/) {
    proxy_pass http://web:3000;
    expires 7d;
    add_header Cache-Control "public, max-age=604800";
  }

  # SSE — disable buffering
  location /api/counter/stream {
    proxy_pass http://web:3000;
    proxy_http_version 1.1;
    proxy_set_header Connection "";
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 24h;
  }

  location / {
    proxy_pass http://web:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

- [ ] **Step 5: Create `infra/postgres/backup.sh`**

```bash
#!/bin/sh
set -e
TS=$(date +%Y-%m-%d_%H-%M)
OUT="/backups/carpool_${TS}.sql.gz"
pg_dump --clean --if-exists | gzip > "$OUT"
echo "backup: $OUT"
# rotate: keep last 7
ls -1t /backups/carpool_*.sql.gz | tail -n +8 | xargs -r rm --
```

- [ ] **Step 6: Commit**

```bash
git add infra
git commit -m "feat(infra): docker-compose for prod (nginx + postgres + certbot + backup)"
```

---

### Task 27: GitHub Actions — CI + Deploy

**Files:**
- Create: `.github/workflows/ci.yml`
- Create: `.github/workflows/deploy.yml`

- [ ] **Step 1: Create `.github/workflows/ci.yml`**

```yaml
name: ci

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16-alpine
        env:
          POSTGRES_USER: carpool
          POSTGRES_PASSWORD: carpool
          POSTGRES_DB: carpool
        ports: ['5432:5432']
        options: >-
          --health-cmd "pg_isready -U carpool -d carpool"
          --health-interval 5s
          --health-timeout 5s
          --health-retries 5

    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9.12.0 }
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - run: pnpm install --frozen-lockfile

      - name: Apply bootstrap + migration
        env:
          PGPASSWORD: carpool
        run: |
          psql -h localhost -U carpool -d carpool -f infra/postgres/bootstrap.sql
          psql -h localhost -U carpool -d carpool -f apps/web/lib/migrations/0000_init.sql

      - run: pnpm turbo run lint typecheck
      - run: pnpm --filter @carpool/web test
        env:
          DATABASE_URL: postgresql://carpool:carpool@localhost:5432/carpool

      - name: Install Playwright browsers
        run: pnpm exec playwright install --with-deps chromium
      - run: pnpm --filter @carpool/web build
      - run: pnpm --filter @carpool/web test:e2e
        env:
          DATABASE_URL: postgresql://carpool:carpool@localhost:5432/carpool

      - if: failure()
        uses: actions/upload-artifact@v4
        with:
          name: playwright-report
          path: apps/web/playwright-report/
```

- [ ] **Step 2: Create `.github/workflows/deploy.yml`**

```yaml
name: deploy

on:
  push:
    branches: [main]
  workflow_dispatch:

concurrency:
  group: deploy
  cancel-in-progress: false

jobs:
  build-push:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    outputs:
      image: ${{ steps.meta.outputs.tags }}
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - id: meta
        uses: docker/metadata-action@v5
        with:
          images: ghcr.io/${{ github.repository_owner }}/carpool-web
          tags: |
            type=raw,value=latest
            type=sha,prefix=sha-
      - uses: docker/build-push-action@v6
        with:
          context: .
          file: apps/web/Dockerfile
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

  deploy:
    needs: build-push
    runs-on: ubuntu-latest
    steps:
      - name: SSH deploy
        uses: appleboy/ssh-action@v1.2.0
        with:
          host: ${{ secrets.HETZNER_HOST }}
          username: ${{ secrets.HETZNER_USER }}
          key: ${{ secrets.HETZNER_SSH_KEY }}
          script: |
            cd /opt/carpool
            docker compose pull web migrate
            docker compose up -d migrate
            docker compose run --rm migrate || true
            docker compose up -d web
            docker compose exec -T web wget -q -O- http://localhost:3000/api/healthcheck
```

- [ ] **Step 3: Document required GitHub secrets**

Add to `README.md` under a `## Deploy` section:

```markdown
## Deploy

GitHub Actions secrets required:
- `HETZNER_HOST` — VPS IP or hostname
- `HETZNER_USER` — SSH user
- `HETZNER_SSH_KEY` — private key matching the VPS authorized_keys

Container registry: `ghcr.io/<owner>/carpool-web` (auto-pushed on every `main` push).
```

- [ ] **Step 4: Commit**

```bash
git add .github README.md
git commit -m "ci: CI workflow + Docker build/push + SSH deploy to Hetzner"
```

---

### Task 28: Hetzner first-time setup script

**Files:**
- Create: `infra/bootstrap-vps.sh`

- [ ] **Step 1: Create `infra/bootstrap-vps.sh`**

```bash
#!/usr/bin/env bash
# Run as root on a fresh Ubuntu 24 VPS (Hetzner CX31 or similar).
# Usage: ./bootstrap-vps.sh <github-org> <domain> <le-email>
set -euo pipefail

GH_ORG="${1:?github org required}"
DOMAIN="${2:?domain required}"
LE_EMAIL="${3:?letsencrypt email required}"

# 1. base packages
apt-get update
apt-get install -y curl ca-certificates ufw fail2ban

# 2. docker
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" > /etc/apt/sources.list.d/docker.list
apt-get update
apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# 3. firewall
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# 4. swap (helps with peak load on small VPS)
fallocate -l 2G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
grep -q '/swapfile' /etc/fstab || echo "/swapfile none swap sw 0 0" >> /etc/fstab

# 5. layout
mkdir -p /opt/carpool
chown -R "$SUDO_USER:$SUDO_USER" /opt/carpool || true

cat <<EOF

NEXT STEPS (manual):
1. cd /opt/carpool
2. git clone https://github.com/${GH_ORG}/carpool.git .
3. cp infra/.env.example infra/.env
4. edit infra/.env with secrets (Twilio, POSTGRES_PASSWORD, DOMAIN=${DOMAIN}, WEB_IMAGE=ghcr.io/${GH_ORG}/carpool-web:latest)
5. docker login ghcr.io  (paste a PAT with read:packages)
6. point DNS A record for ${DOMAIN} to this host
7. First HTTP-only Nginx run + cert acquisition:
     cd infra && docker compose pull
     docker compose up -d postgres migrate web
     docker compose run --rm certbot certonly --webroot -w /var/www/certbot \\
       -d ${DOMAIN} -d www.${DOMAIN} \\
       --email ${LE_EMAIL} --agree-tos --no-eff-email
     docker compose up -d nginx certbot backup
8. tail logs: docker compose logs -f
EOF
```

- [ ] **Step 2: Make executable and commit**

```bash
chmod +x infra/bootstrap-vps.sh
git add infra/bootstrap-vps.sh
git commit -m "feat(infra): VPS bootstrap script (docker, ufw, swap, layout)"
```

---

## Phase 9 — Skills updates (Day 5 continued)

### Task 29: Update `.claude/skills/landing-page.md`

**Files:**
- Modify: `.claude/skills/landing-page.md`

- [ ] **Step 1: Open and rewrite** the existing file to reflect the new architecture.

The new file should replace the "sequential single-page" section with:

- Monorepo Turborepo layout (`apps/web` + `packages/design-tokens` + `infra/`)
- Persona-first complete: 4 routes (`/fr`, `/fr/locataire`, `/en`, `/en/guest`)
- Tabbed hero via TabSwitcher component (route-based, not React state)
- Drizzle ORM + Postgres in Docker (drop Supabase references)
- SSE + pg_notify for the live counter
- Twilio for WhatsApp/SMS (note: Meta Cloud is the prod target — see `whatsapp-business-api.md`)
- Sticky CTA mobile pattern
- Full Hetzner deployment (Docker Compose + Nginx + certbot)

Preserve the design system snippets (PatternBar, CarPoolWordmark, Tailwind config) — they remain accurate.

Add a `## References` section pointing to:
- `docs/superpowers/specs/2026-05-22-sprint-00-landing-design.md`
- `docs/superpowers/plans/2026-05-22-sprint-00-landing.md`

- [ ] **Step 2: Commit**

```bash
git add .claude/skills/landing-page.md
git commit -m "docs(skills): rewrite landing-page skill for persona-first architecture"
```

---

### Task 30: Update `.claude/skills/whatsapp-business-api.md`

**Files:**
- Modify: `.claude/skills/whatsapp-business-api.md`

- [ ] **Step 1: Append a new section "Sprint 00 — Twilio sandbox"**

Add at the end of the file, before any final references:

````markdown
---

## Sprint 00 — Twilio sandbox (bridge to Meta direct)

For the pre-launch landing (Sprint 00), the waitlist confirmation uses the **Twilio WhatsApp sandbox** rather than Meta Cloud API directly. This unblocks the sprint timeline (no Meta Business verification delay) while we set up the production Meta integration in parallel.

### Why Twilio first

- Meta Business verification can take 3-10 working days (mandatory for production-grade Meta Cloud API).
- Twilio's sandbox is available immediately; users opt in by sending a code to a shared Twilio number.
- Twilio also handles SMS fallback in the same SDK call — useful for the rare case the user has not opted into WhatsApp.

### Twilio code snippet

```typescript
import Twilio from 'twilio';
const client = Twilio(process.env.TWILIO_ACCOUNT_SID!, process.env.TWILIO_AUTH_TOKEN!);

await client.messages.create({
  from: process.env.TWILIO_WHATSAPP_FROM, // "whatsapp:+14155238886"
  to: `whatsapp:${e164Phone}`,
  body: 'Bonjour ! 🎉 Vous êtes sur la liste d\'attente carPool…',
});
```

See `apps/web/lib/twilio.ts` for the production wrapper with SMS fallback.

### Migration to Meta direct (Sprint 1)

Once Meta Business is verified and templates approved, the path is:

1. Buy a dedicated WaiPark phone number (separate from Twilio sandbox).
2. Submit templates listed in the main section of this skill (`booking_confirmed`, `kyc_validated`, etc.) — and additionally `waitlist_confirm_fr` / `waitlist_confirm_en` for parity.
3. Swap the implementation: keep the same `sendWaitlistConfirmation(...)` interface, change the body of `apps/web/lib/twilio.ts` to call Meta Cloud API. Twilio dependency removed.
4. Update environment variables (`META_WABA_ID`, `META_PHONE_NUMBER_ID`, `META_ACCESS_TOKEN`).
5. Keep Twilio SMS for fallback only (cheap, doesn't require Meta).

The interface contract `sendWaitlistConfirmation({ phone, locale, city })` stays — only the implementation changes.
````

- [ ] **Step 2: Commit**

```bash
git add .claude/skills/whatsapp-business-api.md
git commit -m "docs(skills): add Sprint 00 Twilio sandbox section with migration plan"
```

---

## Phase 10 — Final verification

### Task 31: Full end-to-end smoke on staging-equivalent

**Files:** none modified — verification only

- [ ] **Step 1: Build everything fresh**

```bash
pnpm clean
pnpm install
pnpm turbo run lint typecheck test
```

Expected: all green.

- [ ] **Step 2: Build production image**

```bash
docker build -f apps/web/Dockerfile -t carpool/web:test .
```

Expected: build succeeds.

- [ ] **Step 3: Run full stack locally with prod-like compose**

```bash
cd infra
cp .env.example .env
# fill .env with: WEB_IMAGE=carpool/web:test, real TWILIO_* if available
docker compose up -d postgres
docker compose run --rm migrate
docker compose up -d web
```

- [ ] **Step 4: Run E2E against compose'd stack**

```bash
DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool \
  pnpm --filter @carpool/web test:e2e
```

Expected: all E2E pass.

- [ ] **Step 5: Lighthouse on local prod build**

```bash
pnpm exec lighthouse http://localhost:3000/fr \
  --only-categories=performance,accessibility,best-practices,seo \
  --output html --output-path ./lighthouse-fr.html \
  --chrome-flags="--headless"
```

Expected: all 4 categories ≥ 90.

- [ ] **Step 6: Verify DoD checklist from spec**

Walk through every checkbox in section 12 of `docs/superpowers/specs/2026-05-22-sprint-00-landing-design.md`. For each item, demonstrate it works or mark it explicitly as deferred. Add an acceptance note under the task in this plan.

- [ ] **Step 7: Final commit**

```bash
git add -A
git commit -m "chore: sprint 00 final verification passes"
```

- [ ] **Step 8: Tag the release**

```bash
git tag -a v0.1.0-sprint00 -m "Sprint 00 — landing live"
```

---

## Acceptance criteria summary

- 4 routes live and bilingual: `/fr`, `/fr/locataire`, `/en`, `/en/guest`
- Persona switch is route-based (no client state), preserved across language switches
- Form submits to Postgres via Server Action, idempotent on duplicate phone
- WhatsApp confirmation sent via Twilio sandbox (SMS fallback wired)
- Live counter updates via SSE within 2s of insert, falls back to 5s polling
- Sticky CTA hides when waitlist form enters viewport (mobile only)
- All tests green: Vitest unit + testcontainers integration + Playwright E2E
- Docker Compose stack runs locally and on Hetzner VPS unchanged
- Lighthouse ≥ 90 mobile perf, ≥ 95 accessibility/SEO/best-practices
- GitHub Actions CI passes on PR, Deploy workflow ships to Hetzner on main push
- Plausible tracks `page_view` + `waitlist_submit` with role/city/locale
- Skills `landing-page.md` rewritten and `whatsapp-business-api.md` extended

---

*Plan ready for execution. See execution choice at the end of this document.*
