---
name: index
project: WaiPark
description: Index complet des skills métier et développement de la plateforme WaiPark.
---

# WaiPark — Index des Skills

> Référentiel complet · Métier & Développement · Version 1.0 · Mai 2026

---

## Skills Métier

| Fichier | Domaine | Niveau | Description |
|---|---|---|---|
| `metier/product-management.md` | Product | CRITIQUE | Backlog, KPIs, roadmap, rituels agile |
| `metier/ux-ui-design-mobile-aof.md` | Design | CRITIQUE | Interfaces Flutter adaptées au contexte AOF |
| `metier/kyc-verification-manuelle-aof.md` | Opérations | CRITIQUE | Vérification documents d'identité AOF, Phase 1 |
| `metier/support-client-litiges.md` | Opérations | CRITIQUE | Gestion des conflits, barème dommages, WhatsApp support |

### Skills métier à compléter (Phase 2+)

- `metier/inspection-terrain-vehicules.md` — Grille d'évaluation physique des véhicules
- `metier/community-management-hosts.md` — Acquisition et fidélisation des propriétaires
- `metier/business-dev-aof.md` — Partenariats assureurs, tourisme, PME
- `metier/droit-conformite-aof.md` — Réglementation transport, protection données
- `metier/finance-escrow.md` — Gestion des flux financiers KKiaPay

---

## Skills Développement

| Fichier | Stack | Niveau | Description |
|---|---|---|---|
| `dev/flutter-dart.md` | Flutter/Dart | CRITIQUE | Architecture, Riverpod, caméra, offline-first |
| `dev/kkiapay-integration.md` | KKiaPay | CRITIQUE | SDK Flutter + Node.js, machine d'état paiement |
| `dev/nestjs-backend.md` | NestJS/PostgreSQL | CRITIQUE | Architecture modulaire, auth OTP/JWT, WebSocket, BullMQ |
| `dev/infrastructure-docker-cicd.md` | DevOps | AVANCÉ | Docker Compose, GitHub Actions, Hetzner, Nginx |
| `dev/smile-identity-kyc.md` | Smile Identity | AVANCÉ | KYC automatisé Phase 2 |
| `dev/whatsapp-business-api.md` | WhatsApp | CRITIQUE | Templates, webhooks, notifications transactionnelles |
| `dev/tests-qualite.md` | Tests | AVANCÉ | Jest, Flutter test, k6, tests concurrence |

### Skills dev à compléter

- `dev/google-maps-geocoding.md` — Autocomplete AOF, clustering, géolocalisation
- `dev/cloudinary-upload.md` — Upload sécurisé, transformations, CDN
- `dev/firebase-fcm.md` — Push notifications, Crashlytics
- `dev/postgresql-postgis.md` — Requêtes géospatiales, optimisation

---

## Chaîne de dépendances par sprint

```
Sprint 1 (Auth + KYC)
  Skills requis :
  - flutter-dart (Auth OTP, Riverpod, secure_storage)
  - nestjs-backend (Auth module, OTP, JWT)
  - whatsapp-business-api (templates kyc_validated, kyc_rejected)
  - kyc-verification-manuelle-aof (process agent)

Sprint 2 (Listing Véhicule)
  Skills requis :
  - flutter-dart (caméra overlay, upload, Hive brouillon)
  - nestjs-backend (upload service, Cloudinary)
  - ux-ui-design-mobile-aof (overlay guidé, formulaire multi-étapes)

Sprint 3 (Recherche)
  Skills requis :
  - flutter-dart (Google Maps, GoRouter, cache offline)
  - nestjs-backend (requêtes géospatiales PostgreSQL)

Sprint 4 (Réservation + Paiement)
  Skills requis :
  - kkiapay-integration (SDK Flutter + webhook NestJS)
  - nestjs-backend (transaction ACID, BullMQ timeout 4h)
  - product-management (KPIs paiement)

Sprint 5 (Check-in/out)
  Skills requis :
  - flutter-dart (caméra overlay 6 angles, Hive timestamp)
  - nestjs-backend (stockage horodaté, calcul km supp)
  - kkiapay-integration (libération caution, setup_payout)
  - support-client-litiges (barème dommages)

Sprint 6 (Reviews + Litiges)
  Skills requis :
  - nestjs-backend (révélation simultanée, modération)
  - support-client-litiges (process litige complet)
  - whatsapp-business-api (template dispute_opened)

Sprint 7 (KYC Auto)
  Skills requis :
  - smile-identity-kyc (intégration complète)
  - nestjs-backend (webhook Smile, fallback manuel)

Sprint 8 (Flotte PME)
  Skills requis :
  - nestjs-backend (multi-tenant, rôle gestionnaire)
  - product-management (KPIs flotte)

Sprint 9 (Tourisme)
  Skills requis :
  - kkiapay-integration (paiement carte internationale Checkout.com)
  - infrastructure-docker-cicd (déploiement Next.js)
```

---

## Conventions du référentiel

Chaque fichier de skill suit la structure :
1. **Frontmatter YAML** — name, domain, level, project, description
2. **Contexte** — pourquoi ce skill est important sur WaiPark
3. **Contenu principal** — code, process, patterns, exemples concrets
4. **Checklist** — critères de validation avant livraison

**Niveaux :**
- `CRITIQUE` — bloquant pour la Phase 1, à maîtriser dès le Sprint 1
- `AVANCÉ` — requis pour Phase 2 ou composantes complexes de Phase 1
- `OPTIONNEL` — Phase 3 ou optimisations

**Mise à jour** : ce référentiel est vivant. Mettre à jour les skills après chaque découverte terrain ou évolution technique significative.
