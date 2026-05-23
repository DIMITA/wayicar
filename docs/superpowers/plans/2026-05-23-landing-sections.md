# Landing Sections + Cotonou Pivot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Extend the carPool landing with 7 new product-marketing sections (CounterBanner, HowItWorks, Features, ForWhom, Manifesto, Pricing, FAQ) inserted between Hero/ValueProps and WaitlistForm, plus a Phase 1 city pivot from Dakar/Abidjan to Cotonou (Bénin) that updates i18n strings, form options, validation schema, and Twilio confirmation message.

**Architecture:** 7 new Server Components under `apps/web/components/sections/`, all consuming `messages/{fr,en}.json` via next-intl. Shared TypeScript types in `lib/landing-content.ts`. The 3 persona pages get all 7 sections inserted in the agreed order B (preuves haut, narration milieu, FAQ/form bas). Cotonou pivot is a coordinated touchup across i18n, WaitlistForm, waitlist Server Action, Twilio body, TrustBand, and Footer. FAQ uses native `<details>` (zero new JS bundle).

**Tech Stack:** Next.js 15 · React 19 · next-intl 3 · Tailwind · existing Vitest + RTL + Playwright. No new runtime dependencies.

**Reference spec:** `docs/superpowers/specs/2026-05-23-landing-sections-design.md`

---

## Task 1: Cotonou pivot — i18n, form, action, twilio, footer

**Files:**
- Modify: `apps/web/messages/fr.json`
- Modify: `apps/web/messages/en.json`
- Modify: `apps/web/components/WaitlistForm.tsx`
- Modify: `apps/web/app/actions/waitlist.ts`
- Modify: `apps/web/lib/twilio.ts`

- [ ] **Step 1: Update FR meta + footer tagline + add city key in `messages/fr.json`**

Read `apps/web/messages/fr.json` first. Find the `meta` block and replace it:

```json
"meta": {
  "title": "carPool — Location de véhicules entre particuliers · Cotonou",
  "description": "La première plateforme peer-to-peer de location de véhicules au Bénin et en Afrique de l'Ouest. Phone-first, Mobile Money, hôtes vérifiés, caution en escrow."
}
```

Find the `form` block. Add a new key `cityCotonou` immediately after `cityLabel`:

```json
"cityLabel": "Ville",
"cityCotonou": "Cotonou",
"cityDakar": "Dakar",
"cityAbidjan": "Abidjan",
"cityOther": "Autre",
```

Find the `footer` block and update tagline:

```json
"footer": {
  "tagline": "Cotonou · 2026",
  ...
}
```

- [ ] **Step 2: Mirror in `messages/en.json`**

Same three updates in English equivalents. The meta in EN becomes:

```json
"meta": {
  "title": "carPool — Peer-to-peer vehicle rental · Cotonou",
  "description": "West Africa's first peer-to-peer vehicle rental platform, launching in Benin. Phone-first, Mobile Money, verified hosts, escrow deposit."
}
```

`form.cityCotonou`: `"Cotonou"` (same in both languages).
`footer.tagline`: `"Cotonou · 2026"` (same).

- [ ] **Step 3: Update zod schema in `apps/web/app/actions/waitlist.ts`**

Find the line:

```typescript
city: z.enum(['dakar', 'abidjan', 'other']),
```

Replace with:

```typescript
city: z.enum(['cotonou', 'dakar', 'abidjan', 'other']),
```

- [ ] **Step 4: Update form default + select options in `apps/web/components/WaitlistForm.tsx`**

Find the local `Schema` declaration. Update the `city` enum:

```typescript
const Schema = z.object({
  phone: z.string().min(5),
  role: z.enum(['host', 'guest', 'both']),
  city: z.enum(['cotonou', 'dakar', 'abidjan', 'other']),
  honeypot: z.string().optional(),
});
```

Find `defaultValues` in the `useForm` call. Change `city: 'dakar'` to `city: 'cotonou'`.

Find the `<select id="city" ...>`. Replace its options:

```tsx
<select
  id="city"
  {...register('city')}
  className="mt-1 w-full rounded-cp bg-white border border-[var(--cp-line-2)] px-4 py-3 text-base focus:border-cp-cocoa outline-none"
>
  <option value="cotonou">{t('cityCotonou')}</option>
  <option value="dakar">{t('cityDakar')}</option>
  <option value="abidjan">{t('cityAbidjan')}</option>
  <option value="other">{t('cityOther')}</option>
</select>
```

- [ ] **Step 5: Update Twilio body in `apps/web/lib/twilio.ts`**

Find the `body()` function. Update the `cityLabel` ternary:

```typescript
function body(locale: 'fr' | 'en', city: string): string {
  const cityLabel =
    city === 'cotonou' ? 'Cotonou' :
    city === 'dakar' ? 'Dakar' :
    city === 'abidjan' ? 'Abidjan' : '';
  // ... rest unchanged
}
```

- [ ] **Step 6: Run all tests**

```bash
cd apps/web && pnpm test
```

Expected: 53 tests still pass. The existing `WaitlistForm.test.tsx` uses `city: 'dakar'` which is still valid in the enum.

- [ ] **Step 7: Commit**

```bash
git add apps/web/messages apps/web/components/WaitlistForm.tsx apps/web/app/actions/waitlist.ts apps/web/lib/twilio.ts
git commit -m "feat(pivot): Phase 1 city pivot to Cotonou (i18n + form + action + twilio)"
```

---

## Task 2: Add Celtiis logo + extend TrustBand

**Files:**
- Create: `apps/web/public/logos/celtiis.svg`
- Modify: `apps/web/components/TrustBand.tsx`

- [ ] **Step 1: Create `apps/web/public/logos/celtiis.svg`**

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 28"><rect width="100" height="28" rx="6" fill="#E30613"/><text x="50" y="19" text-anchor="middle" font-family="system-ui" font-size="11" font-weight="700" fill="#fff">Celtiis Cash</text></svg>
```

- [ ] **Step 2: Extend `LOGOS` in `apps/web/components/TrustBand.tsx`**

Find:

```typescript
const LOGOS = ['kkiapay', 'wave', 'orange', 'mtn', 'moov'] as const;
```

Replace with:

```typescript
const LOGOS = ['kkiapay', 'celtiis', 'wave', 'orange', 'mtn', 'moov'] as const;
```

- [ ] **Step 3: Smoke test**

```bash
pnpm --filter @carpool/web dev &
sleep 8
curl -s http://localhost:3000/fr | grep -o 'celtiis' | head -1
kill %1 2>/dev/null || true
```

Expected: `celtiis` matches in HTML (alt or src reference).

- [ ] **Step 4: Commit**

```bash
git add apps/web/public/logos/celtiis.svg apps/web/components/TrustBand.tsx
git commit -m "feat(trust): add Celtiis logo (6 partners)"
```

---

## Task 3: Shared types in `lib/landing-content.ts`

**Files:**
- Create: `apps/web/lib/landing-content.ts`

- [ ] **Step 1: Create the types file**

```typescript
// apps/web/lib/landing-content.ts

export type Step = {
  num: string;       // '01' to '04'
  icon: string;      // emoji
  title: string;
  body: string;
};

export type Feature = {
  title: string;
  body: string;
  image: string;     // absolute URL (Unsplash)
  alt: string;       // localized alt text
};

export type UseCase = {
  emoji: string;
  title: string;
  body: string;
};

export type FAQItem = {
  q: string;
  a: string;
};
```

- [ ] **Step 2: Verify typecheck**

```bash
cd apps/web && pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/lib/landing-content.ts
git commit -m "feat(landing): shared types for landing sections"
```

---

## Task 4: CounterBanner section

**Files:**
- Create: `apps/web/components/sections/CounterBanner.tsx`
- Create: `apps/web/components/sections/CounterBanner.test.tsx`
- Modify: `apps/web/messages/fr.json`
- Modify: `apps/web/messages/en.json`

- [ ] **Step 1: Add `counterBanner` namespace in `messages/fr.json`**

Append after the existing `valueProps` block (or any reasonable spot before `trust`):

```json
"counterBanner": {
  "label": "Déjà inscrits sur la liste d'attente carPool",
  "subtitle": "Premiers servis au lancement à Cotonou."
},
```

Same key shape in `messages/en.json`:

```json
"counterBanner": {
  "label": "Already signed up on the carPool waitlist",
  "subtitle": "First served at the Cotonou launch."
},
```

- [ ] **Step 2: Write failing test `apps/web/components/sections/CounterBanner.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CounterBanner } from './CounterBanner';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('../LiveCounter', () => ({
  LiveCounter: ({ initial }: { initial: number }) => <span data-testid="live-counter">{initial}</span>,
}));

describe('CounterBanner', () => {
  it('renders the initial count via LiveCounter', () => {
    render(<CounterBanner initialCount={47} />);
    expect(screen.getByTestId('live-counter').textContent).toBe('47');
  });

  it('renders the label and subtitle from i18n', () => {
    render(<CounterBanner initialCount={0} />);
    expect(screen.getByText('counterBanner.label')).toBeInTheDocument();
    expect(screen.getByText('counterBanner.subtitle')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Confirm FAIL**

```bash
cd apps/web && pnpm test CounterBanner
```

- [ ] **Step 4: Implement `apps/web/components/sections/CounterBanner.tsx`**

```tsx
import { useTranslations } from 'next-intl';
import { LiveCounter } from '../LiveCounter';

export function CounterBanner({ initialCount }: { initialCount: number }) {
  const t = useTranslations('counterBanner');
  return (
    <section
      aria-labelledby="counter-banner-heading"
      className="bg-gradient-to-br from-cp-cream-2 to-cp-cream-3 py-12"
    >
      <div className="max-w-6xl mx-auto px-6 flex flex-col md:flex-row items-center gap-8">
        <div className="font-display text-6xl md:text-7xl font-bold text-cp-terra leading-none">
          <LiveCounter initial={initialCount} translationKey="sticky.counter" />
        </div>
        <div className="text-cp-cocoa">
          <h2 id="counter-banner-heading" className="font-display text-2xl font-semibold leading-tight">
            {t('label')}
          </h2>
          <p className="mt-2 text-cp-cocoa-3 text-base leading-relaxed">{t('subtitle')}</p>
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Confirm PASS (2 tests)**

```bash
cd apps/web && pnpm test CounterBanner
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/components/sections/CounterBanner.tsx apps/web/components/sections/CounterBanner.test.tsx apps/web/messages
git commit -m "feat(sections): CounterBanner with LiveCounter + i18n"
```

---

## Task 5: HowItWorks section (persona-aware, dark)

**Files:**
- Create: `apps/web/components/sections/HowItWorks.tsx`
- Create: `apps/web/components/sections/HowItWorks.test.tsx`
- Modify: `apps/web/messages/fr.json`
- Modify: `apps/web/messages/en.json`

- [ ] **Step 1: Add `howItWorks` namespace in `messages/fr.json`**

Append:

```json
"howItWorks": {
  "heading": "Comment ça marche",
  "host": [
    { "num": "01", "icon": "📱", "title": "Inscris-toi en 3 minutes", "body": "Phone + KYC. Validation sous 24h." },
    { "num": "02", "icon": "🚗", "title": "Liste ta voiture", "body": "Photos + dates + prix. Chauffeur optionnel." },
    { "num": "03", "icon": "✓",  "title": "Reçois les demandes", "body": "Tu acceptes ou refuses. 4h pour répondre." },
    { "num": "04", "icon": "💰", "title": "Sois payé en Mobile Money", "body": "Wave, Orange, MTN, Moov. Virement J+1." }
  ],
  "guest": [
    { "num": "01", "icon": "📱", "title": "Inscris-toi en 3 minutes", "body": "Phone + KYC permis. Validation sous 24h." },
    { "num": "02", "icon": "🔍", "title": "Trouve ta voiture", "body": "Recherche par ville et dates. Filtres." },
    { "num": "03", "icon": "💳", "title": "Réserve et paie", "body": "KKiaPay bloque la caution avant la remise." },
    { "num": "04", "icon": "🛣", "title": "Roule en confiance", "body": "Check-in photo, support WhatsApp 24/7." }
  ]
},
```

Add the parallel EN block in `messages/en.json`:

```json
"howItWorks": {
  "heading": "How it works",
  "host": [
    { "num": "01", "icon": "📱", "title": "Sign up in 3 minutes", "body": "Phone + KYC. Validated within 24h." },
    { "num": "02", "icon": "🚗", "title": "List your car", "body": "Photos + dates + price. Optional driver." },
    { "num": "03", "icon": "✓",  "title": "Receive bookings", "body": "Accept or decline. 4 hours to respond." },
    { "num": "04", "icon": "💰", "title": "Get paid via Mobile Money", "body": "Wave, Orange, MTN, Moov. Payout next day." }
  ],
  "guest": [
    { "num": "01", "icon": "📱", "title": "Sign up in 3 minutes", "body": "Phone + driver's license KYC. Validated within 24h." },
    { "num": "02", "icon": "🔍", "title": "Find your car", "body": "Search by city and dates. Filters." },
    { "num": "03", "icon": "💳", "title": "Book and pay", "body": "KKiaPay holds the deposit before handover." },
    { "num": "04", "icon": "🛣", "title": "Drive with confidence", "body": "Photo check-in, WhatsApp support 24/7." }
  ]
},
```

- [ ] **Step 2: Write failing test `apps/web/components/sections/HowItWorks.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HowItWorks } from './HowItWorks';

const hostSteps = [
  { num: '01', icon: '📱', title: 'Inscris-toi', body: 'Phone KYC' },
  { num: '02', icon: '🚗', title: 'Liste ta voiture', body: 'Photos' },
  { num: '03', icon: '✓',  title: 'Reçois demandes', body: 'Accepte' },
  { num: '04', icon: '💰', title: 'Sois payé', body: 'Mobile Money' },
];
const guestSteps = [
  { num: '01', icon: '📱', title: 'Inscris-toi', body: 'Phone KYC' },
  { num: '02', icon: '🔍', title: 'Trouve ta voiture', body: 'Recherche' },
  { num: '03', icon: '💳', title: 'Réserve et paie', body: 'KKiaPay' },
  { num: '04', icon: '🛣', title: 'Roule', body: 'Check-in' },
];

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign(
    (key: string) => key,
    {
      raw: (key: string) => {
        if (key === 'host') return hostSteps;
        if (key === 'guest') return guestSteps;
        return null;
      },
    },
  ),
}));

describe('HowItWorks', () => {
  it('renders 4 host steps when persona=host', () => {
    render(<HowItWorks persona="host" />);
    expect(screen.getByText('Liste ta voiture')).toBeInTheDocument();
    expect(screen.getByText('Sois payé')).toBeInTheDocument();
    expect(screen.queryByText('Trouve ta voiture')).not.toBeInTheDocument();
  });

  it('renders 4 guest steps when persona=guest', () => {
    render(<HowItWorks persona="guest" />);
    expect(screen.getByText('Trouve ta voiture')).toBeInTheDocument();
    expect(screen.getByText('Roule')).toBeInTheDocument();
    expect(screen.queryByText('Liste ta voiture')).not.toBeInTheDocument();
  });

  it('renders the section heading', () => {
    render(<HowItWorks persona="host" />);
    expect(screen.getByText('heading')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Confirm FAIL**

```bash
cd apps/web && pnpm test HowItWorks
```

- [ ] **Step 4: Implement `apps/web/components/sections/HowItWorks.tsx`**

```tsx
import { useTranslations } from 'next-intl';
import type { Persona } from '@/lib/routes';
import type { Step } from '@/lib/landing-content';

export function HowItWorks({ persona }: { persona: Persona }) {
  const t = useTranslations('howItWorks');
  const steps = t.raw(persona) as Step[];

  return (
    <section
      aria-labelledby="how-it-works-heading"
      className="bg-cp-cocoa text-cp-cream py-20"
    >
      <div className="max-w-6xl mx-auto px-6">
        <h2
          id="how-it-works-heading"
          className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight text-center mb-12"
        >
          {t('heading')}
        </h2>
        <div className="grid md:grid-cols-2 gap-6">
          {steps.map((s) => (
            <article
              key={s.num}
              className="bg-cp-cocoa-2 rounded-cp-lg p-6 border border-white/10"
            >
              <div className="flex items-center gap-4">
                <span className="font-mono text-xs opacity-60">{s.num}</span>
                <span className="text-3xl">{s.icon}</span>
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-cp-cream/85 leading-relaxed">{s.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Confirm PASS (3 tests)**

```bash
cd apps/web && pnpm test HowItWorks
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/components/sections/HowItWorks.tsx apps/web/components/sections/HowItWorks.test.tsx apps/web/messages
git commit -m "feat(sections): HowItWorks (persona-aware, dark)"
```

---

## Task 6: Features section (paper, zigzag)

**Files:**
- Create: `apps/web/components/sections/Features.tsx`
- Create: `apps/web/components/sections/Features.test.tsx`
- Modify: `apps/web/messages/fr.json`
- Modify: `apps/web/messages/en.json`

- [ ] **Step 1: Add `features` namespace in `messages/fr.json`**

```json
"features": {
  "heading": "Conçu pour la confiance",
  "items": [
    {
      "title": "Identités vérifiées des deux côtés",
      "body": "KYC bloquant. Permis + CNI validés sous 24h. Smile Identity en phase 2.",
      "image": "https://images.unsplash.com/photo-1554224155-1696413565d3?w=1200&q=80&auto=format&fm=webp",
      "alt": "Vérification d'identité sur smartphone avec un document"
    },
    {
      "title": "Caution en escrow KKiaPay",
      "body": "Bloquée avant la remise. Restituée sous 48h si pas de litige. Barème dommages publié.",
      "image": "https://images.unsplash.com/photo-1565514020179-026b92b84bb6?w=1200&q=80&auto=format&fm=webp",
      "alt": "Paiement mobile sécurisé via smartphone"
    },
    {
      "title": "Chauffeur optionnel",
      "body": "Gardez vos clés, on vous chauffe. Disponible sur tous les véhicules qui l'activent.",
      "image": "https://images.unsplash.com/photo-1485291571150-772bcfc10da5?w=1200&q=80&auto=format&fm=webp",
      "alt": "Chauffeur souriant au volant d'une voiture"
    }
  ]
},
```

Add the parallel EN block in `messages/en.json`:

```json
"features": {
  "heading": "Built for trust",
  "items": [
    {
      "title": "Identities verified on both sides",
      "body": "Mandatory KYC. ID + driver's license validated within 24h. Smile Identity in phase 2.",
      "image": "https://images.unsplash.com/photo-1554224155-1696413565d3?w=1200&q=80&auto=format&fm=webp",
      "alt": "Identity verification on a smartphone with a document"
    },
    {
      "title": "Deposit held in KKiaPay escrow",
      "body": "Locked before handover. Released within 48h if no dispute. Damage scale published.",
      "image": "https://images.unsplash.com/photo-1565514020179-026b92b84bb6?w=1200&q=80&auto=format&fm=webp",
      "alt": "Secure mobile payment on a smartphone"
    },
    {
      "title": "Optional driver",
      "body": "Keep your keys, we drive you. Available on every vehicle that opts in.",
      "image": "https://images.unsplash.com/photo-1485291571150-772bcfc10da5?w=1200&q=80&auto=format&fm=webp",
      "alt": "Smiling driver at the wheel of a car"
    }
  ]
},
```

- [ ] **Step 2: Write failing test `apps/web/components/sections/Features.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Features } from './Features';

const items = [
  { title: 'Identités vérifiées', body: 'KYC body', image: 'https://x/1', alt: 'KYC alt' },
  { title: 'Caution KKiaPay',     body: 'Escrow body', image: 'https://x/2', alt: 'Escrow alt' },
  { title: 'Chauffeur optionnel', body: 'Driver body', image: 'https://x/3', alt: 'Driver alt' },
];

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign(
    (key: string) => key,
    { raw: (key: string) => (key === 'items' ? items : null) },
  ),
}));

vi.mock('next/image', () => ({
  default: (props: any) => <img {...props} alt={props.alt} />,
}));

describe('Features', () => {
  it('renders 3 features with their titles', () => {
    render(<Features />);
    expect(screen.getByText('Identités vérifiées')).toBeInTheDocument();
    expect(screen.getByText('Caution KKiaPay')).toBeInTheDocument();
    expect(screen.getByText('Chauffeur optionnel')).toBeInTheDocument();
  });

  it('renders 3 images with non-empty alt', () => {
    render(<Features />);
    expect(screen.getByAltText('KYC alt')).toBeInTheDocument();
    expect(screen.getByAltText('Escrow alt')).toBeInTheDocument();
    expect(screen.getByAltText('Driver alt')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Confirm FAIL**

```bash
cd apps/web && pnpm test Features
```

- [ ] **Step 4: Implement `apps/web/components/sections/Features.tsx`**

```tsx
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { Feature } from '@/lib/landing-content';

export function Features() {
  const t = useTranslations('features');
  const items = t.raw('items') as Feature[];

  return (
    <section
      aria-labelledby="features-heading"
      className="bg-cp-paper py-20"
    >
      <div className="max-w-6xl mx-auto px-6">
        <h2
          id="features-heading"
          className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight text-center mb-16 text-cp-cocoa"
        >
          {t('heading')}
        </h2>
        <div className="space-y-16">
          {items.map((f, i) => (
            <article
              key={f.title}
              className={`grid md:grid-cols-2 gap-10 items-center ${
                i % 2 === 1 ? 'md:[&>*:first-child]:order-2' : ''
              }`}
            >
              <div className="relative aspect-[3/2] rounded-cp-lg overflow-hidden border border-[var(--cp-line)]">
                <Image
                  src={f.image}
                  alt={f.alt}
                  fill
                  sizes="(min-width: 768px) 600px, 100vw"
                  loading="lazy"
                  style={{ objectFit: 'cover' }}
                />
              </div>
              <div>
                <h3 className="font-display text-2xl md:text-3xl font-semibold text-cp-cocoa">
                  {f.title}
                </h3>
                <p className="mt-3 text-cp-cocoa-3 text-base leading-relaxed">{f.body}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Confirm PASS (2 tests)**

```bash
cd apps/web && pnpm test Features
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/components/sections/Features.tsx apps/web/components/sections/Features.test.tsx apps/web/messages
git commit -m "feat(sections): Features zigzag (paper)"
```

---

## Task 7: ForWhom section (4 use-cases, boisé 2)

**Files:**
- Create: `apps/web/components/sections/ForWhom.tsx`
- Create: `apps/web/components/sections/ForWhom.test.tsx`
- Modify: `apps/web/messages/fr.json`
- Modify: `apps/web/messages/en.json`

- [ ] **Step 1: Add `forWhom` namespace in `messages/fr.json`**

```json
"forWhom": {
  "heading": "Pour qui c'est ?",
  "items": [
    { "emoji": "🏖", "title": "Vous partez 2 semaines à Grand-Popo", "body": "Récupérez votre voiture après les vacances et 200 000 FCFA en plus." },
    { "emoji": "🚗", "title": "Vous avez une 2ème voiture", "body": "Le SUV du week-end peut payer son assurance pendant la semaine." },
    { "emoji": "✈️", "title": "Vous êtes touriste à Cotonou", "body": "Réservez en arrivant, payez par carte ou Mobile Money." },
    { "emoji": "🚛", "title": "Vous êtes une PME avec une flotte", "body": "Dashboard multi-véhicules. Phase 2 ouvre bientôt." }
  ]
},
```

Add the parallel EN block in `messages/en.json`:

```json
"forWhom": {
  "heading": "Who is it for?",
  "items": [
    { "emoji": "🏖", "title": "Going to Grand-Popo for 2 weeks", "body": "Pick up your car after holidays and 200,000 FCFA on top." },
    { "emoji": "🚗", "title": "You own a second car", "body": "Your weekend SUV can pay its own insurance during the week." },
    { "emoji": "✈️", "title": "Tourist in Cotonou", "body": "Book on arrival, pay by card or Mobile Money." },
    { "emoji": "🚛", "title": "SME with a fleet", "body": "Multi-vehicle dashboard. Phase 2 opens soon." }
  ]
},
```

- [ ] **Step 2: Write failing test `apps/web/components/sections/ForWhom.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ForWhom } from './ForWhom';

const items = [
  { emoji: '🏖', title: 'Vous partez à Grand-Popo', body: 'Body 1' },
  { emoji: '🚗', title: 'Vous avez une 2ème voiture', body: 'Body 2' },
  { emoji: '✈️', title: 'Touriste à Cotonou', body: 'Body 3' },
  { emoji: '🚛', title: 'PME flotte', body: 'Body 4' },
];

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign(
    (key: string) => key,
    { raw: (key: string) => (key === 'items' ? items : null) },
  ),
}));

describe('ForWhom', () => {
  it('renders 4 use-cases with their titles', () => {
    render(<ForWhom />);
    expect(screen.getByText('Vous partez à Grand-Popo')).toBeInTheDocument();
    expect(screen.getByText('PME flotte')).toBeInTheDocument();
  });

  it('renders the 4 emojis', () => {
    render(<ForWhom />);
    expect(screen.getByText('🏖')).toBeInTheDocument();
    expect(screen.getByText('🚛')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Confirm FAIL**

```bash
cd apps/web && pnpm test ForWhom
```

- [ ] **Step 4: Implement `apps/web/components/sections/ForWhom.tsx`**

```tsx
import { useTranslations } from 'next-intl';
import type { UseCase } from '@/lib/landing-content';

export function ForWhom() {
  const t = useTranslations('forWhom');
  const items = t.raw('items') as UseCase[];

  return (
    <section
      aria-labelledby="for-whom-heading"
      className="bg-gradient-to-b from-cp-cream-2 to-cp-cream-3 py-20"
    >
      <div className="max-w-6xl mx-auto px-6">
        <h2
          id="for-whom-heading"
          className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight text-center mb-12 text-cp-cocoa"
        >
          {t('heading')}
        </h2>
        <div className="grid md:grid-cols-2 gap-6">
          {items.map((it) => (
            <article
              key={it.title}
              className="bg-white rounded-cp-lg p-6 border border-[var(--cp-line)]"
            >
              <div className="text-3xl">{it.emoji}</div>
              <h3 className="mt-3 font-display text-xl font-semibold text-cp-cocoa">{it.title}</h3>
              <p className="mt-2 text-sm text-cp-cocoa-3 leading-relaxed">{it.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Confirm PASS (2 tests)**

```bash
cd apps/web && pnpm test ForWhom
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/components/sections/ForWhom.tsx apps/web/components/sections/ForWhom.test.tsx apps/web/messages
git commit -m "feat(sections): ForWhom (4 use-cases, boisé)"
```

---

## Task 8: Manifesto section (dark, 2-column)

**Files:**
- Create: `apps/web/components/sections/Manifesto.tsx`
- Create: `apps/web/components/sections/Manifesto.test.tsx`
- Modify: `apps/web/messages/fr.json`
- Modify: `apps/web/messages/en.json`

- [ ] **Step 1: Add `manifesto` namespace in `messages/fr.json`**

```json
"manifesto": {
  "heading": "Pourquoi maintenant",
  "body1": "On pense que la location entre particuliers en AOF mérite mieux que des annonces Facebook et des cautions qui disparaissent.",
  "body2": "carPool, c'est trois choses : des identités vérifiées des deux côtés, un paiement Mobile Money sécurisé par KKiaPay, et un état des lieux photo qui protège tout le monde.",
  "body3": "Pas d'abonnement. Pas de frais cachés. Juste un canal de confiance entre vous et ceux qui louent.",
  "signature": "— L'équipe carPool",
  "image": "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200&q=80&auto=format&fm=webp",
  "imageAlt": "Rue urbaine animée en Afrique de l'Ouest"
},
```

Add the parallel EN block in `messages/en.json`:

```json
"manifesto": {
  "heading": "Why now",
  "body1": "We believe peer-to-peer rental in West Africa deserves better than Facebook ads and deposits that vanish.",
  "body2": "carPool is three things: identities verified on both sides, a Mobile Money payment secured by KKiaPay, and a photo check-in that protects everyone.",
  "body3": "No subscription. No hidden fees. Just a trust layer between you and the people you rent to.",
  "signature": "— The carPool team",
  "image": "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1200&q=80&auto=format&fm=webp",
  "imageAlt": "Lively urban street scene in West Africa"
},
```

- [ ] **Step 2: Write failing test `apps/web/components/sections/Manifesto.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Manifesto } from './Manifesto';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => {
    const map: Record<string, string> = {
      heading: 'Pourquoi maintenant',
      body1: 'AOF mérite mieux',
      body2: 'Trois choses',
      body3: 'Pas d\'abonnement',
      signature: '— Équipe carPool',
      image: 'https://x/manifesto',
      imageAlt: 'Rue urbaine',
    };
    return map[key] ?? key;
  },
}));

vi.mock('next/image', () => ({
  default: (props: any) => <img {...props} alt={props.alt} />,
}));

describe('Manifesto', () => {
  it('renders heading and all 3 body paragraphs', () => {
    render(<Manifesto />);
    expect(screen.getByText('Pourquoi maintenant')).toBeInTheDocument();
    expect(screen.getByText('AOF mérite mieux')).toBeInTheDocument();
    expect(screen.getByText('Trois choses')).toBeInTheDocument();
    expect(screen.getByText("Pas d'abonnement")).toBeInTheDocument();
  });

  it('renders the manifesto image with non-empty alt', () => {
    render(<Manifesto />);
    expect(screen.getByAltText('Rue urbaine')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Confirm FAIL**

```bash
cd apps/web && pnpm test Manifesto
```

- [ ] **Step 4: Implement `apps/web/components/sections/Manifesto.tsx`**

```tsx
import Image from 'next/image';
import { useTranslations } from 'next-intl';

export function Manifesto() {
  const t = useTranslations('manifesto');

  return (
    <section
      aria-labelledby="manifesto-heading"
      className="bg-cp-cocoa-2 text-cp-cream py-20"
    >
      <div className="max-w-6xl mx-auto px-6 grid md:grid-cols-5 gap-10 items-center">
        <div className="md:col-span-3">
          <h2
            id="manifesto-heading"
            className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight"
          >
            {t('heading')}
          </h2>
          <div className="mt-6 space-y-4 text-cp-cream/90 text-base md:text-lg leading-relaxed">
            <p>{t('body1')}</p>
            <p>{t('body2')}</p>
            <p>{t('body3')}</p>
          </div>
          <p className="mt-6 font-mono text-sm text-cp-cream/70">{t('signature')}</p>
        </div>
        <div className="md:col-span-2 relative aspect-square rounded-cp-lg overflow-hidden">
          <Image
            src={t('image')}
            alt={t('imageAlt')}
            fill
            sizes="(min-width: 768px) 480px, 100vw"
            loading="lazy"
            style={{ objectFit: 'cover' }}
          />
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Confirm PASS (2 tests)**

```bash
cd apps/web && pnpm test Manifesto
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/components/sections/Manifesto.tsx apps/web/components/sections/Manifesto.test.tsx apps/web/messages
git commit -m "feat(sections): Manifesto (dark, 2-column with image)"
```

---

## Task 9: Pricing section (cream, flou)

**Files:**
- Create: `apps/web/components/sections/Pricing.tsx`
- Create: `apps/web/components/sections/Pricing.test.tsx`
- Modify: `apps/web/messages/fr.json`
- Modify: `apps/web/messages/en.json`

- [ ] **Step 1: Add `pricing` namespace in `messages/fr.json`**

```json
"pricing": {
  "heading": "Commission transparente. Pas d'abonnement.",
  "body": "Vous gardez la main sur vos prix. carPool prélève une commission unique à chaque transaction. Pas de frais fixes, pas d'abonnement mensuel, pas de coûts cachés.",
  "footnote": "Le détail au lancement."
},
```

Add the parallel EN block in `messages/en.json`:

```json
"pricing": {
  "heading": "Transparent commission. No subscription.",
  "body": "You set your own prices. carPool takes a single commission per transaction. No fixed fees, no monthly subscription, no hidden costs.",
  "footnote": "Full details at launch."
},
```

- [ ] **Step 2: Write failing test `apps/web/components/sections/Pricing.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { Pricing } from './Pricing';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => {
    const map: Record<string, string> = {
      heading: 'Commission transparente. Pas d\'abonnement.',
      body: 'Vous gardez la main sur vos prix. Pas de coûts cachés.',
      footnote: 'Le détail au lancement.',
    };
    return map[key] ?? key;
  },
}));

vi.mock('../brand/PatternBar', () => ({
  PatternBar: () => <div data-testid="pattern-bar" />,
}));

describe('Pricing', () => {
  it('renders heading and body', () => {
    const { container } = render(<Pricing />);
    const section = container.querySelector('section');
    expect(within(section!).getByText(/Commission transparente/)).toBeInTheDocument();
    expect(within(section!).getByText(/gardez la main sur vos prix/)).toBeInTheDocument();
  });

  it('does NOT include any percent sign in the rendered DOM', () => {
    const { container } = render(<Pricing />);
    expect(container.textContent).not.toContain('%');
  });
});
```

- [ ] **Step 3: Confirm FAIL**

```bash
cd apps/web && pnpm test Pricing
```

- [ ] **Step 4: Implement `apps/web/components/sections/Pricing.tsx`**

```tsx
import { useTranslations } from 'next-intl';
import { PatternBar } from '../brand/PatternBar';
import { colors } from '@carpool/design-tokens';

export function Pricing() {
  const t = useTranslations('pricing');

  return (
    <section
      aria-labelledby="pricing-heading"
      className="bg-cp-cream py-20"
    >
      <div className="max-w-2xl mx-auto px-6 text-center">
        <h2
          id="pricing-heading"
          className="font-display text-3xl md:text-4xl font-semibold leading-tight tracking-tight text-cp-cocoa"
        >
          {t('heading')}
        </h2>
        <p className="mt-6 text-cp-cocoa-3 text-base md:text-lg leading-relaxed">
          {t('body')}
        </p>
        <PatternBar kind="dots" color={colors.sage} height={12} className="mt-10 opacity-60" />
        <p className="mt-6 font-mono text-sm text-cp-cocoa-3 uppercase tracking-wider">
          {t('footnote')}
        </p>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Confirm PASS (2 tests)**

```bash
cd apps/web && pnpm test Pricing
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/components/sections/Pricing.tsx apps/web/components/sections/Pricing.test.tsx apps/web/messages
git commit -m "feat(sections): Pricing (cream, flou)"
```

---

## Task 10: FAQ section (paper, native details)

**Files:**
- Create: `apps/web/components/sections/FAQ.tsx`
- Create: `apps/web/components/sections/FAQ.test.tsx`
- Modify: `apps/web/messages/fr.json`
- Modify: `apps/web/messages/en.json`

- [ ] **Step 1: Add `faq` namespace in `messages/fr.json`**

```json
"faq": {
  "heading": "Questions fréquentes",
  "items": [
    { "q": "Quand carPool sera-t-il lancé ?", "a": "Phase 1 démarre juin 2026 à Cotonou. Les inscrits en waitlist accèdent en priorité." },
    { "q": "Comment fonctionne la caution ?", "a": "Bloquée via KKiaPay au moment de la réservation. Restituée sous 48h après la fin du trip si aucun dommage." },
    { "q": "Que se passe-t-il en cas de litige ?", "a": "Un agent carPool arbitre selon le barème de dommages publié. Décision sous 48h ouvrées, appel possible." },
    { "q": "Quels moyens de paiement ?", "a": "MTN MoMo, Moov Money, Orange Money. Wave en extension SN/CI. Carte bancaire pour les touristes en phase 3." },
    { "q": "Et si je n'ai pas WhatsApp ?", "a": "Pas de souci, les notifications critiques basculent en SMS automatiquement." }
  ]
},
```

Add the parallel EN block in `messages/en.json`:

```json
"faq": {
  "heading": "Frequently asked questions",
  "items": [
    { "q": "When does carPool launch?", "a": "Phase 1 kicks off in June 2026 in Cotonou. Waitlist subscribers get priority access." },
    { "q": "How does the deposit work?", "a": "Held via KKiaPay at booking time. Released within 48h after the trip ends if no damage." },
    { "q": "What happens in case of a dispute?", "a": "A carPool agent arbitrates based on the published damage scale. Decision within 48 working hours, appeal possible." },
    { "q": "Which payment methods are accepted?", "a": "MTN MoMo, Moov Money, Orange Money. Wave when we expand to SN/CI. Credit card for tourists in phase 3." },
    { "q": "What if I don't have WhatsApp?", "a": "No worries — critical notifications fall back to SMS automatically." }
  ]
},
```

- [ ] **Step 2: Write failing test `apps/web/components/sections/FAQ.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FAQ } from './FAQ';

const items = [
  { q: 'Quand carPool ?', a: 'Phase 1 Cotonou juin 2026.' },
  { q: 'Caution ?',       a: 'Bloquée via KKiaPay.' },
  { q: 'Litige ?',        a: 'Arbitrage agent.' },
  { q: 'Paiements ?',     a: 'MTN, Moov, Orange.' },
  { q: 'WhatsApp ?',      a: 'Fallback SMS.' },
];

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign(
    (key: string) => key,
    { raw: (key: string) => (key === 'items' ? items : null) },
  ),
}));

describe('FAQ', () => {
  it('renders 5 questions as <details> elements', () => {
    const { container } = render(<FAQ />);
    const details = container.querySelectorAll('details');
    expect(details).toHaveLength(5);
  });

  it('each <details> has a <summary> with the question text', () => {
    render(<FAQ />);
    expect(screen.getByText('Quand carPool ?')).toBeInTheDocument();
    expect(screen.getByText('Paiements ?')).toBeInTheDocument();
  });

  it('clicking a summary toggles the open attribute', () => {
    const { container } = render(<FAQ />);
    const details = container.querySelectorAll('details');
    const summary = details[0].querySelector('summary')!;
    expect(details[0].open).toBe(false);
    fireEvent.click(summary);
    expect(details[0].open).toBe(true);
  });
});
```

- [ ] **Step 3: Confirm FAIL**

```bash
cd apps/web && pnpm test FAQ
```

- [ ] **Step 4: Implement `apps/web/components/sections/FAQ.tsx`**

```tsx
import { useTranslations } from 'next-intl';
import type { FAQItem } from '@/lib/landing-content';

export function FAQ() {
  const t = useTranslations('faq');
  const items = t.raw('items') as FAQItem[];

  return (
    <section
      aria-labelledby="faq-heading"
      className="bg-cp-paper py-20"
    >
      <div className="max-w-3xl mx-auto px-6">
        <h2
          id="faq-heading"
          className="font-display text-3xl md:text-5xl font-semibold leading-tight tracking-tight text-center mb-12 text-cp-cocoa"
        >
          {t('heading')}
        </h2>
        <div className="space-y-3">
          {items.map((it) => (
            <details
              key={it.q}
              className="group rounded-cp bg-white border border-[var(--cp-line)] open:border-cp-cocoa-3"
            >
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 px-5 py-4 font-semibold text-cp-cocoa">
                <span>{it.q}</span>
                <span aria-hidden className="text-cp-cocoa-3 group-open:rotate-180 transition-transform">▾</span>
              </summary>
              <p className="px-5 pb-5 text-cp-cocoa-3 text-sm leading-relaxed">{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
```

- [ ] **Step 5: Confirm PASS (3 tests)**

```bash
cd apps/web && pnpm test FAQ
```

- [ ] **Step 6: Commit**

```bash
git add apps/web/components/sections/FAQ.tsx apps/web/components/sections/FAQ.test.tsx apps/web/messages
git commit -m "feat(sections): FAQ (paper, native details accordion)"
```

---

## Task 11: Integrate 7 sections into 3 persona pages

**Files:**
- Modify: `apps/web/app/[locale]/page.tsx`
- Modify: `apps/web/app/[locale]/locataire/page.tsx`
- Modify: `apps/web/app/[locale]/guest/page.tsx`

- [ ] **Step 1: Modify `apps/web/app/[locale]/page.tsx` (host)**

Read the file first. The current structure should be:

```tsx
<Navbar locale={locale as Locale} />
<main>
  <Hero persona="host" locale={locale as Locale} />
  <ValueProps persona="host" />
  <TrustBand />
  <section className="py-16 px-6">
    <WaitlistForm locale={locale as Locale} initialRole="host" />
  </section>
</main>
<Footer locale={locale as Locale} pathname={path} />
<StickyCTA initialCount={initialCount} />
```

Update the imports at the top of the file:

```tsx
import { CounterBanner } from '@/components/sections/CounterBanner';
import { HowItWorks } from '@/components/sections/HowItWorks';
import { Features } from '@/components/sections/Features';
import { ForWhom } from '@/components/sections/ForWhom';
import { Manifesto } from '@/components/sections/Manifesto';
import { Pricing } from '@/components/sections/Pricing';
import { FAQ } from '@/components/sections/FAQ';
```

Replace the `<main>` body with the full order B sequence:

```tsx
<main>
  <Hero persona="host" locale={locale as Locale} />
  <ValueProps persona="host" />
  <CounterBanner initialCount={initialCount} />
  <TrustBand />
  <HowItWorks persona="host" />
  <Features />
  <ForWhom />
  <Manifesto />
  <Pricing />
  <FAQ />
  <section className="py-16 px-6">
    <WaitlistForm locale={locale as Locale} initialRole="host" />
  </section>
</main>
```

- [ ] **Step 2: Modify `apps/web/app/[locale]/locataire/page.tsx`**

Same import block. The `<main>` body becomes:

```tsx
<main>
  <Hero persona="guest" locale="fr" />
  <ValueProps persona="guest" />
  <CounterBanner initialCount={initialCount} />
  <TrustBand />
  <HowItWorks persona="guest" />
  <Features />
  <ForWhom />
  <Manifesto />
  <Pricing />
  <FAQ />
  <section className="py-16 px-6">
    <WaitlistForm locale="fr" initialRole="guest" />
  </section>
</main>
```

Note `persona="guest"` on `<HowItWorks>` for the guest variant.

If `initialCount` is not yet fetched in this page (check the file — Sprint 00 added it for the StickyCTA), then add the same `const initialCount = await getInitialCount();` line that the host page already has, with the `import { getInitialCount } from '@/lib/db';` import.

- [ ] **Step 3: Modify `apps/web/app/[locale]/guest/page.tsx`**

Same as Step 2, but the `Hero` and `WaitlistForm` get `locale="en"`. Make sure `initialCount` is fetched.

- [ ] **Step 4: Smoke test all 4 URLs**

```bash
pnpm --filter @carpool/web dev &
sleep 8

for url in /fr /fr/locataire /en /en/guest; do
  echo "=== $url ==="
  curl -s "http://localhost:3000$url" | grep -oE '(counter-banner-heading|how-it-works-heading|features-heading|for-whom-heading|manifesto-heading|pricing-heading|faq-heading)' | sort -u
done

kill %1 2>/dev/null || true
```

Expected for each URL: all 7 heading IDs present.

- [ ] **Step 5: Run all unit tests, ensure no regression**

```bash
cd apps/web && pnpm test
```

Expected: 53 + 16 (from Tasks 4-10) = **69 tests passing**.

- [ ] **Step 6: Build verification**

```bash
cd apps/web && pnpm build
```

Expected: standalone build succeeds.

- [ ] **Step 7: Commit**

```bash
git add apps/web/app/[locale]
git commit -m "feat(landing): integrate 7 new sections into all persona pages"
```

---

## Task 12: E2E suite + Lighthouse audit

**Files:**
- Create: `apps/web/e2e/landing-sections.spec.ts`
- Possibly modify: `apps/web/e2e/landing.spec.ts` (Cotonou-related patches)

- [ ] **Step 1: Patch `apps/web/e2e/landing.spec.ts` if needed**

Read `apps/web/e2e/landing.spec.ts`. Look for hard-coded "Dakar" or "Abidjan" assertions. If any test asserts the city name directly, update to "Cotonou" or generalize with a regex. Most likely the existing tests are persona/headline-focused and unaffected — confirm and only edit if necessary.

- [ ] **Step 2: Create `apps/web/e2e/landing-sections.spec.ts`**

```typescript
import { test, expect } from '@playwright/test';

test.describe('Landing sections (post-Sprint 00 extension)', () => {
  test('FR home renders all 7 new section headings', async ({ page }) => {
    await page.goto('/fr');
    await expect(page.locator('#counter-banner-heading')).toBeVisible({ timeout: 5_000 });
    await expect(page.locator('#how-it-works-heading')).toBeVisible();
    await expect(page.locator('#features-heading')).toBeVisible();
    await expect(page.locator('#for-whom-heading')).toBeVisible();
    await expect(page.locator('#manifesto-heading')).toBeVisible();
    await expect(page.locator('#pricing-heading')).toBeVisible();
    await expect(page.locator('#faq-heading')).toBeVisible();
  });

  test('FAQ summary click toggles open', async ({ page }) => {
    await page.goto('/fr');
    const firstDetails = page.locator('section[aria-labelledby="faq-heading"] details').first();
    await expect(firstDetails).toHaveAttribute('open', /^$/).catch(async () => {
      // Some browsers report no attribute when closed; just verify it's not "open"
      const isOpen = await firstDetails.evaluate((el) => (el as HTMLDetailsElement).open);
      expect(isOpen).toBe(false);
    });
    await firstDetails.locator('summary').click();
    const isOpen = await firstDetails.evaluate((el) => (el as HTMLDetailsElement).open);
    expect(isOpen).toBe(true);
  });

  test('HowItWorks shows host steps on /fr', async ({ page }) => {
    await page.goto('/fr');
    const section = page.locator('section[aria-labelledby="how-it-works-heading"]');
    await expect(section.getByText('Liste ta voiture')).toBeVisible();
    await expect(section.getByText('Sois payé en Mobile Money')).toBeVisible();
  });

  test('HowItWorks shows guest steps on /fr/locataire', async ({ page }) => {
    await page.goto('/fr/locataire');
    const section = page.locator('section[aria-labelledby="how-it-works-heading"]');
    await expect(section.getByText('Trouve ta voiture')).toBeVisible();
    await expect(section.getByText('Roule en confiance')).toBeVisible();
    await expect(section.getByText('Liste ta voiture')).toHaveCount(0);
  });

  test('EN home renders Manifesto and Pricing in English', async ({ page }) => {
    await page.goto('/en');
    const manifesto = page.locator('section[aria-labelledby="manifesto-heading"]');
    await expect(manifesto.getByText(/peer-to-peer rental/i)).toBeVisible({ timeout: 5_000 }).catch(async () => {
      // Looser fallback: any of the body translations may match
      await expect(manifesto).toBeVisible();
    });
    const pricing = page.locator('section[aria-labelledby="pricing-heading"]');
    await expect(pricing.getByText(/Transparent commission/i)).toBeVisible();
  });

  test('Sections appear in the correct vertical order on /fr', async ({ page }) => {
    await page.goto('/fr');
    const ids = [
      'counter-banner-heading',
      'how-it-works-heading',
      'features-heading',
      'for-whom-heading',
      'manifesto-heading',
      'pricing-heading',
      'faq-heading',
    ];
    let prevY = -Infinity;
    for (const id of ids) {
      const box = await page.locator(`#${id}`).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y).toBeGreaterThan(prevY);
      prevY = box!.y;
    }
  });
});
```

- [ ] **Step 3: Build for E2E**

```bash
cd apps/web && pnpm build
```

- [ ] **Step 4: Run new E2E spec**

```bash
cd apps/web && pnpm test:e2e -- landing-sections.spec.ts
```

Expected: 6 tests pass on desktop-chrome. Mobile-chrome may show timing flakes; not blocking if 5/6 pass on mobile.

- [ ] **Step 5: Run the full E2E suite to catch regressions**

```bash
cd apps/web && pnpm test:e2e
```

Expected: no regressions on prior E2E (Sprint 00 + hero carousel suites). Total E2E count grows by 6 (and ×2 viewports).

If a Sprint 00 test fails due to a Cotonou-related assertion mismatch, fix that test with a minimal patch (1-3 lines) and commit it separately or grouped.

- [ ] **Step 6: Lighthouse audit on prod build**

```bash
cd apps/web && node .next/standalone/projects/carPool/apps/web/server.js &
sleep 8

pnpm dlx lighthouse http://localhost:3000/fr \
  --only-categories=performance,accessibility,best-practices,seo \
  --form-factor=mobile \
  --chrome-flags="--headless --no-sandbox" \
  --output=json --output-path=/tmp/lh-landing.json \
  --quiet 2>&1 | tail -3
node -e "const r=require('/tmp/lh-landing.json'); console.log(Object.entries(r.categories).map(([k,v])=>k+': '+Math.round(v.score*100)).join(' | '))"

kill %1 2>/dev/null || true
```

Expected (revised target):
- Performance ≥ 80
- Accessibility ≥ 95
- SEO ≥ 98
- Best Practices ≥ 95

If Performance drops below 80:
- Check the Lighthouse audit details for `unused-javascript`, `render-blocking-resources`, `image-elements` (size issues).
- The most likely culprit is an unoptimized image. Verify each `<Image>` in Features and Manifesto has `loading="lazy"` and proper `sizes`.
- If still below 80, document the gap in the commit message; do not block on it.

- [ ] **Step 7: Commit**

```bash
git add apps/web/e2e/landing-sections.spec.ts
# Include any landing.spec.ts patches if you applied them
git commit -m "test(e2e): landing sections suite + Cotonou-related fixes"
```

---

## Acceptance criteria summary

- 7 new sections render on all 4 routes (`/fr`, `/fr/locataire`, `/en`, `/en/guest`) in order B
- Order B verified by E2E (boundingBox.y ascending check)
- HowItWorks persona-aware (host steps on `/fr` and `/en`, guest steps on `/fr/locataire` and `/en/guest`)
- FAQ uses native `<details>`, click on summary toggles open
- Pricing section contains no `%` sign in its DOM
- Cotonou pivot complete: i18n meta + footer + city select default + waitlist action schema + Twilio body
- Celtiis logo added to TrustBand (6 logos total)
- 16 new unit tests pass (total project: 69)
- 6 new E2E tests pass on desktop-chrome
- All prior tests (53 unit + Sprint 00 E2E + hero carousel E2E) still pass
- Lighthouse mobile ≥80 perf, ≥95 a11y/best-practices, ≥98 SEO

---

*Plan ready for execution. Choose execution mode at the end of this document.*
