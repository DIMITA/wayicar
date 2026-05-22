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

## Deploy

GitHub Actions secrets required:
- `HETZNER_HOST` — VPS IP or hostname
- `HETZNER_USER` — SSH user
- `HETZNER_SSH_KEY` — private key matching the VPS authorized_keys

Container registry: `ghcr.io/<owner>/carpool-web` (auto-pushed on every `main` push).
