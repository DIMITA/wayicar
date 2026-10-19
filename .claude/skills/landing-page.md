---
name: landing-page-prelaunch
domain: dev
level: avance
project: carPool / WayiCar
description: Construire et déployer la landing page pre-launch de carPool en Next.js 15 (App Router, standalone) — architecture monorepo Turborepo, pages persona-first complètes, collecte waitlist via Drizzle + Postgres, confirmation WhatsApp/SMS via Twilio, compteur live SSE + pg_notify, déployé sur Hetzner via Docker Compose. Live avant le Sprint 1 (1er juin 2026). Design system carPool complet (palette Earth, Bricolage Grotesque, PatternBars, tokens partagés).
---

# Landing Page Pre-launch — carPool

## Contexte

La landing est le seul deliverable du Sprint 00 (25–31 mai 2026). Elle précède l'app Flutter de plusieurs semaines et joue deux rôles :

- **Court terme** : collecter une waitlist qualifiée (hosts + locataires) segmentée par rôle et ville, avant le lancement.
- **Long terme** : la fondation infrastructurelle (VPS Hetzner + Docker Compose + Postgres) est réutilisée dès le Sprint 1 pour le backend NestJS.

KPI exit : landing live, **50+ inscrits avant le 1er juin** (stretch 200).

L'implémentation diverge significativement de la version initiale du document : Supabase est remplacé par Postgres en conteneur, next-intl assure le bilinguisme dès le sprint 00, chaque persona est une page complète (pas un toggle), et la confirmation WhatsApp passe par Twilio (pas Meta Cloud API direct — migration prévue Sprint 1+).

---

## Stack

- **Next.js 15** App Router, build `output: standalone`
- **React 19** Server Components par défaut
- **Tailwind CSS** + variables CSS `--cp-*`
- **next-intl** — bilinguisme FR + EN (`/fr`, `/en`)
- **Drizzle ORM** + `node-postgres` (pg)
- **Postgres 16** en Docker container (jamais Supabase)
- **Twilio** — WhatsApp sandbox + fallback SMS
- **Plausible** — analytics privacy-first
- **Docker Compose + Nginx + certbot** — déploiement Hetzner VPS

---

## Architecture du monorepo

```
carPool/
├── apps/
│   └── web/                              Next.js 15 App Router (standalone build)
│       ├── app/
│       │   ├── [locale]/                 segment next-intl : fr | en
│       │   │   ├── layout.tsx            fonts + NextIntlClientProvider
│       │   │   ├── page.tsx              persona Propriétaire (défaut)
│       │   │   ├── locataire/page.tsx    persona Locataire (FR)
│       │   │   ├── guest/page.tsx        persona Guest (EN)
│       │   │   └── opengraph-image.tsx   OG dynamique @vercel/og
│       │   ├── actions/
│       │   │   └── waitlist.ts           Server Action submitWaitlist
│       │   ├── api/
│       │   │   ├── counter/stream/route.ts  SSE (pg_notify → client)
│       │   │   ├── counter/route.ts      GET count (fallback polling)
│       │   │   └── healthcheck/route.ts  smoke test Docker
│       │   └── globals.css               @tailwind directives + :root CSS vars
│       ├── components/
│       │   ├── Navbar.tsx                Client — logo + TabSwitcher + langue
│       │   ├── TabSwitcher.tsx           Client — liens persona, état usePathname
│       │   ├── Hero.tsx                  Server — headline + CTA, prop persona
│       │   ├── ValueProps.tsx            Server — 3 props de valeur par persona
│       │   ├── TrustBand.tsx             Server — chips + logos FedaPay/Wave/…
│       │   ├── WaitlistForm.tsx          Client — RHF + zod + Server Action
│       │   ├── StickyCTA.tsx             Client — mobile-only IntersectionObserver
│       │   ├── LiveCounter.tsx           Client — EventSource SSE + fallback poll
│       │   ├── Footer.tsx                Server — CGU/contact + switch langue
│       │   └── brand/
│       │       ├── CarPoolWordmark.tsx
│       │       ├── CarIllustration.tsx
│       │       └── PatternBar.tsx
│       ├── messages/
│       │   ├── fr.json
│       │   └── en.json
│       ├── lib/
│       │   ├── db.ts                     Drizzle + pg.Pool singleton + getInitialCount
│       │   ├── schema.ts                 tables waitlist + notif_log (Drizzle Kit)
│       │   ├── migrations/               drizzle-kit generated SQL
│       │   ├── phone.ts                  normalisation E.164 (libphonenumber-js)
│       │   ├── twilio.ts                 WhatsApp sandbox + fallback SMS
│       │   ├── analytics.ts              Plausible custom events
│       │   ├── rate-limit.ts             in-memory LRU (3/IP/heure)
│       │   └── routes.ts                 personaPath, detectPersona, switchLocale
│       ├── Dockerfile                    multi-stage build, output standalone
│       ├── next.config.ts
│       └── tailwind.config.ts            consomme @carpool/design-tokens
│
├── packages/
│   └── design-tokens/
│       └── src/
│           ├── colors.ts                 palette Earth (cocoa, terra, sage, …)
│           ├── typography.ts             variables de font
│           ├── patterns.ts               chevron/dots/tri (CSS background strings)
│           └── index.ts
│
├── infra/
│   ├── docker-compose.yml                web + postgres + nginx + certbot + backup
│   ├── nginx/sites/carpool.conf          TLS, gzip, SSE unbuffered
│   ├── postgres/bootstrap.sql            extensions + trigger pg_notify
│   └── deploy.sh                         build image → push ghcr.io → SSH pull
│
└── .github/workflows/
    ├── ci.yml                            lint + typecheck + tests sur PR
    └── deploy.yml                        build Docker → push registry → SSH pull
```

---

## Routes & i18n

### Tableau des routes

| URL | Persona | Langue |
|-----|---------|--------|
| `/fr` | Propriétaire (host) | FR |
| `/fr/locataire` | Locataire (guest) | FR |
| `/en` | Host | EN |
| `/en/guest` | Guest | EN |

La route `/` redirige vers `/fr` (middleware next-intl).

### Slugs de persona par locale (`apps/web/i18n.ts`)

```typescript
export const personaSlugs = {
  fr: { host: '', guest: 'locataire' },
  en: { host: '', guest: 'guest' },
} as const;
```

Le persona `host` n'a pas de slug — il occupe la racine de chaque locale (`/fr`, `/en`). Le persona `guest` est au sous-chemin localisé.

### Helpers de route (`apps/web/lib/routes.ts`)

```typescript
export function personaPath(locale: Locale, persona: Persona): string {
  const slug = personaSlugs[locale][persona];
  return slug ? `/${locale}/${slug}` : `/${locale}`;
}

export function detectPersona(pathname: string, locale: Locale): Persona {
  const guestSlug = personaSlugs[locale].guest;
  return pathname.endsWith(`/${guestSlug}`) || pathname.endsWith(`/${guestSlug}/`)
    ? 'guest'
    : 'host';
}

export function switchLocale(currentPath: string, currentLocale: Locale, newLocale: Locale): string {
  const persona = detectPersona(currentPath, currentLocale);
  return personaPath(newLocale, persona);
}
```

### Architecture persona-first complète

Chaque page (`/fr`, `/fr/locataire`, `/en`, `/en/guest`) est une page **complète** : hero adapté au persona, value props adaptées, même formulaire (rôle pré-rempli). La navbar et le footer sont partagés dans le layout `app/[locale]/layout.tsx`. Le `TabSwitcher` dans la navbar navigue entre les deux personas de la même locale — c'est une navigation réelle (Link Next.js), pas un toggle client-side.

---

## Composants clés

| Composant | Type | Responsabilité |
|-----------|------|----------------|
| `Navbar.tsx` | Client | Logo `CarPoolWordmark` + `TabSwitcher` (centré, desktop) + switch de langue (Link) + CTA waitlist |
| `TabSwitcher.tsx` | Client | Tabs Propriétaire / Locataire basés sur `usePathname`, naviguation par `Link` |
| `Hero.tsx` | Server | Headline + sous-titre + CTA — textes i18n par `persona` (host/guest), `PatternBar` en accent |
| `ValueProps.tsx` | Server | 3 cards de proposition de valeur adaptées au persona courant |
| `TrustBand.tsx` | Server | Chips de confiance (KYC, caution escrow, mobile money) + bande de logos opérateurs statiques |
| `WaitlistForm.tsx` | Client | `react-hook-form` + zod, soumit via Server Action `submitWaitlist`, rôle pré-rempli depuis prop `initialRole` |
| `StickyCTA.tsx` | Client | Barre mobile-only fixée en bas ; `IntersectionObserver` sur `#waitlist` — se cache quand le formulaire est visible |
| `LiveCounter.tsx` | Client | Nombre initial rendu côté serveur, `EventSource` SSE pour updates ; bascule sur polling 5s si SSE échoue |
| `Footer.tsx` | Server | Liens CGU / Confidentialité / Contact + `PatternBar` + switch de langue |

**Principe** : tout est Server Component par défaut. Les Client Components sont les 4 qui ont besoin de JS interactif (Navbar, WaitlistForm, StickyCTA, LiveCounter). Bundle JS minimal → Lighthouse perf > 90 mobile.

---

## Soumission du formulaire

### Flux

```
WaitlistForm (Client)
  RHF + zod validation locale
  └─► Server Action: submitWaitlist(values)
        1. zod parse serveur (re-validation)
        2. honeypot check (bot silencieux)
        3. normalizeAOFPhone → E.164 (libphonenumber-js)
        4. rate-limit check (3/IP/heure, LRU mémoire)
        5. Drizzle INSERT INTO waitlist
           ON CONFLICT (phone) DO NOTHING RETURNING id
        ├── CONFLICT (déjà inscrit) → return { ok: true, alreadyRegistered: true }
        └── INSERT réussi
              ├── sendWaitlistConfirmation (fire & forget)
              │     Twilio WhatsApp sandbox → fallback SMS
              │     log dans notif_log
              └── return { ok: true, alreadyRegistered: false }

WaitlistForm
  └─► trackEvent('waitlist_submit', { role, city, locale, duplicate })
      Plausible custom event
```

### Server Action (`apps/web/app/actions/waitlist.ts`)

La Server Action accepte `{ phone, role, city, locale, utm?, honeypot? }`. Elle renvoie `SubmitResult` :

```typescript
type SubmitResult =
  | { ok: true; alreadyRegistered: boolean; counter?: number }
  | { ok: false; error: 'invalid_input' | 'invalid_phone' | 'rate_limited' | 'server_error'; retryable?: boolean };
```

### Schéma Drizzle (`apps/web/lib/schema.ts`)

```typescript
export const waitlist = pgTable('waitlist', {
  id:          uuid('id').primaryKey().defaultRandom(),
  phone:       text('phone').notNull().unique(),          // E.164
  role:        text('role').notNull(),                    // host | guest | both
  city:        text('city').notNull(),                    // dakar | abidjan | other
  locale:      text('locale').notNull().default('fr'),    // fr | en
  utmSource:   text('utm_source'),
  utmCampaign: text('utm_campaign'),
  utmMedium:   text('utm_medium'),
  createdAt:   timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (t) => ({
  createdAtIdx: index('waitlist_created_at_idx').on(t.createdAt.desc()),
  roleCheck:    check('waitlist_role_check', sql`${t.role} in ('host','guest','both')`),
}));

export const notifLog = pgTable('notif_log', {
  id:            uuid('id').primaryKey().defaultRandom(),
  waitlistId:    uuid('waitlist_id').references(() => waitlist.id, { onDelete: 'cascade' }),
  channel:       text('channel').notNull(),   // whatsapp | sms
  status:        text('status').notNull(),    // sent | failed
  providerMsgid: text('provider_msgid'),
  error:         text('error'),
  createdAt:     timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
```

### Confirmation Twilio (`apps/web/lib/twilio.ts`)

```typescript
export async function sendWaitlistConfirmation({ phone, locale, city }: Input): Promise<Output> {
  // 1) tente WhatsApp sandbox (TWILIO_WHATSAPP_FROM = "whatsapp:+14155238886")
  try {
    const r = await client().messages.create({
      from: process.env.TWILIO_WHATSAPP_FROM,
      to: `whatsapp:${phone}`,
      body: body(locale, city),
    });
    return { ok: true, channel: 'whatsapp', sid: r.sid };
  } catch (waErr) {
    // 2) fallback SMS (TWILIO_SMS_FROM)
    try {
      const r = await client().messages.create({
        from: process.env.TWILIO_SMS_FROM,
        to: phone,
        body: body(locale, city),
      });
      return { ok: true, channel: 'sms', sid: r.sid };
    } catch (smsErr) {
      return { ok: false, channel: 'both', error: '...' };
    }
  }
}
```

Variables d'environnement requises : `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_WHATSAPP_FROM`, `TWILIO_SMS_FROM`.

La migration vers Meta Cloud API est prévue au Sprint 1 — voir `whatsapp-business-api.md`.

---

## Compteur live

### Mécanisme SSE + pg_notify

```
Postgres TRIGGER (bootstrap.sql)
  ON INSERT INTO waitlist → pg_notify('waitlist_inserted', '')

Route Handler GET /api/counter/stream
  - pool.connect() → client dédié
  - LISTEN waitlist_inserted
  - à chaque notification : SELECT count(*)::int FROM waitlist
  - envoie SSE event: count avec la valeur
  - keepalive ping /25s pour maintenir la connexion

Client LiveCounter.tsx
  - new EventSource('/api/counter/stream')
  - addEventListener('count', …) → setState
  - onerror → ferme SSE, bascule sur polling setInterval(5000)
```

### Configuration Nginx pour SSE (`infra/nginx/sites/carpool.conf`)

Le chemin `/api/counter/stream` nécessite une config spéciale pour ne pas être bufférisé :

```nginx
location /api/counter/stream {
  proxy_pass http://web:3000;
  proxy_http_version 1.1;
  proxy_set_header Connection "";
  proxy_buffering off;
  proxy_cache off;
  proxy_read_timeout 24h;
}
```

### Initialisation SSR

Le composant `StickyCTA` reçoit `initialCount` depuis le Server Component parent, lui-même calculé par `getInitialCount()` dans `apps/web/lib/db.ts` (requête SQL directe). `LiveCounter` s'hydrate sur cette valeur initiale puis connecte l'EventSource.

---

## Snippets de design system

### Design tokens (`packages/design-tokens/src/colors.ts`)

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
```

### Variables CSS (`apps/web/app/globals.css`)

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
}

* { box-sizing: border-box; }
```

Les couleurs de la palette (cocoa, terra, sage, etc.) sont des valeurs Tailwind via l'extension `tailwind.config.ts` — pas des variables CSS. Seuls `--cp-line` et `--cp-line-2` sont des variables CSS (utilisées en `border-[var(--cp-line)]`).

### Extension Tailwind (`apps/web/tailwind.config.ts`)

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

### CarPoolWordmark (`apps/web/components/brand/CarPoolWordmark.tsx`)

Importe les couleurs depuis `@carpool/design-tokens` — pas de valeurs codées en dur.

```tsx
import { colors } from '@carpool/design-tokens';

export function CarPoolMark({ size = 40, dark = false }: { size?: number; dark?: boolean }) {
  const fg = dark ? colors.cream : colors.cocoa;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M20 2 L38 20 L20 38 L2 20 Z" fill={fg} />
      <path d="M20 9 L31 20 L20 31 L9 20 Z" fill={colors.terra} />
      <circle cx="20" cy="20" r="3" fill={fg} />
    </svg>
  );
}

export function CarPoolWordmark({ size = 28, dark = false }: { size?: number; dark?: boolean }) {
  const fg = dark ? colors.cream : colors.cocoa;
  return (
    <span className="inline-flex items-center gap-2">
      <CarPoolMark size={size} dark={dark} />
      <span
        className="font-display font-bold tracking-tight"
        style={{ fontSize: size * 0.85, color: fg, letterSpacing: '-0.04em' }}
      >
        car<span style={{ color: colors.terra }}>Pool</span>
      </span>
    </span>
  );
}
```

### PatternBar (`apps/web/components/brand/PatternBar.tsx`)

Consomme `patterns` depuis `@carpool/design-tokens`. Trois variantes : `chevron`, `dots`, `tri`.

```tsx
import { patterns, type PatternKind } from '@carpool/design-tokens';

export function PatternBar({
  kind = 'chevron',
  color = 'currentColor',
  height = 16,
  className = '',
}: {
  kind?: PatternKind;
  color?: string;
  height?: number;
  className?: string;
}) {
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

---

## Déploiement

Le build produit une image Docker (multi-stage, `output: standalone`) poussée sur `ghcr.io`. Le déploiement s'effectue par SSH sur le VPS Hetzner : le script `infra/deploy.sh` tire la nouvelle image, relance `docker compose up -d --pull always`, et exécute le conteneur `migrate` pour appliquer les migrations Drizzle en attente. Nginx (conteneur) assure la terminaison TLS via Let's Encrypt (certbot renew automatique toutes les 12h). Un conteneur `backup` dump Postgres quotidiennement vers un volume.

Variables d'environnement à configurer sur le VPS (fichier `.env` dans le dossier infra) :

```
DATABASE_URL=postgres://user:password@postgres:5432/carpool
TWILIO_ACCOUNT_SID=ACxxx
TWILIO_AUTH_TOKEN=xxx
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_SMS_FROM=+1xxxxxxxxxx
NEXT_PUBLIC_PLAUSIBLE_DOMAIN=carpool.app
NEXT_PUBLIC_APP_URL=https://carpool.app
WEB_IMAGE=ghcr.io/org/carpool-web:latest
POSTGRES_USER=carpool
POSTGRES_PASSWORD=xxx
POSTGRES_DB=carpool
```

---

## Références

- `docs/superpowers/specs/2026-05-22-sprint-00-landing-design.md` — spec complète avec diagrammes et schémas SQL
- `docs/superpowers/plans/2026-05-22-sprint-00-landing.md` — plan d'exécution (tâches 1-30)
- `.claude/skills/whatsapp-business-api.md` — plan de migration Twilio → Meta Cloud API (Sprint 1+)
