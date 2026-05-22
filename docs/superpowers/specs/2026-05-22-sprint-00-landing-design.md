# Sprint 00 — Landing pre-launch · Design spec

> Date de rédaction : 2026-05-22
> Sprint cible : Sprint 00 (25-31 mai 2026)
> Objectif : landing live avant le 1er juin, 50+ inscrits en waitlist.

---

## 1. Contexte et objectif

La landing carPool est le seul deliverable du Sprint 00. Elle précède l'app Flutter de plusieurs semaines (Sprint 1 démarre le 1er juin). Elle a deux rôles :

- **Court terme** : collecter une waitlist qualifiée (hosts + locataires) avant le lancement, segmentée par rôle et ville.
- **Long terme** : fondation infrastructurelle (VPS Hetzner + Docker Compose + Postgres) qui hébergera ensuite le backend NestJS dès le Sprint 1.

KPI exit : **landing live, 50+ inscrits avant le 1er juin** (objectif stretch 200).

Stack pour ce sprint uniquement : Next.js 14 SSG + Tailwind + Postgres containerisé + Twilio WhatsApp/SMS. Aucune dépendance à Flutter, NestJS, KKiaPay.

---

## 2. Décisions cadrantes

Décisions actées en brainstorming, par ordre d'impact :

| # | Décision | Alternative écartée |
|---|---|---|
| 1 | Monorepo Turborepo (`apps/web` + `packages/design-tokens` + `infra/`) | Repo Next.js séparé · sous-dossier dans `carPool/` |
| 2 | Bilingue FR + EN dès le sprint 00 via next-intl | FR seul · stub désactivé |
| 3 | WhatsApp via Twilio (sandbox immédiat) | Meta Cloud API direct (migration prévue plus tard) · 360dialog |
| 4 | Hero tabbed avec toggle Propriétaire/Locataire (default Propriétaire) | Hero séquentiel · hero coupé en deux |
| 5 | Persona-first complet : chaque persona = page complète, layout partagé (navbar/footer) | Tab hero uniquement · ordre des sections · pré-remplit form |
| 6 | Routes dédiées par persona/langue (`/fr`, `/fr/locataire`, `/en`, `/en/guest`) | Query param · client state pur |
| 7 | Trust band = chips + bande logos partenaires (KKiaPay, Wave, Orange, MTN, Moov) | Chips seuls · triple couche (process + chips + logos) |
| 8 | Form inline en bas + sticky CTA mobile avec compteur live | Inline seul · bottom sheet modale |
| 9 | **Postgres 16 en Docker container sur Hetzner** (drop Supabase) | Supabase · Vercel Postgres · Neon |
| 10 | Compteur live via **SSE + pg_notify**, fallback polling 5s | Supabase Realtime (incompatible) · WebSocket dédié · polling pur |
| 11 | Tout containerisé sur Hetzner (web + postgres + nginx + certbot) | Vercel + Postgres distant · hybride Vercel/Hetzner |

---

## 3. Architecture

### 3.1 Structure du monorepo

```
carPool/
├── apps/
│   └── web/                              Next.js 14 App Router (standalone build)
│       ├── app/
│       │   ├── [locale]/                 next-intl segment : fr | en
│       │   │   ├── layout.tsx            navbar + footer + tab switcher
│       │   │   ├── page.tsx              persona Propriétaire (default)
│       │   │   ├── locataire/page.tsx    persona Locataire (FR only path)
│       │   │   ├── guest/page.tsx        persona Guest (EN only path)
│       │   │   └── opengraph-image.tsx   OG dynamique via @vercel/og
│       │   ├── actions/
│       │   │   └── waitlist.ts           Server Action submitWaitlist
│       │   ├── api/
│       │   │   ├── counter/stream/route.ts  SSE endpoint (pg_notify → client)
│       │   │   ├── counter/route.ts      GET count (fallback polling)
│       │   │   └── healthcheck/route.ts  pour smoke test deploy
│       │   └── globals.css               import tokens depuis design-tokens
│       ├── components/
│       │   ├── Navbar.tsx                server, switch langue (Link)
│       │   ├── TabSwitcher.tsx           server, état basé sur usePathname
│       │   ├── Hero.tsx                  server, props : persona
│       │   ├── ValueProps.tsx            server, 3 props de valeur par persona
│       │   ├── TrustBand.tsx             server, chips + logos statiques SVG
│       │   ├── WaitlistForm.tsx          client, RHF + zod
│       │   ├── StickyCTA.tsx             client, IntersectionObserver
│       │   ├── LiveCounter.tsx           client, EventSource SSE
│       │   ├── Footer.tsx                server, switch langue + CGU/contact
│       │   └── brand/
│       │       ├── CarPoolWordmark.tsx
│       │       ├── CarIllustration.tsx
│       │       └── PatternBar.tsx
│       ├── messages/
│       │   ├── fr.json
│       │   └── en.json
│       ├── lib/
│       │   ├── db.ts                     Drizzle ORM + pg.Pool
│       │   ├── schema.ts                 Drizzle schema (waitlist, notif_log)
│       │   ├── migrations/               drizzle-kit generated migrations
│       │   │   └── 0000_init.sql         miroir de infra/postgres/init.sql
│       │   ├── phone.ts                  normalisation E.164 (libphonenumber-js)
│       │   ├── twilio.ts                 WhatsApp + fallback SMS
│       │   ├── analytics.ts              Plausible custom events
│       │   └── rate-limit.ts             in-memory LRU (next-rate-limit)
│       ├── Dockerfile                    multi-stage build, output standalone
│       ├── next.config.ts                output: 'standalone'
│       └── tailwind.config.ts            consomme design-tokens
│
├── packages/
│   └── design-tokens/
│       ├── src/
│       │   ├── colors.ts                 palette Earth en TS
│       │   ├── typography.ts             Bricolage + Geist + JetBrains
│       │   ├── patterns.ts               chevron/dots/tri (CSS strings)
│       │   └── index.ts
│       └── package.json
│
├── infra/
│   ├── docker-compose.yml                web + postgres + nginx + certbot
│   ├── nginx/
│   │   ├── nginx.conf                    TLS, gzip, cache statiques, HTTP/2
│   │   └── certs/                        Let's Encrypt (volume)
│   ├── postgres/
│   │   └── bootstrap.sql                 CREATE EXTENSION + pg_notify trigger (non géré par Drizzle)
│   └── deploy.sh                         SSH-based deploy script
│
├── .github/workflows/
│   ├── ci.yml                            lint + typecheck + tests sur PR
│   └── deploy.yml                        build Docker → push registry → SSH pull
│
├── carPool/                              EXISTANT — mockups JSX (intouché)
├── docs/
│   └── superpowers/specs/                ce document et les suivants
├── turbo.json
├── package.json                          workspaces : apps/*, packages/*
├── pnpm-workspace.yaml
└── .env.example
```

### 3.2 Routes finales

| URL | Persona | Langue | Contenu |
|---|---|---|---|
| `/` | redirige vers `/fr` | — | redirection 301 |
| `/fr` | Propriétaire | FR | hero host + value props host + trust + form |
| `/fr/locataire` | Locataire | FR | hero guest + value props guest + trust + form |
| `/en` | Host | EN | hero host + value props host + trust + form |
| `/en/guest` | Guest | EN | hero guest + value props guest + trust + form |

Navbar et footer sont rendus dans `app/[locale]/layout.tsx` — partagés entre les 2 personas d'une même langue. Le `TabSwitcher` est lui aussi dans le layout.

### 3.3 Infrastructure runtime (Hetzner)

```
                  ┌─────────────────────┐
                  │ Hetzner VPS 16GB    │
                  │ Ubuntu 24 + Docker  │
                  └──────────┬──────────┘
                             │
            ┌────────────────┼────────────────┐
            │                │                │
            ▼                ▼                ▼
       ┌─────────┐     ┌──────────┐    ┌──────────┐
       │ nginx   │     │ certbot  │    │ web      │
       │ 80/443  │◄────│ LE renew │    │ Next.js  │
       │ → web   │     │ cron     │    │ :3000    │
       └────┬────┘     └──────────┘    └────┬─────┘
            │                                │
            │ TLS termination                │ DATABASE_URL=postgres://...
            │ gzip + HTTP/2                  │
            │ static cache                   ▼
            │                          ┌──────────┐
            ▼                          │ postgres │
       (carpool.app)                   │ 16       │
                                       │ :5432    │
                                       │ volume   │
                                       └──────────┘
```

Tous les services sont définis dans `infra/docker-compose.yml`. Postgres n'est jamais exposé publiquement — accessible uniquement au conteneur `web` via le réseau Docker interne.

---

## 4. Composants

| Composant | Type | Responsabilité | Dépendances clés |
|---|---|---|---|
| `Navbar.tsx` | Server | Logo + sélecteur langue (Link Next.js, pas useState) | next-intl |
| `TabSwitcher.tsx` | Server | Liens vers `/[locale]` et `/[locale]/{locataire,guest}`, état actif basé sur `usePathname` | next-intl |
| `Hero.tsx` | Server | Headline + sous-titre + CTA, props `persona: 'host' \| 'guest'` | i18n messages |
| `ValueProps.tsx` | Server | 3 propositions de valeur par persona (icônes + texte) | i18n messages |
| `TrustBand.tsx` | Server | 3 chips + bande logos (KKiaPay, Wave, Orange, MTN, Moov) | SVG logos statiques dans `public/logos/` |
| `WaitlistForm.tsx` | Client | RHF + zod, soumet via Server Action, rôle pré-rempli selon persona courant | react-hook-form, zod |
| `StickyCTA.tsx` | Client | Mobile-only, IntersectionObserver pour disparaître quand le form est visible | LiveCounter |
| `LiveCounter.tsx` | Client | Compte initial SSR + EventSource SSE pour updates ; fallback polling 5s si SSE échoue | EventSource native |
| `Footer.tsx` | Server | Liens CGU/Confidentialité/Contact + switch langue + PatternBar tri | next-intl |

**Principe** : tout est Server Component par défaut. Les seuls Client Components sont ceux qui ont besoin de JS interactif (form, sticky observer, realtime). Conséquence : bundle JS minimal → Lighthouse perf > 90 mobile.

---

## 5. Data flow

### 5.1 Soumission du formulaire

```
Visiteur sur /fr (persona Propriétaire)
  │ remplit form : phone, role (pré-rempli = "host"), city
  │ submit → RHF + zod validation client
  ▼
Server Action : submitWaitlist(formData)
  1. zod parse côté serveur (re-validation, jamais faire confiance au client)
  2. normalise le numéro (libphonenumber-js → E.164)
  3. rate-limit check (3 / IP / heure)
  4. Drizzle INSERT INTO waitlist ON CONFLICT (phone) DO NOTHING RETURNING id
  ▼
  ┌─────────────────────────────┬─────────────────────────────┐
  │ ALREADY EXISTS              │ INSERTED                    │
  │ (RETURNING vide)            │ (RETURNING id)              │
  ▼                             ▼
Return                       Trigger Twilio (await sans bloquer en cas d'erreur)
  alreadyReg=true,            sendWaitlistConfirmation(phone, city, locale)
  counter=N                     - tente WhatsApp template waitlist_confirm_{fr|en}
                                - fallback SMS si opt-in refusé / numéro KO
                                - logge le résultat dans notif_log
                                Postgres TRIGGER pg_notify('waitlist_inserted')
                                Return success=true, counter=N+1
  ▼
Client : confirmation inline (toast + remplace form par message)
  - "✓ Vous êtes sur la liste" OU "Vous étiez déjà inscrit·e"
  - Plausible : custom event waitlist_submit { role, city, lang, locale }
```

### 5.2 Compteur live

```
Postgres TRIGGER on waitlist INSERT
  ↓ pg_notify('waitlist_inserted', '')
  ↓
Next.js Route Handler GET /api/counter/stream
  ↓ client pg persistant, LISTEN 'waitlist_inserted'
  ↓ à chaque notification : SELECT count(*) FROM waitlist
  ↓ envoie SSE 'count' event avec nouvelle valeur
  ↓
Client LiveCounter.tsx
  ↓ EventSource('/api/counter/stream')
  ↓ onmessage → setState
  ↓ si EventSource error → fallback setInterval 5000 sur GET /api/counter
```

### 5.3 Schéma de base de données

**Source de vérité du schéma** : Drizzle Kit (`apps/web/lib/migrations/`). Au démarrage du conteneur `web`, un step `drizzle-kit migrate` applique les migrations en attente. Le fichier `infra/postgres/bootstrap.sql` ci-dessous gère ce que Drizzle ne sait pas générer proprement (extensions + triggers pg_notify) — il s'applique une seule fois à la création du volume.

```sql
-- infra/postgres/bootstrap.sql (s'applique au premier démarrage du volume)

create extension if not exists pgcrypto;

create table waitlist (
  id           uuid primary key default gen_random_uuid(),
  phone        text not null unique,           -- E.164 normalisé
  role         text not null check (role in ('host','guest','both')),
  city         text not null,                  -- 'dakar', 'abidjan', 'other'
  locale       text not null default 'fr',     -- 'fr' | 'en'
  utm_source   text,
  utm_campaign text,
  utm_medium   text,
  created_at   timestamptz not null default now()
);

create index waitlist_created_at_idx on waitlist (created_at desc);

create table notif_log (
  id              uuid primary key default gen_random_uuid(),
  waitlist_id     uuid references waitlist(id) on delete cascade,
  channel         text not null,                -- 'whatsapp' | 'sms'
  status          text not null,                -- 'sent' | 'failed' | 'queued'
  provider_msgid  text,
  error           text,
  created_at      timestamptz not null default now()
);

create or replace function public.notify_waitlist_inserted()
  returns trigger language plpgsql as $$
begin
  perform pg_notify('waitlist_inserted', '');
  return new;
end $$;

create trigger waitlist_inserted_notify
  after insert on waitlist
  for each row execute function notify_waitlist_inserted();
```

UTM : `utm_source/campaign/medium` lus depuis `searchParams` côté server au mount, persistés en cookie HttpOnly, attachés à la soumission Server Action.

---

## 6. i18n

**Bibliothèque** : `next-intl`.

**Structure routes** : `/[locale]/...` avec middleware de détection. `locale` ∈ `{fr, en}`.

**Fallback** : la racine `/` redirige vers `/fr` (audience phase 1 = francophone).

**Détection initiale** : `Accept-Language` header → si commence par `en`, redirige vers `/en`, sinon `/fr`.

**Switch langue** : préserve le persona courant et la sous-route :
- `/fr` ↔ `/en`
- `/fr/locataire` ↔ `/en/guest`

**Fichiers de traduction** : `apps/web/messages/{fr,en}.json`, organisés par composant :

```json
{
  "hero": {
    "host": {
      "title": "Votre voiture dort. Elle peut rapporter.",
      "subtitle": "...",
      "cta": "Je propose ma voiture →"
    },
    "guest": { "...": "..." }
  },
  "valueProps": { "host": [...], "guest": [...] },
  "trustBand": { "chips": [...] },
  "form": { "phone": "Numéro de téléphone", "..." : "..." },
  "footer": { "..." : "..." }
}
```

**Slugs traduits** : `/fr/locataire` et `/en/guest` sont des slugs distincts dans next-intl pour rester naturels dans chaque langue (préservant aussi le SEO local).

---

## 7. Gestion des erreurs et robustesse

### 7.1 Validation form (double barrière)

| Cas | Comportement |
|---|---|
| Numéro de téléphone invalide | Message inline "Numéro invalide. Format attendu : +221 77 123 45 67" |
| Rôle non sélectionné | Message inline sous le radio group |
| Ville non sélectionnée | Message inline sous le select |
| zod serveur échoue | Retour 400 avec `{field, message}`, jamais d'erreur générique |

### 7.2 Postgres échoue

| Cas | Comportement |
|---|---|
| Unique constraint violation sur `phone` | Traité comme succès "déjà inscrit·e" (idempotent) |
| Connection refused / timeout | Retour `{ok: false, retryable: true}` → toast "Réseau lent. Réessayer." + bouton retry |
| Erreur SQL inattendue | Log Sentry + message générique au visiteur, jamais leak |

### 7.3 Twilio échoue (non-bloquant)

La confirmation WhatsApp/SMS n'est PAS bloquante pour la soumission :
- L'inscription en BDD est conservée
- `notif_log` enregistre `status='failed'` avec le message d'erreur
- Le visiteur voit "✓ Vous êtes sur la liste" malgré tout
- Job nightly retry les `failed` (cron container dans docker-compose, simple loop SQL)

### 7.4 SSE se déconnecte

- Reconnexion auto via `EventSource` (retry exponentiel natif)
- Au `visibilitychange` (refocus onglet), re-fetch initial du `GET /api/counter` pour resync
- Si 3 reconnexions échouent → fallback `setInterval(5000)` sur `GET /api/counter`

### 7.5 Anti-spam

- Rate limit : `next-rate-limit` en mémoire (max 3 soumissions / IP / heure) — suffisant pour 1 instance, à migrer Redis si on scale
- Honeypot field caché en CSS — bots le remplissent, on simule une 200 sans toucher la BDD
- (Optionnel sprint 00, à valider) reCAPTCHA v3 — score < 0.5 → flag `suspected_bot=true` en BDD, pas de blocage visible

### 7.6 Performance mobile 3G

- Build SSG = HTML statique servi depuis nginx avec cache aggressive
- LCP < 2.5s : hero image en `next/image` priority + dimensions explicites
- CLS < 0.1 : sticky CTA réserve son espace (height fixe), pas de glissement
- TBT < 200ms : Client Components lazy-loaded via dynamic import
- Form submit avec `useTransition` → spinner sans bloquer la page

### 7.7 Lighthouse cibles

| Métrique | Cible mobile | Cible desktop |
|---|---|---|
| Performance | ≥ 90 | ≥ 95 |
| Accessibilité | ≥ 95 | ≥ 95 |
| SEO | ≥ 95 | ≥ 95 |
| Best Practices | ≥ 95 | ≥ 95 |

---

## 8. Tests

### 8.1 Unitaires (Vitest)

- `lib/phone.ts` — normalisation E.164 sur indicatifs AOF (+221, +225, +229, +228, +233), rejet des numéros internationaux non-AOF en phase 1
- `lib/twilio.ts` — mock du SDK, vérifie chemin WhatsApp ; vérifie fallback SMS si WhatsApp erreur

### 8.2 Intégration (Vitest + testcontainers)

- Lance un Postgres jetable, applique `init.sql`, exécute :
  - INSERT waitlist + UNIQUE constraint sur conflit phone
  - SELECT count après inserts
  - TRIGGER pg_notify déclenché sur INSERT (LISTEN dans le test)

### 8.3 End-to-end (Playwright)

- Submit form → confirmation success state → counter incrémenté
- Soumission doublon → message "déjà inscrit·e"
- Validation numéro invalide → erreur inline visible
- Switch persona via URL (`/fr` → `/fr/locataire`) → contenu changé, form rôle pré-rempli
- Switch langue (`/fr` → `/en`) → contenu traduit, persona préservé
- Viewport mobile : sticky CTA visible au-dessus du form, disparaît quand le form entre en viewport
- Lighthouse CI sur PR (perf > 90, a11y > 95)

### 8.4 Hors scope sprint 00

- Twilio réel (sandbox only ; pas de vrais messages envoyés depuis les tests)
- Tests de charge / concurrence (volume attendu 50-200 = négligeable)
- Tests visuels / régression (peut attendre sprint 1)

---

## 9. Déploiement et CI/CD

### 9.1 Pipeline GitHub Actions

`.github/workflows/ci.yml` (sur chaque PR) :
1. Setup pnpm + Node 22
2. `pnpm install --frozen-lockfile`
3. `pnpm turbo run lint typecheck test`
4. `pnpm turbo run build` (vérifie que ça build)
5. Playwright tests (avec Postgres en service container)

`.github/workflows/deploy.yml` (sur push main) :
1. Tout ce qui précède
2. Build image Docker `carpool/web:${SHA}` + tag `latest`
3. Push vers GitHub Container Registry (ghcr.io)
4. SSH sur Hetzner :
   - `cd /opt/carpool && docker compose pull web`
   - `docker compose up -d web` (rolling restart)
   - `docker compose exec web wget -q -O- http://localhost:3000/api/healthcheck` (smoke test)

### 9.2 Variables d'environnement

`.env.example` (à la racine du repo) :

```env
# Postgres
DATABASE_URL=postgresql://carpool:CHANGEME@postgres:5432/carpool

# Twilio (sandbox sprint 00)
TWILIO_ACCOUNT_SID=ACxxx
TWILIO_AUTH_TOKEN=xxx
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_SMS_FROM=+1xxxxxxxxxx

# Plausible
NEXT_PUBLIC_PLAUSIBLE_DOMAIN=carpool.app

# Sentry (optionnel mais recommandé)
SENTRY_DSN=https://...

# App
NEXT_PUBLIC_APP_URL=https://carpool.app
NODE_ENV=production
```

### 9.3 Domaine et DNS

- Domaine principal : à acheter avant J3 (option recommandée : `carpool.app` ou équivalent .com / .africa)
- DNS A record → IP Hetzner
- Certbot acquiert le cert à la première installation, renouvelle via cron container hebdomadaire

### 9.4 Backups Postgres

- Cron container dans `docker-compose.yml` : `pg_dump` quotidien à 4h UTC
- Sortie compressée vers `/opt/carpool/backups/` + rotation 7 jours
- (Optionnel sprint 00, recommandé sprint 1) upload S3/Backblaze

---

## 10. Skills à mettre à jour

Le brainstorming a divergé de deux skills existantes. Le plan d'implémentation devra inclure leur mise à jour :

### 10.1 `.claude/skills/landing-page.md` — réécriture

Le skill actuel décrit la version « Séquentielle » (hero générique, sections SectionHosts/SectionGuests empilées, structure mono-repo `carpool-landing/`). À remplacer par :
- Architecture monorepo Turborepo
- Hero tabbed + persona-first complet
- Routes `[locale]` et `/locataire` `/guest`
- Stack Postgres + Drizzle (drop Supabase)
- SSE + pg_notify pour le compteur
- Sticky CTA mobile

Conserver les snippets de design system (PatternBar, CarPoolWordmark, tailwind tokens) — ils restent valides.

### 10.2 `.claude/skills/whatsapp-business-api.md` — addition

Le skill décrit l'intégration Meta directe (cible production). Ajouter une section :
- **« Sprint 00 — Twilio sandbox »** : SDK Node.js Twilio, templates `waitlist_confirm_{fr,en}`, fallback SMS, plan de migration vers Meta direct au sprint 1 (numéro WaiPark dédié + Meta Business verification + soumission des templates production).

Ne pas supprimer le contenu Meta existant — il reste valide pour la suite.

---

## 11. Plan d'exécution proposé (5 jours)

| Jour | Tâche | Livrables |
|---|---|---|
| J1 (25 mai) | Bootstrap monorepo + Next.js + design-tokens + Postgres local | `pnpm dev` fonctionne, schema appliqué, page blanche stylée |
| J2 (26 mai) | Composants design system (Navbar, TabSwitcher, Hero, ValueProps, TrustBand, Footer, PatternBar, Wordmark) | Pages `/fr` et `/fr/locataire` rendues complètes (sans form) |
| J3 (27 mai) | WaitlistForm + Server Action + Drizzle + Twilio sandbox + LiveCounter SSE | Submit fonctionne, WhatsApp test reçu, counter live |
| J4 (28 mai) | i18n complet (FR/EN), middleware locale, traductions, switch langue préserve route+persona | `/en` et `/en/guest` rendus, A/B testé sur device |
| J5 (29 mai) | Infra Hetzner : Docker Compose, Nginx, Certbot, GitHub Actions, deploy, Lighthouse, OG image, Plausible | Site live sur domaine, score ≥ 90 mobile, OG vérifié WhatsApp |
| J6-7 (30-31 mai) | Phase de collecte active : partages, ajustements copy/perf en fonction des conversions | 50+ inscrits |

---

## 12. Definition of Done (DoD)

- [ ] Landing live sur URL publique (HTTPS, A+ SSL Labs)
- [ ] Routes `/fr`, `/fr/locataire`, `/en`, `/en/guest` toutes accessibles et localisées
- [ ] Tab switcher persistant entre les 2 personas (sans flicker, route-based)
- [ ] Formulaire fonctionne sur Android Chrome (test device physique) et Safari iOS
- [ ] Confirmation WhatsApp reçue dans les 30 secondes après inscription (test réel)
- [ ] Compteur live mis à jour < 2s après un INSERT (test SSE)
- [ ] Fallback polling fonctionne si SSE désactivé (test manuel)
- [ ] Meta OG vérifiés sur WhatsApp (preview image + titre + description, FR et EN)
- [ ] Score Lighthouse ≥ 90 perf mobile, ≥ 95 a11y/SEO/best-practices
- [ ] Plausible actif, événements `page_view` et `waitlist_submit` trackés avec role/city/locale
- [ ] UTM parameters capturés et stockés en BDD
- [ ] Tests Vitest + Playwright passent en CI
- [ ] `docker compose up -d` ramène toute la stack sur un nouveau VPS en < 10 min
- [ ] Backup Postgres quotidien actif
- [ ] Skills `landing-page.md` et `whatsapp-business-api.md` mises à jour
- [ ] **KPI primaire : 50+ inscrits avant le 1er juin**

---

*Spec rédigé après brainstorming visuel · 2026-05-22 · à valider avant transition vers `writing-plans` pour le plan d'implémentation détaillé.*
