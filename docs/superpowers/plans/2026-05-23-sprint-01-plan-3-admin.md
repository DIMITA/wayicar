# Sprint 1 Plan 3/5 — apps/admin (KYC validation dashboard)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a minimal Next.js admin app that lets carPool agents log in, view pending KYC submissions, inspect photos, and approve or reject them. All data interactions go through `apps/api` (the NestJS backend) via authenticated proxy routes.

**Architecture:** Next.js 15 App Router with Auth.js v5 (credentials provider). Admin users stored in `admin_users` table (bcrypt password hashes). Session = JWT cookie httpOnly. Three pages : `/login`, `/kyc` (list pending), `/kyc/[id]` (detail + approve/reject). Proxy routes under `/api/kyc/*` forward to NestJS with the shared `X-Admin-Service-Token` header plus `X-Admin-Id` header carrying the signed-in admin's id (used for audit log).

**Tech Stack:** Next.js 15 · React 19 · Auth.js v5 (next-auth@5 beta) · bcrypt · Tailwind · @carpool/db · @carpool/design-tokens.

**Depends on:** Plan 1 (`@carpool/db`) + Plan 2 (`apps/api` /admin/kyc/* endpoints + ADMIN_SERVICE_TOKEN).

**Reference spec:** `docs/superpowers/specs/2026-05-23-sprint-01-design.md` §8

---

## Task 1: Bootstrap apps/admin + Tailwind + design tokens

**Files:**
- Create: `apps/admin/package.json`
- Create: `apps/admin/tsconfig.json`
- Create: `apps/admin/next.config.ts`
- Create: `apps/admin/next-env.d.ts`
- Create: `apps/admin/tailwind.config.ts`
- Create: `apps/admin/postcss.config.mjs`
- Create: `apps/admin/eslint.config.mjs`
- Create: `apps/admin/app/globals.css`
- Create: `apps/admin/app/layout.tsx` (placeholder)
- Create: `apps/admin/app/page.tsx` (placeholder, redirects to /kyc)
- Create: `apps/admin/.env.example`
- Create: `apps/admin/Dockerfile`
- Create: `apps/admin/.dockerignore`

- [ ] **Step 1: Create `apps/admin/package.json`**

```json
{
  "name": "@carpool/admin",
  "version": "0.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev --port 3001",
    "build": "next build",
    "start": "next start --port 3001",
    "lint": "next lint",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "seed:admin": "tsx scripts/seed-admin.ts"
  },
  "dependencies": {
    "@carpool/db": "workspace:*",
    "@carpool/design-tokens": "workspace:*",
    "bcrypt": "^5.1.1",
    "drizzle-orm": "^0.36.4",
    "next": "^15.1.0",
    "next-auth": "5.0.0-beta.25",
    "pg": "^8.13.1",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@eslint/eslintrc": "^3.2.0",
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.0.1",
    "@types/bcrypt": "^5.0.2",
    "@types/node": "^22.9.0",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "@vitejs/plugin-react": "^4.3.4",
    "autoprefixer": "^10.4.20",
    "eslint": "^9.16.0",
    "eslint-config-next": "^15.1.0",
    "jsdom": "^25.0.1",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.14",
    "tsx": "^4.19.2",
    "typescript": "^5.6.3",
    "vitest": "^3.0.0"
  }
}
```

- [ ] **Step 2: Create `apps/admin/tsconfig.json`** (identical pattern to `apps/web/tsconfig.json`)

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
    "paths": { "@/*": ["./*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Create `apps/admin/next.config.ts`**

```typescript
import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com', pathname: '/**' },
    ],
  },
};

export default config;
```

- [ ] **Step 4: Create `apps/admin/next-env.d.ts`**

```typescript
/// <reference types="next" />
/// <reference types="next/image-types/global" />
```

- [ ] **Step 5: Create `apps/admin/postcss.config.mjs`**

```javascript
export default {
  plugins: { tailwindcss: {}, autoprefixer: {} },
};
```

- [ ] **Step 6: Create `apps/admin/tailwind.config.ts`**

```typescript
import type { Config } from 'tailwindcss';
import { colors } from '@carpool/design-tokens';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cp: {
          cocoa: colors.cocoa,
          'cocoa-2': colors.cocoa2,
          'cocoa-3': colors.cocoa3,
          cream: colors.cream,
          'cream-2': colors.cream2,
          'cream-3': colors.cream3,
          paper: colors.paper,
          terra: colors.terra,
          'terra-d': colors.terraDeep,
          ochre: colors.ochre,
          sage: colors.sage,
          'sage-2': colors.sage2,
          ink: colors.ink,
          ok: colors.ok,
          warn: colors.warn,
          bad: colors.bad,
        },
      },
      fontFamily: {
        sans: ['system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'monospace'],
      },
      borderRadius: { 'cp': '14px', 'cp-lg': '20px' },
    },
  },
  plugins: [],
};

export default config;
```

- [ ] **Step 7: Create `apps/admin/eslint.config.mjs`**

```javascript
import { FlatCompat } from '@eslint/eslintrc';
const compat = new FlatCompat({ baseDirectory: import.meta.dirname });
export default [...compat.extends('next/core-web-vitals')];
```

- [ ] **Step 8: Create `apps/admin/app/globals.css`**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

html, body { background: theme('colors.cp.paper'); color: theme('colors.cp.ink'); }
* { box-sizing: border-box; }
```

- [ ] **Step 9: Create placeholder `apps/admin/app/layout.tsx`**

```tsx
import './globals.css';

export const metadata = { title: 'carPool — Admin' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
```

- [ ] **Step 10: Create placeholder `apps/admin/app/page.tsx`**

```tsx
import { redirect } from 'next/navigation';

export default function Home() {
  redirect('/kyc');
}
```

- [ ] **Step 11: Create `apps/admin/.env.example`**

```env
NODE_ENV=development
DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool

# Auth.js — generate via `openssl rand -base64 32`
NEXTAUTH_SECRET=
NEXTAUTH_URL=http://localhost:3001

# Backend API
API_BASE_URL=http://localhost:4000
ADMIN_SERVICE_TOKEN=  # MUST match apps/api ADMIN_SERVICE_TOKEN

# Seed
SEED_ADMIN_EMAIL=admin@carpool.app
SEED_ADMIN_PASSWORD=changeme123
SEED_ADMIN_NAME=Carpool Admin
```

- [ ] **Step 12: Create `apps/admin/Dockerfile`**

```dockerfile
# syntax=docker/dockerfile:1.7
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json .npmrc ./
COPY apps/admin/package.json apps/admin/package.json
COPY packages/db/package.json packages/db/package.json
COPY packages/design-tokens/package.json packages/design-tokens/package.json
RUN pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=deps /repo/node_modules ./node_modules
COPY . .
RUN pnpm --filter @carpool/admin build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3001
COPY --from=builder /repo/apps/admin/.next/standalone ./
COPY --from=builder /repo/apps/admin/.next/static ./apps/admin/.next/static
COPY --from=builder /repo/apps/admin/public ./apps/admin/public
EXPOSE 3001
USER node
CMD ["node", "apps/admin/server.js"]
```

- [ ] **Step 13: Create `apps/admin/.dockerignore`**

```
node_modules
.next
.git
*.log
.env*
!.env.example
coverage
```

- [ ] **Step 14: Install + smoke test**

```bash
pnpm install
cd apps/admin && cp .env.example .env
# edit .env: set NEXTAUTH_SECRET to anything 32+ chars, ADMIN_SERVICE_TOKEN matches apps/api
pnpm dev &
sleep 6
curl -s -o /dev/null -w "/ %{http_code}\n" http://localhost:3001/
# Expected: redirects (307/308) — but the kyc page doesn't exist yet, so should hit 404
kill %1
```

- [ ] **Step 15: Commit**

```bash
git add apps/admin pnpm-lock.yaml
git commit -m "feat(admin): bootstrap Next.js 15 + Tailwind + design tokens"
```

---

## Task 2: Auth.js credentials provider + seed admin script

**Files:**
- Create: `apps/admin/auth.config.ts`
- Create: `apps/admin/auth.ts`
- Create: `apps/admin/app/api/auth/[...nextauth]/route.ts`
- Create: `apps/admin/middleware.ts`
- Create: `apps/admin/app/login/page.tsx`
- Create: `apps/admin/app/login/login-form.tsx`
- Create: `apps/admin/scripts/seed-admin.ts`

- [ ] **Step 1: Create `apps/admin/auth.config.ts`**

```typescript
import type { NextAuthConfig } from 'next-auth';

export const authConfig = {
  pages: { signIn: '/login' },
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60 }, // 8h
  callbacks: {
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnAuth = nextUrl.pathname.startsWith('/login');
      if (isOnAuth) return true;
      return isLoggedIn;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = (user as any).id;
        token.role = (user as any).role;
      }
      return token;
    },
    async session({ session, token }) {
      (session.user as any).id = token.id;
      (session.user as any).role = token.role;
      return session;
    },
  },
  providers: [], // populated in auth.ts (separated to keep edge-safe imports)
} satisfies NextAuthConfig;
```

- [ ] **Step 2: Create `apps/admin/auth.ts`**

```typescript
import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { db, adminUsers } from '@carpool/db';
import { authConfig } from './auth.config';

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const email = String(credentials?.email ?? '');
        const password = String(credentials?.password ?? '');
        if (!email || !password) return null;

        const [adminUser] = await db.select().from(adminUsers)
          .where(eq(adminUsers.email, email)).limit(1);
        if (!adminUser) return null;

        const ok = await bcrypt.compare(password, adminUser.passwordHash);
        if (!ok) return null;

        return { id: adminUser.id, email: adminUser.email, name: adminUser.fullName, role: adminUser.role };
      },
    }),
  ],
});
```

- [ ] **Step 3: Create `apps/admin/app/api/auth/[...nextauth]/route.ts`**

```typescript
export { GET, POST } from '@/auth';
```

(Auth.js v5 simplification — exports handlers directly.)

Wait — the import path is `@/auth` resolving to `apps/admin/auth.ts`. With `paths: { "@/*": ["./*"] }`, that's correct.

- [ ] **Step 4: Create `apps/admin/middleware.ts`**

```typescript
export { auth as middleware } from './auth';

export const config = {
  matcher: ['/((?!api/auth|_next/static|_next/image|favicon.ico).*)'],
};
```

- [ ] **Step 5: Create `apps/admin/app/login/page.tsx`**

```tsx
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { LoginForm } from './login-form';

export default async function LoginPage() {
  const session = await auth();
  if (session) redirect('/kyc');

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold text-cp-cocoa mb-1">carPool admin</h1>
        <p className="text-sm text-cp-cocoa-3 mb-6">Connexion agent</p>
        <LoginForm />
      </div>
    </main>
  );
}
```

- [ ] **Step 6: Create `apps/admin/app/login/login-form.tsx`**

```tsx
'use client';

import { useState, useTransition } from 'react';
import { signIn } from 'next-auth/react';
import { useRouter } from 'next/navigation';

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await signIn('credentials', { email, password, redirect: false });
      if (res?.error) {
        setError('Identifiants invalides');
        return;
      }
      router.push('/kyc');
    });
  };

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-cp-cocoa">Email</label>
        <input
          type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full rounded-cp border border-[var(--cp-line-2,rgba(36,23,18,0.18))] bg-white px-4 py-2"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-cp-cocoa">Mot de passe</label>
        <input
          type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full rounded-cp border border-[var(--cp-line-2,rgba(36,23,18,0.18))] bg-white px-4 py-2"
        />
      </div>
      {error && <p className="text-sm text-cp-bad">{error}</p>}
      <button
        type="submit" disabled={pending}
        className="w-full rounded-full bg-cp-cocoa text-cp-cream py-2 font-semibold disabled:opacity-50"
      >
        {pending ? 'Connexion…' : 'Se connecter'}
      </button>
    </form>
  );
}
```

- [ ] **Step 7: Create `apps/admin/scripts/seed-admin.ts`**

```typescript
import bcrypt from 'bcrypt';
import { db, adminUsers } from '@carpool/db';
import { eq } from 'drizzle-orm';

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  const fullName = process.env.SEED_ADMIN_NAME ?? 'carPool admin';
  if (!email || !password) {
    console.error('SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD env vars required');
    process.exit(1);
  }

  const [existing] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
  if (existing) {
    console.log(`Admin ${email} already exists (id=${existing.id})`);
    process.exit(0);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const [created] = await db.insert(adminUsers).values({ email, passwordHash, fullName, role: 'superadmin' }).returning();
  console.log(`Created admin ${created.email} (id=${created.id})`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
```

- [ ] **Step 8: Seed the first admin (local)**

```bash
cd apps/admin
DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool \
  SEED_ADMIN_EMAIL=admin@carpool.app SEED_ADMIN_PASSWORD=changeme123 \
  pnpm seed:admin
```

Expected: `Created admin admin@carpool.app (id=...)`.

- [ ] **Step 9: Smoke test login**

```bash
cd apps/admin && pnpm dev &
sleep 6
# Manual: open http://localhost:3001 → redirected to /login → enter admin@carpool.app + changeme123 → should reach /kyc (404 expected until Task 3)
kill %1
```

- [ ] **Step 10: Commit**

```bash
git add apps/admin
git commit -m "feat(admin): Auth.js credentials provider + login form + seed script"
```

---

## Task 3: Backend proxy lib + KYC list page

**Files:**
- Create: `apps/admin/lib/admin-api.ts`
- Create: `apps/admin/lib/admin-api.test.ts`
- Create: `apps/admin/vitest.config.ts`
- Create: `apps/admin/vitest.setup.ts`
- Create: `apps/admin/app/kyc/page.tsx`
- Create: `apps/admin/app/kyc/components/KycTable.tsx`

- [ ] **Step 1: Create `apps/admin/vitest.config.ts`**

```typescript
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: {
    environment: 'jsdom',
    include: ['**/*.test.ts', '**/*.test.tsx'],
    exclude: ['node_modules', '.next'],
    setupFiles: ['./vitest.setup.ts'],
  },
});
```

- [ ] **Step 2: Create `apps/admin/vitest.setup.ts`**

```typescript
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
afterEach(() => cleanup());
```

- [ ] **Step 3: Write failing test `apps/admin/lib/admin-api.test.ts`**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { adminFetch } from './admin-api';

const fetchMock = vi.fn();
global.fetch = fetchMock as any;

beforeEach(() => {
  fetchMock.mockReset();
  process.env.API_BASE_URL = 'http://api.test';
  process.env.ADMIN_SERVICE_TOKEN = 'svc-token';
});

describe('adminFetch', () => {
  it('adds the X-Admin-Service-Token header', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ ok: 1 }), { status: 200 }));
    await adminFetch('/admin/kyc', { adminId: 'admin-uuid' });
    expect(fetchMock).toHaveBeenCalledWith(
      'http://api.test/admin/kyc',
      expect.objectContaining({
        headers: expect.objectContaining({
          'X-Admin-Service-Token': 'svc-token',
          'X-Admin-Id': 'admin-uuid',
        }),
      }),
    );
  });

  it('throws on 401', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }));
    await expect(adminFetch('/admin/kyc', { adminId: 'a' })).rejects.toThrow(/401/);
  });

  it('parses JSON response on 200', async () => {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ items: [1, 2] }), { status: 200 }));
    const r = await adminFetch<{ items: number[] }>('/admin/kyc', { adminId: 'a' });
    expect(r.items).toEqual([1, 2]);
  });
});
```

- [ ] **Step 4: Run, expect FAIL**

```bash
cd apps/admin && pnpm test admin-api
```

- [ ] **Step 5: Implement `apps/admin/lib/admin-api.ts`**

```typescript
type FetchOpts = {
  adminId: string;
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
};

export async function adminFetch<T = unknown>(path: string, opts: FetchOpts): Promise<T> {
  const base = process.env.API_BASE_URL;
  const token = process.env.ADMIN_SERVICE_TOKEN;
  if (!base) throw new Error('API_BASE_URL is not set');
  if (!token) throw new Error('ADMIN_SERVICE_TOKEN is not set');

  const res = await fetch(`${base}${path}`, {
    method: opts.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Service-Token': token,
      'X-Admin-Id': opts.adminId,
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    cache: 'no-store',
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`admin-api ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}
```

- [ ] **Step 6: Run, expect PASS**

```bash
cd apps/admin && pnpm test admin-api
```

- [ ] **Step 7: Create `apps/admin/app/kyc/page.tsx`**

```tsx
import Link from 'next/link';
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';
import { KycTable } from './components/KycTable';

type KycRow = {
  id: string;
  userId: string;
  docType: 'permis' | 'cni' | 'passport';
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

export default async function KycListPage() {
  const session = await auth();
  const adminId = (session?.user as any)?.id ?? '';
  const items = await adminFetch<KycRow[]>('/admin/kyc?status=pending', { adminId });

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      <header className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-semibold text-cp-cocoa">KYC en attente ({items.length})</h1>
        <span className="text-sm text-cp-cocoa-3">{session?.user?.email}</span>
      </header>
      <KycTable items={items} />
    </main>
  );
}
```

- [ ] **Step 8: Create `apps/admin/app/kyc/components/KycTable.tsx`**

```tsx
import Link from 'next/link';

type Row = { id: string; docType: 'permis'|'cni'|'passport'; status: string; createdAt: string };

export function KycTable({ items }: { items: Row[] }) {
  if (!items.length) {
    return <p className="text-cp-cocoa-3 italic">Aucune soumission en attente.</p>;
  }
  return (
    <table className="w-full text-sm border-collapse">
      <thead>
        <tr className="text-left border-b border-[var(--cp-line)]">
          <th className="py-3 font-semibold">ID</th>
          <th className="py-3 font-semibold">Document</th>
          <th className="py-3 font-semibold">Soumis le</th>
          <th className="py-3"></th>
        </tr>
      </thead>
      <tbody>
        {items.map((r) => (
          <tr key={r.id} className="border-b border-[var(--cp-line)] hover:bg-cp-cream-2">
            <td className="py-3 font-mono text-xs">{r.id.slice(0, 8)}</td>
            <td className="py-3">{r.docType}</td>
            <td className="py-3 text-cp-cocoa-3">{new Date(r.createdAt).toLocaleString('fr-FR')}</td>
            <td className="py-3 text-right">
              <Link href={`/kyc/${r.id}`} className="rounded-full bg-cp-cocoa text-cp-cream px-3 py-1 text-xs">
                Examiner
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

- [ ] **Step 9: Run tests + smoke**

```bash
cd apps/admin && pnpm test
# Expected: 3 tests pass
```

- [ ] **Step 10: Commit**

```bash
git add apps/admin
git commit -m "feat(admin): backend proxy lib + KYC list page + table component"
```

---

## Task 4: KYC detail page + approve/reject actions

**Files:**
- Create: `apps/admin/app/kyc/[id]/page.tsx`
- Create: `apps/admin/app/kyc/[id]/actions.ts` (Server Actions for approve/reject)
- Create: `apps/admin/app/kyc/[id]/components/KycDetailView.tsx`
- Create: `apps/admin/app/kyc/[id]/components/RejectReasonModal.tsx`

- [ ] **Step 1: Create `apps/admin/app/kyc/[id]/actions.ts`**

```typescript
'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';

export async function approveKyc(kycId: string): Promise<{ ok: true }> {
  const session = await auth();
  const adminId = (session?.user as any)?.id;
  if (!adminId) throw new Error('not_authenticated');

  await adminFetch(`/admin/kyc/${kycId}/approve`, { adminId, method: 'PATCH' });
  revalidatePath('/kyc');
  return { ok: true };
}

export async function rejectKyc(kycId: string, reason: string): Promise<{ ok: true }> {
  const session = await auth();
  const adminId = (session?.user as any)?.id;
  if (!adminId) throw new Error('not_authenticated');
  if (!reason || reason.trim().length === 0) throw new Error('reason_required');

  await adminFetch(`/admin/kyc/${kycId}/reject`, { adminId, method: 'PATCH', body: { reason } });
  revalidatePath('/kyc');
  return { ok: true };
}
```

- [ ] **Step 2: Create `apps/admin/app/kyc/[id]/page.tsx`**

```tsx
import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { adminFetch } from '@/lib/admin-api';
import { KycDetailView } from './components/KycDetailView';

type KycDetail = {
  id: string;
  userId: string;
  docType: 'permis' | 'cni' | 'passport';
  docFrontUrl: string;
  docBackUrl: string | null;
  selfieUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
};

export default async function KycDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();
  const adminId = (session?.user as any)?.id ?? '';
  const detail = await adminFetch<KycDetail | null>(`/admin/kyc/${id}`, { adminId });
  if (!detail) notFound();
  if (detail.status !== 'pending') {
    redirect('/kyc');
  }

  return (
    <main className="max-w-6xl mx-auto px-6 py-10">
      <h1 className="text-2xl font-semibold text-cp-cocoa mb-6">KYC #{detail.id.slice(0, 8)}</h1>
      <KycDetailView detail={detail} />
    </main>
  );
}
```

- [ ] **Step 3: Create `apps/admin/app/kyc/[id]/components/RejectReasonModal.tsx`**

```tsx
'use client';

import { useState, useTransition } from 'react';
import { rejectKyc } from '../actions';
import { useRouter } from 'next/navigation';

const presets = [
  'Photo floue',
  'Document expiré',
  'Numéro illisible',
  'Sélfie ne correspond pas au document',
];

export function RejectReasonModal({ kycId, onClose }: { kycId: string; onClose: () => void }) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    if (!reason.trim()) { setError('Raison requise'); return; }
    startTransition(async () => {
      try {
        await rejectKyc(kycId, reason.trim());
        router.push('/kyc');
      } catch (e: any) {
        setError(e.message);
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-cp-cocoa/40 p-4">
      <div className="bg-white rounded-cp-lg max-w-md w-full p-6 space-y-4">
        <h3 className="text-lg font-semibold text-cp-cocoa">Raison du rejet</h3>
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button key={p} type="button" onClick={() => setReason(p)}
                    className="text-xs rounded-full bg-cp-cream-2 px-3 py-1 hover:bg-cp-cream-3">
              {p}
            </button>
          ))}
        </div>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4}
                  className="w-full rounded-cp border border-[var(--cp-line)] px-3 py-2 text-sm"
                  placeholder="Détails de la raison" />
        {error && <p className="text-sm text-cp-bad">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={pending}
                  className="rounded-full px-4 py-2 text-sm text-cp-cocoa-3">Annuler</button>
          <button type="button" onClick={submit} disabled={pending}
                  className="rounded-full bg-cp-bad text-white px-4 py-2 text-sm font-semibold disabled:opacity-50">
            {pending ? 'Rejet…' : 'Rejeter'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create `apps/admin/app/kyc/[id]/components/KycDetailView.tsx`**

```tsx
'use client';

import { useState, useTransition } from 'react';
import Image from 'next/image';
import { approveKyc } from '../actions';
import { RejectReasonModal } from './RejectReasonModal';
import { useRouter } from 'next/navigation';

type Detail = {
  id: string; userId: string; docType: string;
  docFrontUrl: string; docBackUrl: string | null; selfieUrl: string;
  status: string; createdAt: string;
};

export function KycDetailView({ detail }: { detail: Detail }) {
  const router = useRouter();
  const [showReject, setShowReject] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const onApprove = () => {
    startTransition(async () => {
      setError(null);
      try {
        await approveKyc(detail.id);
        router.push('/kyc');
      } catch (e: any) { setError(e.message); }
    });
  };

  return (
    <div className="grid md:grid-cols-3 gap-8">
      <div className="md:col-span-2 space-y-4">
        <div>
          <h2 className="text-sm uppercase tracking-wider text-cp-cocoa-3 font-mono mb-2">Document recto</h2>
          <div className="relative aspect-[3/2] bg-cp-cream-2 rounded-cp-lg overflow-hidden">
            <Image src={detail.docFrontUrl} alt="Document recto" fill style={{ objectFit: 'contain' }} sizes="800px" />
          </div>
        </div>
        {detail.docBackUrl && (
          <div>
            <h2 className="text-sm uppercase tracking-wider text-cp-cocoa-3 font-mono mb-2">Document verso</h2>
            <div className="relative aspect-[3/2] bg-cp-cream-2 rounded-cp-lg overflow-hidden">
              <Image src={detail.docBackUrl} alt="Document verso" fill style={{ objectFit: 'contain' }} sizes="800px" />
            </div>
          </div>
        )}
        <div>
          <h2 className="text-sm uppercase tracking-wider text-cp-cocoa-3 font-mono mb-2">Selfie</h2>
          <div className="relative aspect-square max-w-md bg-cp-cream-2 rounded-cp-lg overflow-hidden">
            <Image src={detail.selfieUrl} alt="Selfie" fill style={{ objectFit: 'cover' }} sizes="500px" />
          </div>
        </div>
      </div>
      <aside className="space-y-3">
        <p className="text-sm"><span className="font-semibold">Type :</span> {detail.docType}</p>
        <p className="text-sm"><span className="font-semibold">Soumise :</span> {new Date(detail.createdAt).toLocaleString('fr-FR')}</p>
        <p className="text-sm"><span className="font-semibold">User ID :</span> <span className="font-mono">{detail.userId.slice(0, 8)}</span></p>
        <div className="pt-4 space-y-2">
          <button type="button" onClick={onApprove} disabled={pending}
                  className="w-full rounded-full bg-cp-ok text-white py-2 font-semibold disabled:opacity-50">
            {pending ? 'Approbation…' : '✓ Approuver'}
          </button>
          <button type="button" onClick={() => setShowReject(true)} disabled={pending}
                  className="w-full rounded-full bg-cp-bad text-white py-2 font-semibold disabled:opacity-50">
            ✗ Rejeter
          </button>
          {error && <p className="text-sm text-cp-bad">{error}</p>}
        </div>
      </aside>
      {showReject && <RejectReasonModal kycId={detail.id} onClose={() => setShowReject(false)} />}
    </div>
  );
}
```

- [ ] **Step 5: Smoke test (requires apps/api running + seeded KYC)**

This task can only be smoke-tested end-to-end once `apps/api` is up and at least one user has submitted a KYC. Validate manually after Plan 4 mobile flow.

For now, verify it compiles:

```bash
cd apps/admin && pnpm typecheck && pnpm build
```

Expected: build succeeds, standalone output present.

- [ ] **Step 6: Commit**

```bash
git add apps/admin
git commit -m "feat(admin): KYC detail page with approve/reject + RejectReasonModal"
```

---

## Task 5: Smoke test + Docker

**Files:** none modified.

- [ ] **Step 1: Docker build**

```bash
docker build -f apps/admin/Dockerfile -t carpool/admin:dev .
```

Expected: succeeds.

- [ ] **Step 2: End-to-end smoke (requires apps/api running)**

```bash
# Terminal 1: postgres + api
docker compose -f infra/docker-compose.dev.yml up -d postgres
cd apps/api && pnpm dev  # in another terminal

# Terminal 2: seed an admin if not done
cd apps/admin
DATABASE_URL=postgresql://carpool:carpool@localhost:5432/carpool \
  SEED_ADMIN_EMAIL=admin@carpool.app SEED_ADMIN_PASSWORD=changeme123 \
  pnpm seed:admin

# Terminal 2: run admin
pnpm dev

# Browser: http://localhost:3001 → /login → admin@carpool.app / changeme123 → /kyc (empty list expected)
```

- [ ] **Step 3: Commit any minor fixes**

(If everything works, no commit.)

---

## Acceptance criteria summary

- `apps/admin` builds and runs in dev mode on `:3001`
- Auth.js v5 credentials provider works against `admin_users` table
- `/login` form authenticates, redirects to `/kyc` on success
- `/kyc` lists pending submissions from `apps/api` via `adminFetch`
- `/kyc/[id]` displays photos (Cloudinary URLs) + approve/reject buttons
- Approve action calls `PATCH /admin/kyc/:id/approve` with X-Admin-Service-Token and X-Admin-Id headers
- Reject action opens modal with reason presets + custom textarea
- Docker image builds and runs successfully
- Seed script creates first admin user idempotently
- 3 tests for `admin-api` lib pass

---

*Plan 3/5 — peut être exécuté en parallèle du Plan 4 (mobile) puisque les deux dépendent du Plan 2 (api). Pour gagner du temps, lancer admin + mobile en parallèle si tu as la bande passante.*
