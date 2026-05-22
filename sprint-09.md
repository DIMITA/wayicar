# Sprint 9 — Tourisme & Internationalisation
**Dates** : 27 juillet – 02 août 2026
**Équipe** : carPool
**Vélocité** : 20 points
**Milestone** : Phase 3 — Tourisme & Régional
**Objectif** : Ouvrir la plateforme aux touristes internationaux — paiement carte bancaire et frontend web Next.js. Ce sprint débloque un nouveau segment à forte marge et prépare le référencement Google.

**Prérequis** : Sprint 8 terminé — Phase 2 stable

---

## User Stories

### CP-34 · US-23 — Paiement par carte bancaire internationale (touristes)
**Priorité** : High | **Estimate** : 8 pts

**En tant que** touriste international,
**je veux** payer ma location par carte bancaire (Visa/Mastercard),
**afin de** réserver un véhicule sans avoir besoin d'un compte Mobile Money local.

**Critères d'acceptation :**
- Intégration Checkout.com (meilleure couverture AOF) ou Stripe si disponible
- Paiement Visa, Mastercard, American Express
- Interface de paiement en anglais et français
- 3DS2 supporté pour l'authentification forte
- Affichage du prix en EUR, USD, et devise locale (XOF, GHS) — conversion en temps réel
- Caution bloquée sur la carte (pre-authorization)
- Remboursement automatique sur la carte en cas d'annulation
- Reçu de paiement par email (format international)
- Gestion des échecs : carte refusée, fonds insuffisants, timeout → message clair + alternatives

**Dépendances** : CP-16 (tunnel de réservation — ajout d'un nouveau moyen de paiement)

---

### CP-35 · US-24 — Frontend web Next.js (réservation depuis laptop)
**Priorité** : Medium | **Estimate** : 13 pts

**En tant que** touriste,
**je veux** accéder à la plateforme depuis un navigateur web et réserver un véhicule,
**afin de** pouvoir réserver depuis mon laptop sans télécharger l'app.

**Critères d'acceptation :**
- Frontend Next.js avec les fonctionnalités core : recherche, fiche véhicule, réservation, paiement
- Interface bilingue EN/FR avec détection automatique de la langue
- SEO optimisé : pages véhicules indexables par Google (SSR / SSG)
- Responsive mobile-first (utilisable sur mobile sans app)
- Authentification via email + OTP
- Partage de lien direct vers une fiche véhicule (deep link)
- Redirection vers les stores si l'utilisateur préfère l'app
- Même API NestJS backend — aucune duplication de logique métier

**Dépendances** : CP-34 (paiement carte nécessaire pour les touristes web)

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-34 | US-23 · Paiement carte internationale | 8 |
| CP-35 | US-24 · Frontend web Next.js | 13 |
| | | |
| | **Total sprint** | **21 pts** |

> **Note** : Sprint chargé mais les deux US sont indépendantes côté implémentation — paiement carte côté backend Flutter/NestJS, frontend web côté Next.js. Peuvent être développées en parallèle si deux devs disponibles.

---

## Definition of Done
- [ ] Paiement Checkout.com fonctionnel en sandbox Visa + Mastercard
- [ ] 3DS2 déclenché et géré correctement (redirection, callback, confirmation)
- [ ] Caution pre-authorization — pas de débit immédiat sur la carte
- [ ] Frontend Next.js déployé avec pages véhicules indexables (meta tags, Open Graph)
- [ ] Score Lighthouse > 85 (performance, SEO, accessibilité)
- [ ] Réservation complète testée depuis le web : recherche → fiche → paiement carte → confirmation
- [ ] Même trip visible dans l'app Flutter et sur le web (synchronisation parfaite via API)

---

## 🏁 Fin de la Phase 3 — Roadmap complète

À la fin du Sprint 9, les trois segments sont couverts :

| Segment | Depuis | Sprint |
|---|---|---|
| Particuliers urbains | App Flutter + Mobile Money | Sprint 1-6 |
| PME avec flotte | App Flutter + Dashboard flotte | Sprint 7-8 |
| Touristes internationaux | App Flutter + Web Next.js + Carte bancaire | Sprint 9 |

**KPI cible Phase 3** : présence dans 3+ villes, 1000+ véhicules, MRR positif
