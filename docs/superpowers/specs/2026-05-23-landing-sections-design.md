# Landing Sections — Design spec

> Date de rédaction : 2026-05-23
> Contexte : extension de la landing pre-launch (post Sprint 00 + Hero carousel) en une vraie landing produit avec 7 nouvelles sections.
> **Pivot stratégique** : Phase 1 démarre désormais à **Cotonou (Bénin)**, plus à Dakar/Abidjan. Le spec inclut les ajustements de copie en conséquence.

---

## 1. Contexte et objectif

La landing actuelle (Hero cinematic + ValueProps + TrustBand + WaitlistForm + Footer) couvre le minimum vital pour collecter une waitlist, mais reste très "marketing minimal" — pas assez d'étoffe pour porter le narratif produit complet.

Cette spec ajoute **7 nouvelles sections** au flow, avec une variation visuelle marquée (au moins une section fond sombre cocoa + une section fond "boisée" cream-3) et un narratif "preuves en amont" qui rassure le visiteur sceptique avant la longue narration produit.

KPI inchangé : 50+ inscrits avant le 1er juin. Le risque "page trop longue qui dilue le CTA" est mitigé par le sticky CTA mobile existant (constamment visible) et le compteur live remonté en position 3 (signal de momentum dès le pli).

**Hors scope** : refactor du Hero (déjà fait), du footer, du form, ou des composants brand. Création d'un design system étendu. Vrais testimonials (impossible en pré-launch).

---

## 2. Décisions cadrantes

| # | Décision | Alternative écartée |
|---|---|---|
| 1 | Scope C — full landing (7 nouvelles sections) | Minimal (2 sections) · Typique (4 sections) |
| 2 | Ordre B — preuves en amont (CounterBanner haut, narration au milieu, FAQ + form en bas) | Ordre A narratif classique |
| 3 | Pricing flou : « commission transparente, pas d'abonnement », pas de chiffre public | Public 25% · fourchette 20-25% · pas de section pricing |
| 4 | ForWhom = 4 use-cases concrets (Grand-Popo, 2ème voiture, touriste Cotonou, PME flotte) | Testimonials inventés |
| 5 | CounterBanner réutilise `<LiveCounter>` (SSE déjà en place) | Nouveau composant counter |
| 6 | FAQ via `<details>` natif HTML (pas de JS) | Lib accordion · custom React |
| 7 | TrustBand → 6 logos (ajout Celtiis pour le Bénin) | Garder 5 · drop Wave |
| 8 | **Pivot Phase 1 → Cotonou** | Garde Dakar/Abidjan |
| 9 | Manifesto = 2 colonnes desktop (texte + photo Unsplash), stack mobile | 1 colonne centrée |
| 10 | Cible Lighthouse perf révisée à ≥80 (vs ≥85 avant) | Cible identique (irréaliste avec 7 sections de plus) |

---

## 3. Architecture

### 3.1 Ordre final des 12 sections

```
01. Hero (cinematic carousel)           existant   — accent persona
02. ValueProps (3 cards)                existant   — cream
03. CounterBanner ▸                     NEW        — boisé (gradient cream-2 → cream-3)
04. TrustBand (chips + 6 logos)         modifié    — paper · +Celtiis
05. HowItWorks ▸                        NEW        — DARK (cocoa)
06. Features (zigzag image+texte)       NEW        — paper
07. ForWhom (4 use-cases cards)         NEW        — boisé 2 (cream-3)
08. Manifesto ▸                         NEW        — DARK 2 (cocoa-2)
09. Pricing ▸                           NEW        — cream
10. FAQ ▸                               NEW        — paper
11. WaitlistForm                        existant   — cream/cream-2 gradient
12. Footer                              existant   — cocoa (tagline maj Cotonou)
```

Rythme visuel : `cinematic → cream → boisé → paper → DARK → paper → boisé → DARK → cream → paper → cream → cocoa`. Deux pics dark (positions 5 et 8) scandent la page.

### 3.2 Fichiers

```
apps/web/
├── components/
│   ├── sections/                       NOUVEAU DOSSIER
│   │   ├── CounterBanner.tsx           NEW
│   │   ├── CounterBanner.test.tsx      NEW
│   │   ├── HowItWorks.tsx              NEW (persona-aware)
│   │   ├── HowItWorks.test.tsx         NEW
│   │   ├── Features.tsx                NEW
│   │   ├── Features.test.tsx           NEW
│   │   ├── ForWhom.tsx                 NEW
│   │   ├── ForWhom.test.tsx            NEW
│   │   ├── Manifesto.tsx               NEW
│   │   ├── Manifesto.test.tsx          NEW
│   │   ├── Pricing.tsx                 NEW
│   │   ├── Pricing.test.tsx            NEW
│   │   ├── FAQ.tsx                     NEW
│   │   └── FAQ.test.tsx                NEW
│   ├── TrustBand.tsx                   modifié (ajout Celtiis dans LOGOS)
│   └── WaitlistForm.tsx                modifié (city select : Cotonou en premier)
├── lib/
│   ├── landing-content.ts              NEW (types partagés Step, Feature, UseCase, FAQItem)
│   └── twilio.ts                       modifié (body reconnaît 'cotonou')
├── messages/
│   ├── fr.json                         modifié (7 nouveaux namespaces + maj villes)
│   └── en.json                         modifié (idem)
├── public/
│   └── logos/
│       └── celtiis.svg                 NEW placeholder
├── app/[locale]/
│   ├── page.tsx                        modifié (intégration des 7 sections)
│   ├── locataire/page.tsx              modifié (idem)
│   └── guest/page.tsx                  modifié (idem)
└── e2e/
    └── landing-sections.spec.ts        NEW
```

### 3.3 Composants — interfaces minimales

```typescript
// Pas de props (Server Components purs)
export function Manifesto(): JSX.Element;
export function Features(): JSX.Element;
export function ForWhom(): JSX.Element;
export function Pricing(): JSX.Element;
export function FAQ(): JSX.Element;

// Réutilise LiveCounter
export function CounterBanner({ initialCount }: { initialCount: number }): JSX.Element;

// Persona-aware
export function HowItWorks({ persona }: { persona: Persona }): JSX.Element;
```

### 3.4 `lib/landing-content.ts`

```typescript
export type Step = { num: string; title: string; body: string; icon: string };
export type Feature = { title: string; body: string; image: string; alt: string };
export type UseCase = { emoji: string; title: string; body: string };
export type FAQItem = { q: string; a: string };
```

Les contenus eux-mêmes vivent dans `messages/{fr,en}.json` — `landing-content.ts` n'expose que les types pour le typage strict.

### 3.5 Images Features (3 photos Unsplash, à curer durant l'implémentation)

1. KYC/identité : `photo-1554224155-1696413565d3` (passeport + smartphone)
2. Caution KKiaPay : `photo-1565514020179-026b92b84bb6` (paiement mobile, différent de Hero)
3. Chauffeur optionnel : `photo-1485291571150-772bcfc10da5` (chauffeur souriant)

### 3.6 Image Manifesto (1 photo)

`photo-1503376780353-7e6692767b70` (rue urbaine ouest-africaine, déjà testée dans le visual companion).

URLs avec params Unsplash : `?w=1200&q=80&auto=format&fm=webp`.

---

## 4. Contenu des sections

### 4.1 CounterBanner (boisé)

Layout : 2 colonnes desktop (gros nombre à gauche, texte à droite), stack mobile.

```
[ 47 ]   Déjà inscrits sur la liste d'attente carPool
         Premiers servis au lancement à Cotonou.
```

`messages/fr.json` :
```json
"counterBanner": {
  "label": "Déjà inscrits sur la liste d'attente carPool",
  "subtitle": "Premiers servis au lancement à Cotonou."
}
```

### 4.2 HowItWorks (DARK · cocoa) · persona-aware

4 étapes 2×2 grid desktop, stack mobile. Chaque étape : numéro mono (01-04), icône emoji, titre Bricolage, body Geist 13px.

**Host** :
1. 📱 Inscris-toi en 3 minutes — Phone + KYC. Validation 24h.
2. 🚗 Liste ta voiture — Photos + dates + prix. Chauffeur optionnel.
3. ✓ Reçois les demandes — Tu acceptes ou refuses. 4h pour répondre.
4. 💰 Sois payé en Mobile Money — Wave, Orange, MTN, Moov. Virement J+1.

**Guest** :
1. 📱 Inscris-toi en 3 minutes — Phone + KYC permis. Validation 24h.
2. 🔍 Trouve ta voiture — Recherche par ville et dates. Filtres.
3. 💳 Réserve et paie — KKiaPay bloque la caution avant la remise.
4. 🛣 Roule en confiance — Check-in photo, support WhatsApp 24/7.

### 4.3 Features (paper · zigzag)

3 features alternées image-gauche/droite. Chaque feature : `<article>` avec `<h3>` + paragraphe + `<Image>` 600×400.

1. **Identités vérifiées des deux côtés** — KYC bloquant. Permis + CNI validés sous 24h. Smile Identity en phase 2.
2. **Caution en escrow KKiaPay** — Bloquée avant la remise. Restituée sous 48h si pas de litige. Barème dommages publié.
3. **Chauffeur optionnel** — Gardez vos clés, on vous chauffe. Disponible sur tous les véhicules qui l'activent.

### 4.4 ForWhom (boisé 2 · cream-3)

4 cards 2×2 desktop, stack mobile. Chacune : emoji 32px + titre + 1 phrase.

1. 🏖 **Vous partez 2 semaines à Grand-Popo** — Récupérez votre voiture après les vacances et 200 000 FCFA en plus.
2. 🚗 **Vous avez une 2ème voiture** — Le SUV du week-end peut payer son assurance pendant la semaine.
3. ✈️ **Vous êtes touriste à Cotonou** — Réservez en arrivant, payez par carte ou Mobile Money.
4. 🚛 **Vous êtes une PME avec une flotte** — Dashboard multi-véhicules. Phase 2 ouvre bientôt.

### 4.5 Manifesto (DARK 2 · cocoa-2)

2 colonnes desktop (texte gauche 60%, photo droite 40%), stack mobile.

```
On pense que la location entre particuliers en AOF mérite mieux
que des annonces Facebook et des cautions qui disparaissent.

carPool, c'est trois choses : des identités vérifiées des deux côtés,
un paiement Mobile Money sécurisé par KKiaPay, et un état des lieux
photo qui protège tout le monde.

Pas d'abonnement. Pas de frais cachés. Juste un canal de confiance
entre vous et ceux qui louent.
                                                — L'équipe carPool
```

### 4.6 Pricing (cream · flou)

Centré, max-width 560px. Aucun chiffre public.

```
        Commission transparente. Pas d'abonnement.

Vous gardez la main sur vos prix. carPool prélève une commission
unique à chaque transaction. Pas de frais fixes, pas d'abonnement
mensuel, pas de coûts cachés.

                  Le détail au lancement.
```

PatternBar dots sage sous le texte (séparateur visuel).

### 4.7 FAQ (paper)

5 questions accordéon `<details>` natif. Chaque entrée : `<summary>` cliquable + body texte caché par défaut.

1. **Quand carPool sera-t-il lancé ?** — Phase 1 démarre juin 2026 à Cotonou. Les inscrits en waitlist accèdent en priorité.
2. **Comment fonctionne la caution ?** — Bloquée via KKiaPay au moment de la réservation. Restituée sous 48h après la fin du trip si aucun dommage.
3. **Que se passe-t-il en cas de litige ?** — Un agent carPool arbitre selon le barème de dommages publié. Décision sous 48h ouvrées, appel possible.
4. **Quels moyens de paiement ?** — MTN MoMo, Moov Money, Orange Money (et Wave en extension SN/CI). Carte bancaire pour les touristes en phase 3.
5. **Et si je n'ai pas WhatsApp ?** — Pas de souci, les notifications critiques basculent en SMS automatiquement.

### 4.8 Versions EN

Toutes les sections ci-dessus sont localisées en anglais via `messages/en.json`. Traductions directes du français, ton conservé.

---

## 5. Modifications du code existant (pivot Cotonou)

Le pivot stratégique Phase 1 → Cotonou impose des touches dans les fichiers déjà sur main :

### 5.1 `messages/fr.json` + `en.json`

- `meta.title` : remplacer "Dakar · Abidjan" par "Cotonou"
- `meta.description` : maj géographique
- `form.cityCotonou` : nouvelle clé "Cotonou"
- Conserver `form.cityDakar`, `form.cityAbidjan` pour les futures phases
- `footer.tagline` : "Cotonou · 2026" (au lieu de "Dakar · Abidjan · 2026")

### 5.2 `apps/web/components/WaitlistForm.tsx`

Le `<select>` city devient :
```tsx
<option value="cotonou">{t('cityCotonou')}</option>
<option value="dakar">{t('cityDakar')}</option>
<option value="abidjan">{t('cityAbidjan')}</option>
<option value="other">{t('cityOther')}</option>
```

`defaultValues.city` passe de `'dakar'` à `'cotonou'`. Le `zod` schema accepte désormais l'enum étendu `['cotonou', 'dakar', 'abidjan', 'other']`.

### 5.3 `apps/web/app/actions/waitlist.ts`

Le `z.enum(['dakar', 'abidjan', 'other'])` devient `z.enum(['cotonou', 'dakar', 'abidjan', 'other'])`.

### 5.4 `apps/web/lib/twilio.ts`

La fonction `body()` reconnaît `'cotonou'` et affiche "à Cotonou" dans le message de confirmation. Inchangé sur `'dakar'` et `'abidjan'`.

### 5.5 `apps/web/components/TrustBand.tsx`

`LOGOS` tableau étendu :
```typescript
const LOGOS = ['kkiapay', 'celtiis', 'wave', 'orange', 'mtn', 'moov'] as const;
```

Ajout du fichier `apps/web/public/logos/celtiis.svg` (rouge `#E30613`, texte blanc "Celtiis Cash"), même format que les autres placeholders.

### 5.6 `apps/web/components/WaitlistForm.test.tsx`

Les tests existants restent valides (ils utilisent `dakar` qui reste accepté). Pas de modification nécessaire.

### 5.7 Tests E2E existants (`apps/web/e2e/landing.spec.ts`, `form-submit.spec.ts`)

Vérifier que les assertions sur le texte de la page ne référencent pas "Dakar" / "Abidjan" en tant que strings exactes. Si oui, généraliser à des regex tolérantes ou mettre à jour vers "Cotonou".

### 5.8 Documentation (hors code)

- `README.md` : mention Phase 1 = Cotonou
- `CLAUDE.md` : annotation marginale (la stratégie produit reste valable, juste la ville de départ change)
- `00-index.md` et `sprint-XX.md` : annotations Cotonou si pertinent (pas critique en sprint 00 — focus implementation)

---

## 6. Accessibilité

### 6.1 Hiérarchie de headings

- Page : un seul `<h1>` (dans Hero)
- Chaque section : un `<h2>` identifié et lié via `aria-labelledby` sur le `<section>`
- Items internes : `<h3>` (steps, features, use-cases, FAQ summary, etc.)

Pas de saut de niveau h1 → h3.

### 6.2 Contrastes vérifiés

- HowItWorks `text-cp-cream` sur `bg-cp-cocoa` : ratio ≈14:1 (AAA)
- Manifesto idem sur `bg-cp-cocoa-2` : ratio ≈12:1 (AAA)
- Pricing `text-cp-cocoa` sur `bg-cp-cream` : ratio ≈12:1 (AAA)
- ForWhom `text-cp-cocoa` sur gradient `cream-3` : ratio min ≈8:1 (AAA)

### 6.3 FAQ accordéon

`<details><summary>` natif HTML : navigation clavier, screen-reader, état open/closed tous gérés par le navigateur. Aucun JS ni ARIA ajouté.

### 6.4 Images

Toutes les images Features + Manifesto ont un `alt` non-vide et descriptif, bilingue FR/EN.

### 6.5 Emojis

Tous les emojis dans HowItWorks, ForWhom, FAQ sont à côté d'un texte porteur de sens. `aria-hidden="true"` n'est PAS ajouté car les emojis enrichissent l'annonce par les screen readers sans la masquer.

---

## 7. Performance

### 7.1 Bundle JS

Aucun nouveau composant client ajouté. Le seul Client Component dans les nouvelles sections est `<LiveCounter>` (existant, dans CounterBanner). Bundle JS inchangé (~190KB gzip).

### 7.2 Images

3 photos Features + 1 photo Manifesto = 4 nouvelles images Unsplash. Toutes en :
- `<Image loading="lazy">` (aucune n'est LCP, le Hero garde le LCP)
- `sizes="(min-width: 768px) 600px, 100vw"` pour next/image
- params Unsplash `?w=1200&q=80&auto=format&fm=webp`

### 7.3 HTML weight

+25KB de HTML brut (SSG pré-rendu). Acceptable.

### 7.4 Cible Lighthouse révisée

| Métrique | Cible | Justification |
|---|---|---|
| Performance | ≥80 | -5 pts marge vs cible carousel (≥85). Plus d'images lazy, mais aucune LCP. |
| Accessibilité | ≥95 | Pas de régression attendue. |
| SEO | ≥98 | Plus de contenu textuel structuré → meilleur. |
| Best Practices | ≥95 | Inchangé. |

---

## 8. Tests

### 8.1 Unit (Vitest + RTL) — 16 nouveaux tests

| Fichier | Tests |
|---|---|
| `CounterBanner.test.tsx` | 2 (render initial count + LiveCounter mount) |
| `HowItWorks.test.tsx` | 3 (host renders host steps · guest renders guest steps · persona switch) |
| `Features.test.tsx` | 2 (3 features rendered · alt texts non-empty) |
| `ForWhom.test.tsx` | 2 (4 cards · emojis present) |
| `Manifesto.test.tsx` | 2 (text rendered · image alt non-empty) |
| `Pricing.test.tsx` | 2 (title rendered · no `%` in DOM) |
| `FAQ.test.tsx` | 3 (5 details rendered · summary clickable · open state) |

**Total unit tests projet** : 53 existants + 16 = **69**.

Mock pattern uniformisé :
```tsx
vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));
```

Pour les sections qui consomment `t.raw('items')` : mock retourne un objet structuré attendu.

### 8.2 E2E Playwright — 1 nouveau fichier, 6 scénarios

`apps/web/e2e/landing-sections.spec.ts` :

1. `/fr` → toutes les 7 sections nouvelles présentes (1 marqueur distinctif par section)
2. `/fr` → FAQ : clic sur 1er `<summary>` → attribute `open` à true
3. `/fr` → HowItWorks affiche 4 steps host avec leur titre FR
4. `/fr/locataire` → HowItWorks affiche 4 steps guest (différents)
5. `/en` → toutes sections en anglais (phrase EN vérifiée dans Manifesto + Pricing)
6. `/fr` → ordre vertical correct (assertion `boundingBox().y` croissant : CounterBanner < TrustBand < HowItWorks < … < FAQ < WaitlistForm)

### 8.3 E2E existants — patches mineurs

`landing.spec.ts` et `form-submit.spec.ts` (Sprint 00) référencent peut-être "Dakar" / "Abidjan" en tant que strings. Vérifier au moment de l'implémentation et patcher (max ~10 lignes au total).

### 8.4 Hors scope tests

- Visual regression (pas d'outil installé)
- Performance par section isolée
- Tests des copies exactes (fragile)

---

## 9. Definition of Done

- [ ] 7 nouveaux fichiers `components/sections/*.tsx` créés et passent leur test unitaire
- [ ] `lib/landing-content.ts` créé avec types partagés
- [ ] `messages/fr.json` et `en.json` étendus avec 7 nouveaux namespaces + maj villes
- [ ] `apps/web/public/logos/celtiis.svg` créé
- [ ] `TrustBand` intègre le logo Celtiis (6 logos au total)
- [ ] `WaitlistForm` city select propose Cotonou en premier (default)
- [ ] `app/actions/waitlist.ts` zod schema accepte `'cotonou'`
- [ ] `lib/twilio.ts` body recognize `'cotonou'`
- [ ] Les 3 pages persona (`page.tsx`, `locataire/page.tsx`, `guest/page.tsx`) intègrent les 7 sections dans l'ordre B
- [ ] Footer tagline mise à jour "Cotonou · 2026"
- [ ] Meta description + title maj sans "Dakar · Abidjan"
- [ ] 16 nouveaux unit tests verts (total projet : 69)
- [ ] 6 nouveaux E2E scénarios verts
- [ ] E2E existants Sprint 00 toujours verts (patches mineurs si besoin)
- [ ] Lighthouse mobile : perf ≥80, a11y ≥95, SEO ≥98, best-practices ≥95
- [ ] Visuel manuel sur `/fr`, `/fr/locataire`, `/en`, `/en/guest` : 12 sections dans le bon ordre, rythme dark/light/boisé conforme
- [ ] `prefers-reduced-motion` continue de respecter le carousel Hero (aucune nouvelle animation ajoutée)

---

*Spec rédigé après brainstorming visuel + terminal · 2026-05-23 · à valider avant transition vers `writing-plans`.*
