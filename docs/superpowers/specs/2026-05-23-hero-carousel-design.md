# Hero Carousel — Design spec

> Date de rédaction : 2026-05-23
> Contexte : enrichissement post-Sprint 00 du Hero. Le `Hero.tsx` actuel utilise des SVG `CarIllustration` côté droit du layout 2-colonnes. On remplace par un carousel d'images réelles en background plein écran, avec texte + CTA en overlay (style cinematic).

---

## 1. Contexte et objectif

Le Hero post-Sprint 00 affiche deux SVG cars (sedan + suv pour host, hatch + mini pour guest) dans un layout 2-colonnes, et la colonne droite est `hidden md:block` — donc rien de visuel sur mobile. L'identité visuelle reste forte sur desktop mais le hero mobile est purement textuel.

Cette spec remplace cette partie illustration par un **carousel cinematic** :
- Slides plein-écran en background (1600×880 environ, h-[480px] sur mobile)
- Headline + sous-titre + CTA en surimpression à gauche avec gradient sombre pour le contraste
- 4 slides par persona, autoplay fade 5s
- Visible sur mobile ET desktop (gain immédiat versus le `hidden md:block` actuel)

L'objectif est de renforcer la promesse de "marketplace de confiance" par la photo, sans modifier le reste du sprint 00 (form, trust band, footer, routing).

**Hors scope** : photoshoot custom (reporté Sprint 1+), tracking d'interactions slides (clic dot → analytics), variation persona-spécifique du gradient.

---

## 2. Décisions cadrantes

| # | Décision | Alternative écartée |
|---|---|---|
| 1 | Layout cinematic : slides en background plein-largeur + texte/CTA en overlay à gauche avec gradient | Carousel à droite (option A) · banner au-dessus (B) · strip thumbnails (D) |
| 2 | Source images : Unsplash curé (8 URLs hand-picked) | Pexels mix · photoshoot custom · placeholder + swap plus tard |
| 3 | 4 slides par persona, autoplay 5s, transition fade | 5 slides + Ken Burns · 3 slides + horizontal · manuel uniquement |
| 4 | Narratif : Host = revenu/sécurité, Guest = liberté/simplicité (séries distinctes) | Pool partagé · narratif inversé · série commune unique |
| 5 | Stack : `embla-carousel-react` + plugins `Autoplay` et `Fade` (~8KB total) | CSS-only `@keyframes` · Framer Motion |
| 6 | Composants découpés : `Hero.tsx` (refactor) + nouveaux `HeroCarousel.tsx`, `HeroSlideIndicators.tsx`, `lib/hero-slides.ts` | Tout dans `Hero.tsx` (file trop gros) |
| 7 | A11y : respect de `prefers-reduced-motion`, dots avec `aria-current`, bouton pause/play | Autoplay non négociable · pas d'indicators |
| 8 | Perf : slide 1 `priority`, autres `loading="lazy"`, hauteur fixe pour CLS=0, srcset via next/image | Toutes les slides en priority (LCP empiré) |

---

## 3. Architecture

### 3.1 Fichiers

```
apps/web/
├── components/
│   ├── Hero.tsx                        MODIFIÉ — devient wrapper du carousel + overlay
│   ├── Hero.test.tsx                   MODIFIÉ — assertions adaptées
│   ├── HeroCarousel.tsx                NOUVEAU — embla + autoplay + fade, props {slides, accent}
│   ├── HeroCarousel.test.tsx           NOUVEAU
│   └── HeroSlideIndicators.tsx         NOUVEAU — dots + pause/play
├── lib/
│   └── hero-slides.ts                  NOUVEAU — source of truth des 8 URLs Unsplash + alt textes
└── e2e/
    └── hero-carousel.spec.ts           NOUVEAU — Playwright E2E
```

Aucun autre fichier n'est touché en dehors de ces 7. Les pages `app/[locale]/page.tsx`, `app/[locale]/locataire/page.tsx`, `app/[locale]/guest/page.tsx` n'ont pas besoin d'être modifiées — elles consomment toujours `<Hero persona="..." />` avec la même signature.

### 3.2 Layout cinematic

```
┌──────────────────────────────────────────────────────────────────────┐
│ Navbar (sticky, height 64px) — inchangée                             │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─[slide image background, h-[480px] mobile / h-[560px] desktop]─┐  │
│  │                                                                │  │
│  │  ┌─ gradient overlay 90deg ──────────────────────────────┐    │  │
│  │  │ rgba(36,23,18,0.70) → rgba(36,23,18,0.40) → transp   │    │  │
│  │  └──────────────────────────────────────────────────────┘    │  │
│  │                                                                │  │
│  │  ┌─ texte + CTA (z-1, max-width 60%, padding 28px) ─┐         │  │
│  │  │ <h1>{title}</h1>                                  │         │  │
│  │  │ <p>{subtitle}</p>                                 │         │  │
│  │  │ <a class="cta">{cta} →</a>                       │         │  │
│  │  └───────────────────────────────────────────────────┘         │  │
│  │                                                                │  │
│  │  ┌─ indicators (bottom-left, z-1) ─────────┐                  │  │
│  │  │ ● ○ ○ ○   [pause icon]                  │                  │  │
│  │  └─────────────────────────────────────────┘                  │  │
│  │                                                                │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  PatternBar chevron accent (h-12, sous le hero, séparateur)         │
└──────────────────────────────────────────────────────────────────────┘
```

Note : le `<PatternBar>` actuel (chevron, accent persona, height 12) reste mais se déplace JUSTE SOUS le carousel pour conserver la respiration entre hero et section suivante. Il n'est plus AU-DESSUS du hero comme aujourd'hui.

### 3.3 API publique inchangée

`<Hero persona="host" />` et `<Hero persona="guest" />` rendent le carousel correspondant. Aucun changement côté pages.

---

## 4. Composants

### 4.1 `hero-slides.ts`

Source de vérité des 8 photos + alt textes bilingues.

```typescript
import type { Persona } from '@/lib/routes';

export type Slide = {
  src: string;                          // URL Unsplash complète avec params
  alt: { fr: string; en: string };      // texte alt bilingue
  focal?: string;                       // CSS object-position, default 'center 40%'
};

export const heroSlides: Record<Persona, Slide[]> = {
  host: [
    { src: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=1600&q=80&auto=format&fm=webp',
      alt: { fr: 'Berline propre garée dans une rue urbaine',
             en: 'Clean sedan parked on an urban street' } },
    { src: 'https://images.unsplash.com/photo-1551244072-5d12893278ab?w=1600&q=80&auto=format&fm=webp',
      alt: { fr: 'Remise de clés de voiture entre deux mains',
             en: 'Car keys being handed over' },
      focal: 'center 50%' },
    { src: 'https://images.unsplash.com/photo-1556742393-d75f468bfcb0?w=1600&q=80&auto=format&fm=webp',
      alt: { fr: 'Smartphone affichant une notification de paiement Mobile Money',
             en: 'Smartphone showing a Mobile Money payment notification' } },
    { src: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1600&q=80&auto=format&fm=webp',
      alt: { fr: 'Voiture moderne dans une avenue ouest-africaine',
             en: 'Modern car on a West African avenue' } },
  ],
  guest: [
    { src: 'https://images.unsplash.com/photo-1626668893632-6f3a4466d22f?w=1600&q=80&auto=format&fm=webp',
      alt: { fr: 'Couple chargeant des bagages dans une voiture, ambiance départ',
             en: 'Couple loading luggage into a car, ready to go' } },
    { src: 'https://images.unsplash.com/photo-1485290334039-a3c69043e517?w=1600&q=80&auto=format&fm=webp',
      alt: { fr: 'Conducteur souriant au volant sur une route ensoleillée',
             en: 'Smiling driver at the wheel on a sunny road' } },
    { src: 'https://images.unsplash.com/photo-1493238792000-8113da705763?w=1600&q=80&auto=format&fm=webp',
      alt: { fr: 'Smartphone avec navigation GPS dans une voiture',
             en: 'Smartphone with GPS navigation inside a car' },
      focal: 'center 55%' },
    { src: 'https://images.unsplash.com/photo-1502635385003-ee1e6a1a742d?w=1600&q=80&auto=format&fm=webp',
      alt: { fr: 'Route côtière panoramique au coucher du soleil',
             en: 'Scenic coastal road at sunset' } },
  ],
};
```

Les URLs spécifiques peuvent être ajustées pendant l'implémentation (rendu réel parfois divergent du thumbnail). La forme du fichier reste stable.

### 4.2 `HeroCarousel.tsx` (Client Component)

```typescript
'use client';

import { useEffect, useRef, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import Fade from 'embla-carousel-fade';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { Slide } from '@/lib/hero-slides';
import type { Locale } from '@/i18n';
import { HeroSlideIndicators } from './HeroSlideIndicators';

type Props = {
  slides: Slide[];
  locale: Locale;
};

export function HeroCarousel({ slides, locale }: Props) {
  // ... embla setup with Autoplay({delay: 5000}) + Fade() plugins
  // ... respect prefers-reduced-motion (don't attach Autoplay if reduce)
  // ... track selectedIndex + isPlaying
  // ... render slides as next/image with priority on first, lazy on rest
  // ... render <HeroSlideIndicators> with pause/play + dots
}
```

Responsabilités :
- Initialiser embla avec les 2 plugins (autoplay + fade)
- Désactiver autoplay si `window.matchMedia('(prefers-reduced-motion: reduce)').matches`
- Charger slide 0 avec `<Image priority fetchPriority="high">`, slides 1-3 avec `loading="lazy"`
- Render `<HeroSlideIndicators>` qui reçoit `emblaApi`, `selectedIndex`, `slidesCount`, `isPlaying`, `onTogglePlay`, `onSelect`
- Container parent avec `aria-roledescription="carousel"` et `aria-label` localisé

### 4.3 `HeroSlideIndicators.tsx`

```typescript
'use client';

type Props = {
  count: number;
  selectedIndex: number;
  isPlaying: boolean;
  onSelect: (index: number) => void;
  onTogglePlay: () => void;
  label: { play: string; pause: string; goToSlide: (n: number, total: number) => string };
};
```

Rend dots cliquables (chacun avec `aria-current="step"` quand actif et `aria-label` localisé) + bouton pause/play (icône SVG simple, `aria-pressed`).

### 4.4 `Hero.tsx` (refactor)

```tsx
import { useTranslations } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import type { Persona } from '@/lib/routes';
import { PatternBar } from './brand/PatternBar';
import { colors } from '@carpool/design-tokens';
import { heroSlides } from '@/lib/hero-slides';
import { HeroCarousel } from './HeroCarousel';
import type { Locale } from '@/i18n';

export function Hero({ persona, locale }: { persona: Persona; locale: Locale }) {
  const t = useTranslations('hero');
  const accent = persona === 'host' ? colors.terra : colors.sage;
  const slides = heroSlides[persona];

  return (
    <>
      <section className="relative h-[480px] md:h-[560px] overflow-hidden">
        <HeroCarousel slides={slides} locale={locale} />
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `linear-gradient(90deg, rgba(36,23,18,0.70) 0%, rgba(36,23,18,0.40) 60%, transparent 100%)`,
          }}
        />
        <div className="absolute inset-0 flex items-center">
          <div className="max-w-6xl mx-auto px-6 w-full grid md:grid-cols-2">
            <div className="text-white max-w-[36rem]">
              <h1 className="font-display font-semibold text-4xl md:text-6xl leading-[1.05] tracking-tight">
                {t(`${persona}.title`)}
              </h1>
              <p className="mt-5 text-white/90 text-lg leading-relaxed">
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
          </div>
        </div>
      </section>
      <PatternBar kind="chevron" color={accent} height={12} />
    </>
  );
}
```

Changements vs version actuelle :
- Section devient `relative` + `h-[...]` fixe + `overflow-hidden`
- `<HeroCarousel>` posé en absolute fill behind everything (via CSS dans `HeroCarousel.tsx`)
- Gradient overlay sombre absolute
- Texte/CTA absolute centré verticalement, max-width gardée pour ne pas couvrir 100% de l'écran
- Couleur du headline change : `text-white` au lieu de `text-cp-cocoa` (contraste sur photo)
- `<PatternBar>` déplacé EN BAS du hero plutôt qu'au-dessus

Le composant doit aussi recevoir `locale` (pour passer aux alt texts du carousel). Les pages qui consomment `<Hero>` passeront déjà `locale` — modif triviale dans les 3 pages.

### 4.5 Modifications dans les pages persona

`app/[locale]/page.tsx`, `app/[locale]/locataire/page.tsx`, `app/[locale]/guest/page.tsx` — 1 ligne chacune :

```tsx
- <Hero persona="host" />
+ <Hero persona="host" locale={locale as Locale} />
```

---

## 5. Accessibilité

### 5.1 Structure ARIA

```html
<section aria-roledescription="carousel" aria-label="Aperçu des locations carPool">
  <!-- slide track -->
  <div role="group" aria-roledescription="slide" aria-label="1 sur 4"
       aria-hidden="false">
    <img alt="...">
  </div>
  <!-- ... -->
  <div role="group" aria-roledescription="slide" aria-label="4 sur 4"
       aria-hidden="true">
    <img alt="...">
  </div>
</section>
```

### 5.2 prefers-reduced-motion

Détecté via `window.matchMedia('(prefers-reduced-motion: reduce)').matches` au mount. Si truthy :
- Le plugin `Autoplay` n'est PAS attaché à embla → pas d'autoplay
- Le bouton pause/play est caché (`aria-hidden`)
- Slide 1 reste affichée en permanence
- L'utilisateur peut toujours cliquer un dot pour naviguer manuellement

### 5.3 Dots indicators

```html
<button type="button" aria-current="step" aria-label="Slide 1 sur 4">
  <span class="dot dot--active" aria-hidden></span>
</button>
<button type="button" aria-label="Aller à la slide 2 sur 4">
  <span class="dot" aria-hidden></span>
</button>
```

`aria-current="step"` sur l'actif, omis sur les autres. Le label est traduit FR/EN.

### 5.4 Bouton pause/play

```html
<button type="button"
        aria-pressed={!isPlaying}
        aria-label={isPlaying ? 'Mettre en pause le diaporama' : 'Lancer le diaporama'}>
  <svg aria-hidden>...</svg>
</button>
```

### 5.5 Contraste texte

Le gradient garantit que le texte blanc au-dessus aura un contraste effectif d'au moins 7:1 sur la zone gauche (60% width) quelle que soit la photo. Vérification manuelle requise avec axe-core ou Lighthouse a11y sur le rendu réel.

---

## 6. Performance

### 6.1 LCP

Slide 1 est l'élément LCP du Hero. Optimisation :

```tsx
<Image
  src={slides[0].src}
  alt={slides[0].alt[locale]}
  fill
  priority
  fetchPriority="high"
  sizes="100vw"
  style={{ objectFit: 'cover', objectPosition: slides[0].focal ?? 'center 40%' }}
/>
```

Slides 2-4 : `loading="lazy"`, pas de `priority`.

### 6.2 Bande passante mobile

- Unsplash params `?w=1600&q=80&auto=format&fm=webp` → WebP servi
- Next.js `Image` génère srcset (`640w`, `750w`, `828w`, `1080w`, `1200w`, `1920w`) — Chrome/Safari/Firefox choisissent l'image adaptée
- Sur mobile 3G AOF (cas typique), la première image téléchargée fait ~80-130 KB en WebP — acceptable

### 6.3 CLS

Container `<section h-[480px] md:h-[560px]>` réserve la hauteur. Aucune shift attendue, CLS = 0.

### 6.4 Bundle size

- `embla-carousel-react` ~6 KB gzip
- `embla-carousel-autoplay` ~1 KB
- `embla-carousel-fade` ~0.5 KB
- Total ajouté au bundle client : ~8 KB

### 6.5 Cible Lighthouse mobile (révisée)

| Métrique | Cible Sprint 00 | Cible post-carousel |
|---|---|---|
| Performance | ≥ 90 | ≥ 85 (carrousel hero photo coûte ~5-8 pts naturellement) |
| Accessibilité | ≥ 95 | ≥ 95 (inchangé, le carousel a une A11y propre) |
| SEO | ≥ 95 | ≥ 95 (inchangé) |
| Best Practices | ≥ 95 | ≥ 95 (inchangé) |

Si la performance descend sous 85, investiguer : compression Unsplash, dimensions, lazy plus aggressif.

---

## 7. Tests

### 7.1 Unit (Vitest + RTL)

**`apps/web/components/HeroCarousel.test.tsx`** (nouveau)

```typescript
- renders 4 slides for host persona
- renders 4 slides for guest persona
- first slide image has priority and fetchPriority="high"
- carousel has role="region" with aria-roledescription="carousel"
- each slide has role="group" with aria-roledescription="slide"
- pause/play button toggles aria-pressed
- with prefers-reduced-motion, autoplay plugin not attached
- empty slides array renders no error (graceful fallback)
```

Mock embla via `vi.mock('embla-carousel-react')` — retourne une API minimale `{ scrollNext, scrollPrev, scrollTo, selectedScrollSnap, on, off }`.

**`apps/web/components/Hero.test.tsx`** (mise à jour)

```typescript
- still asserts title/subtitle/CTA rendered correctly per persona (existing tests)
- NEW: renders <HeroCarousel> with 4 slides for host
- NEW: renders <HeroCarousel> with 4 slides for guest
- NEW: gradient overlay div has aria-hidden
- NEW: PatternBar is rendered AFTER the hero section, not before
```

**`apps/web/lib/hero-slides.test.ts`** (nouveau, léger)

```typescript
- host has exactly 4 slides
- guest has exactly 4 slides
- every slide has src starting with https://images.unsplash.com/
- every slide has non-empty alt.fr and alt.en
```

### 7.2 E2E (Playwright)

**`apps/web/e2e/hero-carousel.spec.ts`** (nouveau)

```typescript
- visit /fr — first host slide visible by alt text within 2s
- wait 6s — second slide active (new image's alt text visible, first hidden)
- click third dot — slide 4 active (verify via aria-current)
- click pause — aria-pressed=true, autoplay stops
- visit /fr/locataire — a guest slide alt text is visible (different from host)
- with emulateMedia reducedMotion='reduce' — first slide remains after 8s
```

### 7.3 Hors scope tests

- Charge effective des images (Unsplash CDN)
- Timing animation fade exact
- Couleurs gradient à la nanosec près

---

## 8. Migration / déploiement

### 8.1 Risque sur Sprint 00 KPI

Le Hero passe d'un design textuel sobre à un design photo-cinematic. Risque psychologique : "ça fait moins sérieux ?". Atténuation : choisir des photos professionnelles, garder le texte/CTA toujours premier dans le DOM, gradient overlay agressif pour ne pas distraire de la lecture.

### 8.2 Rollback

Si le carousel cause un problème critique au lancement (taux de soumission qui chute), rollback simple :
- `git revert <commit-hero-carousel>` 
- Tous les fichiers nouveaux sont supprimés, `Hero.tsx` revient à sa version Sprint 00
- Les pages persona ne sont pas affectées (la 1-ligne `locale={...}` peut rester, ne casse rien)

### 8.3 A/B test (post-launch, hors scope ce spec)

Une fois en prod, on peut piper `cookie persona-variant=cinematic|sober` pour comparer conversion. Pas dans ce spec.

---

## 9. Definition of Done

- [ ] `embla-carousel-react`, `embla-carousel-autoplay`, `embla-carousel-fade` installés et lockés
- [ ] `lib/hero-slides.ts` créé avec 8 slides (4 host + 4 guest), URLs Unsplash, alt FR/EN
- [ ] `HeroCarousel.tsx` créé, gère autoplay + prefers-reduced-motion + a11y
- [ ] `HeroSlideIndicators.tsx` créé, dots + pause/play
- [ ] `Hero.tsx` refactor en cinematic layout, accepte prop `locale`
- [ ] 3 pages persona mises à jour pour passer `locale` à `<Hero>`
- [ ] `PatternBar` déplacé en bas du hero
- [ ] Texte/CTA toujours en blanc/accent sur gradient, lisible
- [ ] Tests unit Vitest : HeroCarousel, Hero, hero-slides — tous verts
- [ ] Test E2E Playwright `hero-carousel.spec.ts` — tous verts
- [ ] Visuel manuel sur `/fr`, `/fr/locataire`, `/en`, `/en/guest` — carousel fonctionne, autoplay tourne
- [ ] Test prefers-reduced-motion manuel (DevTools → Rendering → Emulate CSS media feature) — autoplay désactivé, slide 1 reste
- [ ] Lighthouse mobile post-implémentation : performance ≥ 85, a11y ≥ 95, SEO ≥ 95, best-practices ≥ 95
- [ ] Aucune régression sur les 36 tests Sprint 00 existants

---

*Spec rédigé après brainstorming visuel · 2026-05-23 · à valider avant transition vers `writing-plans` pour le plan d'implémentation détaillé.*
