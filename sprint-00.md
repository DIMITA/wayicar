# Sprint 00 — Landing Pre-launch
**Dates** : 25 – 31 mai 2026
**Équipe** : carPool
**Vélocité** : hors vélocité normale (pas de Flutter, pas de NestJS)
**Milestone** : Phase 0 — Pre-launch
**Objectif** : Mettre en ligne une landing page avant le lancement de l'app. Collecter des numéros de téléphone en waitlist — hosts prioritaires et locataires intéressés — pour avoir une base d'utilisateurs dès l'ouverture du Sprint 1.

**Stack de ce sprint uniquement** : Next.js statique (SSG) + Tailwind + Resend ou Supabase pour stocker la waitlist. Aucun backend NestJS, aucune app Flutter.

**KPI exit Sprint 00** : landing live, 50+ inscrits en waitlist avant le 1er juin.

---

## User Stories

### CP-WEB-01 · Landing page pre-launch (page principale)
**Priorité** : Urgent | **Estimate** : 8 pts

**En tant que** visiteur (futur host ou locataire),
**je veux** comprendre en 10 secondes ce qu'est carPool et pourquoi ça me concerne,
**afin de** m'inscrire en waitlist ou partager la page.

**Critères d'acceptation :**

Structure de la page (ordre scroll) :

**1. Navbar**
- Logo CarPoolWordmark (SVG inline depuis `shared.jsx`)
- Switch FR/EN
- Bouton "S'inscrire" → ancre vers le formulaire waitlist

**2. Hero**
- Headline Bricolage Grotesque 56px : "Une voiture, deux mains de confiance."
- Sous-titre Geist 18px cocoa-3 (max 520px) : "La première plateforme peer-to-peer de location de véhicules en Afrique de l'Ouest. Phone-first, Mobile Money, chauffeur optionnel."
- PatternBar terra chevron (height 16px) en séparateur visuel
- Illustration : CarIllustration sedan + suv côte à côte, couleurs terra et sage
- Badge lancement : chip mustard "Dakar · Abidjan · Lancement juin 2026"

**3. Section Propriétaires**
- Titre Bricolage 32px : "Votre voiture dort. Elle peut rapporter."
- Sous-titre Geist 15px cocoa-3 : "Listez votre véhicule en 5 minutes. Choisissez vos dates, votre prix, votre chauffeur ou pas. FedaPay sécurise chaque paiement."
- 3 points de valeur (icône + titre + description) :
  - 💰 "Jusqu'à 150 000 FCFA/mois" — estimation basée sur 5 locations/mois
  - 🔒 "Caution bloquée avant la remise" — votre véhicule est protégé
  - 🚗 "Chauffeur optionnel" — gardez vos clés si vous préférez

**4. Section Locataires**
- Titre Bricolage 32px : "Louez sans galère."
- Sous-titre Geist 15px cocoa-3 : "Payez en Wave, Orange Money ou MTN. Identité vérifiée, check-in photo, caution restituée sous 48h."
- 3 points de valeur :
  - 📱 "Paiement Mobile Money" — Wave, Orange, MTN, Moov
  - ✓ "Hôtes vérifiés" — KYC obligatoire des deux côtés
  - ⭐ "Avis après chaque location" — communauté de confiance

**5. Trust signals (bande horizontale)**
- 3 chips sage/mustard centrés :
  - "Paiement sécurisé FedaPay"
  - "Identités vérifiées"
  - "Caution en escrow"
- PatternBar dots cocoa (height 12px)

**6. Formulaire waitlist** (ancre `#waitlist`)
- Titre Bricolage 28px : "Rejoignez la liste d'attente."
- Sous-titre : "Les premiers inscrits accèdent en priorité à la plateforme."
- Champs :
  - Numéro de téléphone (format AOF — sélecteur pays +221/+225/+229/+228)
  - Rôle : radio "Je propose mon véhicule" / "Je veux louer" / "Les deux"
  - Ville : select Dakar / Abidjan / Autre
- CTA : bouton terra pleine largeur "Rejoindre la liste d'attente →"
- Confirmation (inline, pas de redirect) : "✓ Vous êtes sur la liste. On vous contacte sur WhatsApp dès l'ouverture."
- Compteur live : "X personnes déjà inscrites" (lecture depuis Supabase)

**7. Footer**
- Logo + tagline "Dakar · Abidjan · 2026"
- Liens : CGU, Politique de confidentialité, Contact
- Switch FR/EN
- PatternBar tri cocoa (height 20px) en haut du footer

**Critères techniques :**
- Next.js 14 App Router, SSG (`generateStaticParams`)
- Tailwind CSS + variables CSS carPool (`--cp-*`) injectées dans `globals.css`
- Fonts : Google Fonts (Bricolage Grotesque, Geist, JetBrains Mono) via `next/font`
- Score Lighthouse ≥ 90 (performance, SEO, accessibilité)
- Meta tags OG complets (title, description, og:image) pour partage WhatsApp/Twitter
- Déployé sur Vercel (domaine temporaire `carpool-waitlist.vercel.app` jusqu'au domaine custom)

**Dépendances** : aucune — premier ticket à développer

---

### CP-WEB-02 · Stockage waitlist + confirmation WhatsApp
**Priorité** : Urgent | **Estimate** : 3 pts

**En tant que** personne inscrite en waitlist,
**je veux** recevoir une confirmation sur WhatsApp immédiatement après mon inscription,
**afin de** savoir que mon inscription a bien été prise en compte.

**Critères d'acceptation :**
- Soumission du formulaire → POST `/api/waitlist` (Next.js API Route)
- Stockage dans Supabase : table `waitlist` (phone, role, city, created_at, source)
- Dédupliquation : si le numéro existe déjà → message "Vous êtes déjà sur la liste ✓"
- Envoi WhatsApp via WhatsApp Business API :

```
Template : waitlist_confirmation
Corps :
"Bonjour ! 🎉 Vous êtes sur la liste d'attente carPool.
Vous serez parmi les premiers à accéder à la plateforme à [ville].
On vous contacte sur ce numéro dès l'ouverture.
— L'équipe carPool"
```

- En cas d'échec WhatsApp (opt-in non confirmé) → fallback SMS Twilio
- Le compteur "X personnes inscrites" se met à jour via Supabase Realtime

**Dépendances** : CP-WEB-01

---

### CP-WEB-03 · Analytics et tracking waitlist
**Priorité** : High | **Estimate** : 2 pts

**En tant que** équipe carPool,
**je veux** savoir d'où viennent les inscrits et quels éléments de la page convertissent,
**afin d'** optimiser l'acquisition avant le lancement.

**Critères d'acceptation :**
- Intégration Plausible Analytics (privacy-first, pas de cookies, RGPD-compliant)
- Événements trackés : `page_view`, `waitlist_submit` (avec role + city), `cta_click` (quel bouton)
- Paramètres UTM capturés et stockés avec chaque inscription (source WhatsApp, Instagram, bouche-à-oreille)
- Dashboard Plausible partageable avec l'équipe (lien public read-only)

**Dépendances** : CP-WEB-01

---

## Récapitulatif

| ID | Titre | Points |
|---|---|---|
| CP-WEB-01 | Landing page pre-launch | 8 |
| CP-WEB-02 | Stockage waitlist + confirmation WhatsApp | 3 |
| CP-WEB-03 | Analytics Plausible | 2 |
| | | |
| | **Total sprint** | **13 pts** |

Sprint allégé volontairement — l'objectif est d'être live en 3-4 jours maximum pour avoir 2-3 jours de collecte avant le Sprint 1.

---

## Plan d'exécution — 5 jours

| Jour | Tâche |
|---|---|
| J1 (25 mai) | Setup Next.js + Tailwind + variables CSS + fonts + déploiement Vercel (CI/CD sur push) |
| J2 (26 mai) | Hero + sections propriétaire/locataire + trust signals + PatternBars |
| J3 (27 mai) | Formulaire waitlist + API Route + Supabase |
| J4 (28 mai) | WhatsApp confirmation + analytics Plausible + meta tags OG |
| J5 (29 mai) | Tests Lighthouse, corrections contraste/accessibilité, go live |

**28-31 mai** : phase de collecte active — partage sur WhatsApp, groupes communautaires Dakar/Abidjan, réseaux personnels.

---

## Definition of Done

- [ ] Landing live sur URL publique (Vercel)
- [ ] Score Lighthouse ≥ 90 sur mobile et desktop
- [ ] Formulaire fonctionne sur Android Chrome (test device physique)
- [ ] Confirmation WhatsApp reçue dans les 30 secondes après inscription
- [ ] Compteur inscriptions visible et mis à jour en temps réel
- [ ] Meta OG vérifiés (prévisualisation WhatsApp correcte — image + titre + description)
- [ ] Analytics Plausible actif
- [ ] Aucune donnée personnelle stockée sans consentement explicite (CGU acceptées avant soumission)
- [ ] **KPI : 50+ inscrits avant le 1er juin**

---

## Stratégie d'acquisition waitlist (hors développement)

Pour atteindre les 50 inscrits en 3 jours :

**Canaux immédiats :**
- Partage dans les groupes WhatsApp de propriétaires de véhicules à Dakar et Abidjan
- Posts sur les groupes Facebook "voiture d'occasion Dakar", "location voiture Abidjan"
- Réseau personnel de l'équipe carPool — chaque membre vise 10 contacts directs

**Message de partage prêt à copier :**
```
🚗 carPool arrive à Dakar et Abidjan !
Location de voiture entre particuliers — Mobile Money, hôtes vérifiés, caution sécurisée.
Inscris-toi en premier : [URL]
```

**Objectif stretch : 200 inscrits avant le lancement** — déclenche une dynamique de crédibilité dès le Sprint 1.