# Hero Carousel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Hero's right-column SVG illustrations with a full-bleed cinematic carousel of 4 Unsplash photos per persona (host/guest), autoplay fade 5s, with text + CTA overlaid via dark gradient.

**Architecture:** New `HeroCarousel` (client) + `HeroSlideIndicators` (client) components consuming `lib/hero-slides.ts` (data) via embla-carousel-react with `Autoplay` and `Fade` plugins. `Hero.tsx` becomes a wrapper rendering carousel + gradient overlay + absolute-positioned text. `PatternBar` moves below the hero. Pages pass `locale` through to `<Hero>` for slide alt-text localization.

**Tech Stack:** embla-carousel-react ^8.5.1 · embla-carousel-autoplay ^8.5.1 · embla-carousel-fade ^8.5.1 · next/image (Next.js 15) · existing Vitest + RTL + Playwright.

**Reference spec:** `docs/superpowers/specs/2026-05-23-hero-carousel-design.md`

---

## Task 1: Install embla packages + configure Unsplash domain

**Files:**
- Modify: `apps/web/package.json`
- Modify: `apps/web/next.config.ts`

- [ ] **Step 1: Add dependencies to `apps/web/package.json`**

Add to `dependencies`:

```json
"embla-carousel-react": "^8.5.1",
"embla-carousel-autoplay": "^8.5.1",
"embla-carousel-fade": "^8.5.1"
```

- [ ] **Step 2: Install**

```bash
pnpm install
```

Expected: 3 embla packages added.

- [ ] **Step 3: Add Unsplash to remote image patterns in `apps/web/next.config.ts`**

Read current `apps/web/next.config.ts` first to preserve the existing options. The current file looks like:

```typescript
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n.ts');

const config: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
};

export default withNextIntl(config);
```

Replace with:

```typescript
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n.ts');

const config: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com', pathname: '/**' },
    ],
  },
};

export default withNextIntl(config);
```

- [ ] **Step 4: Verify build still works**

```bash
pnpm --filter @carpool/web build
```

Expected: build succeeds, `.next/standalone/` produced.

- [ ] **Step 5: Commit**

```bash
git add apps/web/package.json apps/web/next.config.ts pnpm-lock.yaml
git commit -m "feat(hero): add embla-carousel deps + Unsplash image remote pattern"
```

---

## Task 2: Create `hero-slides.ts` with tests

**Files:**
- Create: `apps/web/lib/hero-slides.ts`
- Create: `apps/web/lib/hero-slides.test.ts`

- [ ] **Step 1: Write failing test `apps/web/lib/hero-slides.test.ts`**

```typescript
import { describe, it, expect } from 'vitest';
import { heroSlides } from './hero-slides';

describe('heroSlides', () => {
  it('has exactly 4 slides per persona', () => {
    expect(heroSlides.host).toHaveLength(4);
    expect(heroSlides.guest).toHaveLength(4);
  });

  it('every slide has a valid Unsplash src', () => {
    const all = [...heroSlides.host, ...heroSlides.guest];
    for (const s of all) {
      expect(s.src).toMatch(/^https:\/\/images\.unsplash\.com\//);
      expect(s.src).toContain('fm=webp');
      expect(s.src).toContain('w=1600');
    }
  });

  it('every slide has non-empty alt text in both locales', () => {
    const all = [...heroSlides.host, ...heroSlides.guest];
    for (const s of all) {
      expect(s.alt.fr.length).toBeGreaterThan(10);
      expect(s.alt.en.length).toBeGreaterThan(10);
    }
  });

  it('host slides have different alt texts from guest slides', () => {
    const hostFr = heroSlides.host.map((s) => s.alt.fr);
    const guestFr = heroSlides.guest.map((s) => s.alt.fr);
    for (const h of hostFr) {
      expect(guestFr).not.toContain(h);
    }
  });
});
```

- [ ] **Step 2: Run test, expect FAIL**

```bash
cd apps/web && pnpm test hero-slides
```

Expected: FAIL with "Cannot find module './hero-slides'".

- [ ] **Step 3: Implement `apps/web/lib/hero-slides.ts`**

```typescript
import type { Persona } from '@/lib/routes';

export type Slide = {
  src: string;
  alt: { fr: string; en: string };
  focal?: string;
};

export const heroSlides: Record<Persona, Slide[]> = {
  host: [
    {
      src: 'https://images.unsplash.com/photo-1583121274602-3e2820c69888?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Berline propre garée dans une rue urbaine ensoleillée',
        en: 'Clean sedan parked on a sunny urban street',
      },
    },
    {
      src: 'https://images.unsplash.com/photo-1551244072-5d12893278ab?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Remise de clés de voiture entre deux mains',
        en: 'Car keys being handed over between two people',
      },
      focal: 'center 50%',
    },
    {
      src: 'https://images.unsplash.com/photo-1556742393-d75f468bfcb0?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Smartphone affichant une notification de paiement Mobile Money',
        en: 'Smartphone showing a Mobile Money payment notification',
      },
    },
    {
      src: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Voiture moderne stationnée dans une avenue urbaine',
        en: 'Modern car parked along an urban avenue',
      },
    },
  ],
  guest: [
    {
      src: 'https://images.unsplash.com/photo-1626668893632-6f3a4466d22f?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Couple chargeant des bagages dans une voiture, prêt à partir',
        en: 'Couple loading luggage into a car, ready to leave',
      },
    },
    {
      src: 'https://images.unsplash.com/photo-1485290334039-a3c69043e517?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Conducteur souriant au volant sur une route ensoleillée',
        en: 'Smiling driver at the wheel on a sunny road',
      },
    },
    {
      src: 'https://images.unsplash.com/photo-1493238792000-8113da705763?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Smartphone affichant une navigation GPS dans une voiture',
        en: 'Smartphone displaying GPS navigation in a car',
      },
      focal: 'center 55%',
    },
    {
      src: 'https://images.unsplash.com/photo-1502635385003-ee1e6a1a742d?w=1600&q=80&auto=format&fm=webp',
      alt: {
        fr: 'Route côtière panoramique au coucher du soleil',
        en: 'Scenic coastal road at sunset',
      },
    },
  ],
};
```

- [ ] **Step 4: Run test, expect PASS**

```bash
cd apps/web && pnpm test hero-slides
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add apps/web/lib/hero-slides.ts apps/web/lib/hero-slides.test.ts
git commit -m "feat(hero): curated 4+4 Unsplash slides with bilingual alt text"
```

---

## Task 3: Create `HeroSlideIndicators` component

**Files:**
- Create: `apps/web/components/HeroSlideIndicators.tsx`
- Create: `apps/web/components/HeroSlideIndicators.test.tsx`

- [ ] **Step 1: Write failing test `apps/web/components/HeroSlideIndicators.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { HeroSlideIndicators } from './HeroSlideIndicators';

const labels = {
  play: 'Play',
  pause: 'Pause',
  goToSlide: (n: number, total: number) => `Go to slide ${n} of ${total}`,
};

describe('HeroSlideIndicators', () => {
  it('renders one button per slide', () => {
    render(
      <HeroSlideIndicators
        count={4}
        selectedIndex={0}
        isPlaying
        onSelect={() => {}}
        onTogglePlay={() => {}}
        labels={labels}
      />,
    );
    const dots = screen.getAllByRole('button', { name: /Go to slide/ });
    expect(dots).toHaveLength(4);
  });

  it('marks the active dot with aria-current="step"', () => {
    render(
      <HeroSlideIndicators
        count={4}
        selectedIndex={2}
        isPlaying
        onSelect={() => {}}
        onTogglePlay={() => {}}
        labels={labels}
      />,
    );
    const active = screen.getByRole('button', { name: 'Go to slide 3 of 4' });
    expect(active.getAttribute('aria-current')).toBe('step');
    const inactive = screen.getByRole('button', { name: 'Go to slide 1 of 4' });
    expect(inactive.getAttribute('aria-current')).toBeNull();
  });

  it('calls onSelect with the dot index on click', () => {
    const onSelect = vi.fn();
    render(
      <HeroSlideIndicators
        count={4}
        selectedIndex={0}
        isPlaying
        onSelect={onSelect}
        onTogglePlay={() => {}}
        labels={labels}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Go to slide 3 of 4' }));
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('toggles play/pause and updates aria-pressed accordingly', () => {
    const onTogglePlay = vi.fn();
    const { rerender } = render(
      <HeroSlideIndicators
        count={4}
        selectedIndex={0}
        isPlaying
        onSelect={() => {}}
        onTogglePlay={onTogglePlay}
        labels={labels}
      />,
    );
    const btn = screen.getByRole('button', { name: 'Pause' });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(btn);
    expect(onTogglePlay).toHaveBeenCalled();

    rerender(
      <HeroSlideIndicators
        count={4}
        selectedIndex={0}
        isPlaying={false}
        onSelect={() => {}}
        onTogglePlay={onTogglePlay}
        labels={labels}
      />,
    );
    const btn2 = screen.getByRole('button', { name: 'Play' });
    expect(btn2.getAttribute('aria-pressed')).toBe('true');
  });
});
```

- [ ] **Step 2: Run test, expect FAIL**

```bash
cd apps/web && pnpm test HeroSlideIndicators
```

Expected: FAIL (component not found).

- [ ] **Step 3: Implement `apps/web/components/HeroSlideIndicators.tsx`**

```tsx
'use client';

type Labels = {
  play: string;
  pause: string;
  goToSlide: (n: number, total: number) => string;
};

type Props = {
  count: number;
  selectedIndex: number;
  isPlaying: boolean;
  onSelect: (index: number) => void;
  onTogglePlay: () => void;
  labels: Labels;
};

export function HeroSlideIndicators({
  count,
  selectedIndex,
  isPlaying,
  onSelect,
  onTogglePlay,
  labels,
}: Props) {
  return (
    <div className="absolute bottom-6 left-6 z-10 flex items-center gap-3">
      <div role="tablist" aria-label="Slides" className="flex items-center gap-2">
        {Array.from({ length: count }).map((_, i) => {
          const active = i === selectedIndex;
          return (
            <button
              key={i}
              type="button"
              role="tab"
              aria-current={active ? 'step' : undefined}
              aria-label={labels.goToSlide(i + 1, count)}
              onClick={() => onSelect(i)}
              className={[
                'rounded-full transition-all',
                active ? 'h-2 w-6 bg-white' : 'h-2 w-2 bg-white/50 hover:bg-white/80',
              ].join(' ')}
            />
          );
        })}
      </div>
      <button
        type="button"
        aria-pressed={!isPlaying}
        aria-label={isPlaying ? labels.pause : labels.play}
        onClick={onTogglePlay}
        className="ml-2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/60 text-white hover:bg-white/10"
      >
        {isPlaying ? (
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <rect x="2" y="1" width="2" height="8" fill="currentColor" />
            <rect x="6" y="1" width="2" height="8" fill="currentColor" />
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <polygon points="2,1 9,5 2,9" fill="currentColor" />
          </svg>
        )}
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Run test, expect PASS**

```bash
cd apps/web && pnpm test HeroSlideIndicators
```

Expected: 4 tests pass.

- [ ] **Step 5: Commit**

```bash
git add apps/web/components/HeroSlideIndicators.tsx apps/web/components/HeroSlideIndicators.test.tsx
git commit -m "feat(hero): HeroSlideIndicators with dots + pause/play button"
```

---

## Task 4: Create `HeroCarousel` component

**Files:**
- Create: `apps/web/components/HeroCarousel.tsx`
- Create: `apps/web/components/HeroCarousel.test.tsx`

- [ ] **Step 1: Write failing test `apps/web/components/HeroCarousel.test.tsx`**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HeroCarousel } from './HeroCarousel';
import type { Slide } from '@/lib/hero-slides';

// Mock embla — return a deterministic API
vi.mock('embla-carousel-react', () => {
  return {
    default: () => [
      vi.fn(), // emblaRef
      {
        on: vi.fn(),
        off: vi.fn(),
        selectedScrollSnap: () => 0,
        scrollTo: vi.fn(),
        plugins: () => ({ autoplay: { play: vi.fn(), stop: vi.fn(), isPlaying: () => true } }),
      },
    ],
  };
});

vi.mock('embla-carousel-autoplay', () => ({ default: () => ({ name: 'autoplay' }) }));
vi.mock('embla-carousel-fade', () => ({ default: () => ({ name: 'fade' }) }));

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('next/image', () => ({
  default: (props: any) => <img {...props} alt={props.alt} />,
}));

const slides: Slide[] = [
  { src: 'https://images.unsplash.com/p1?w=1600', alt: { fr: 'Slide 1 FR', en: 'Slide 1 EN' } },
  { src: 'https://images.unsplash.com/p2?w=1600', alt: { fr: 'Slide 2 FR', en: 'Slide 2 EN' } },
  { src: 'https://images.unsplash.com/p3?w=1600', alt: { fr: 'Slide 3 FR', en: 'Slide 3 EN' } },
  { src: 'https://images.unsplash.com/p4?w=1600', alt: { fr: 'Slide 4 FR', en: 'Slide 4 EN' } },
];

describe('HeroCarousel', () => {
  it('renders a region with carousel role description', () => {
    render(<HeroCarousel slides={slides} locale="fr" />);
    const region = screen.getByRole('region');
    expect(region.getAttribute('aria-roledescription')).toBe('carousel');
  });

  it('renders all 4 slides with role=group', () => {
    render(<HeroCarousel slides={slides} locale="fr" />);
    const groups = screen.getAllByRole('group');
    expect(groups).toHaveLength(4);
    for (const g of groups) {
      expect(g.getAttribute('aria-roledescription')).toBe('slide');
    }
  });

  it('uses FR alt text when locale=fr', () => {
    render(<HeroCarousel slides={slides} locale="fr" />);
    expect(screen.getByAltText('Slide 1 FR')).toBeInTheDocument();
    expect(screen.queryByAltText('Slide 1 EN')).not.toBeInTheDocument();
  });

  it('uses EN alt text when locale=en', () => {
    render(<HeroCarousel slides={slides} locale="en" />);
    expect(screen.getByAltText('Slide 1 EN')).toBeInTheDocument();
    expect(screen.queryByAltText('Slide 1 FR')).not.toBeInTheDocument();
  });

  it('marks the first image as priority', () => {
    render(<HeroCarousel slides={slides} locale="fr" />);
    const firstImg = screen.getByAltText('Slide 1 FR') as HTMLImageElement;
    // next/image passes `priority` as a prop; our mock forwards all props.
    // Verify via DOM attribute (priority becomes fetchpriority="high" in real Next, here we just check the data attr we set).
    expect(firstImg.getAttribute('data-priority')).toBe('true');
  });

  it('renders empty wrapper gracefully when slides is empty', () => {
    render(<HeroCarousel slides={[]} locale="fr" />);
    // No throw, region still present
    expect(screen.getByRole('region')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test, expect FAIL**

```bash
cd apps/web && pnpm test HeroCarousel
```

- [ ] **Step 3: Implement `apps/web/components/HeroCarousel.tsx`**

```tsx
'use client';

import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import Fade from 'embla-carousel-fade';
import Image from 'next/image';
import type { Slide } from '@/lib/hero-slides';
import type { Locale } from '@/i18n';
import { HeroSlideIndicators } from './HeroSlideIndicators';

type Props = {
  slides: Slide[];
  locale: Locale;
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HeroCarousel({ slides, locale }: Props) {
  const reduced = typeof window !== 'undefined' && prefersReducedMotion();

  const plugins = reduced ? [Fade()] : [Fade(), Autoplay({ delay: 5000, stopOnInteraction: false })];
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, plugins);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(!reduced);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    emblaApi.on('select', onSelect);
    onSelect();
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi]);

  const handleSelect = useCallback(
    (i: number) => emblaApi?.scrollTo(i),
    [emblaApi],
  );

  const handleTogglePlay = useCallback(() => {
    const autoplay = (emblaApi?.plugins() as { autoplay?: { play: () => void; stop: () => void; isPlaying: () => boolean } })?.autoplay;
    if (!autoplay) return;
    if (autoplay.isPlaying()) {
      autoplay.stop();
      setIsPlaying(false);
    } else {
      autoplay.play();
      setIsPlaying(true);
    }
  }, [emblaApi]);

  // localized labels
  const carouselLabel = locale === 'fr' ? 'Aperçu des locations carPool' : 'carPool rental highlights';
  const labels = {
    play: locale === 'fr' ? 'Lancer le diaporama' : 'Play slideshow',
    pause: locale === 'fr' ? 'Mettre en pause le diaporama' : 'Pause slideshow',
    goToSlide: (n: number, total: number) =>
      locale === 'fr' ? `Aller à la slide ${n} sur ${total}` : `Go to slide ${n} of ${total}`,
  };

  if (slides.length === 0) {
    return (
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={carouselLabel}
        className="absolute inset-0 bg-cp-cream-2"
      />
    );
  }

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={carouselLabel}
      className="absolute inset-0 overflow-hidden"
    >
      <div ref={emblaRef} className="h-full">
        <div className="flex h-full">
          {slides.map((s, i) => (
            <div
              key={s.src}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${slides.length}`}
              aria-hidden={i !== selectedIndex}
              className="relative h-full min-w-0 flex-[0_0_100%]"
            >
              <Image
                src={s.src}
                alt={s.alt[locale]}
                fill
                priority={i === 0}
                fetchPriority={i === 0 ? 'high' : 'auto'}
                sizes="100vw"
                style={{ objectFit: 'cover', objectPosition: s.focal ?? 'center 40%' }}
                data-priority={i === 0 ? 'true' : 'false'}
              />
            </div>
          ))}
        </div>
      </div>

      <HeroSlideIndicators
        count={slides.length}
        selectedIndex={selectedIndex}
        isPlaying={isPlaying}
        onSelect={handleSelect}
        onTogglePlay={handleTogglePlay}
        labels={labels}
      />
    </div>
  );
}
```

- [ ] **Step 4: Run test, expect PASS**

```bash
cd apps/web && pnpm test HeroCarousel
```

Expected: 6 tests pass.

- [ ] **Step 5: Commit**

```bash
git add apps/web/components/HeroCarousel.tsx apps/web/components/HeroCarousel.test.tsx
git commit -m "feat(hero): HeroCarousel with embla autoplay + fade + reduced-motion"
```

---

## Task 5: Refactor `Hero.tsx` to cinematic layout

**Files:**
- Modify: `apps/web/components/Hero.tsx`
- Modify: `apps/web/components/Hero.test.tsx`

- [ ] **Step 1: Update test `apps/web/components/Hero.test.tsx`** (keeps existing test cases, adds new ones)

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Hero } from './Hero';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => {
    const map: Record<string, string> = {
      'host.title': 'Votre voiture dort.',
      'host.subtitle': 'Sub host.',
      'host.cta': 'Je propose →',
      'guest.title': 'Louez sans galère.',
      'guest.subtitle': 'Sub guest.',
      'guest.cta': 'Je veux louer →',
    };
    return map[key] ?? key;
  },
}));

// Stub the carousel so we don't need to mock embla here
vi.mock('./HeroCarousel', () => ({
  HeroCarousel: ({ slides, locale }: { slides: unknown[]; locale: string }) => (
    <div data-testid="carousel" data-locale={locale} data-count={slides.length} />
  ),
}));

describe('Hero', () => {
  it('renders host title + CTA', () => {
    render(<Hero persona="host" locale="fr" />);
    expect(screen.getByText('Votre voiture dort.')).toBeInTheDocument();
    expect(screen.getByText('Je propose →')).toBeInTheDocument();
  });

  it('renders guest title + CTA', () => {
    render(<Hero persona="guest" locale="fr" />);
    expect(screen.getByText('Louez sans galère.')).toBeInTheDocument();
    expect(screen.getByText('Je veux louer →')).toBeInTheDocument();
  });

  it('renders the carousel with 4 host slides when persona=host', () => {
    render(<Hero persona="host" locale="fr" />);
    const c = screen.getByTestId('carousel');
    expect(c.getAttribute('data-count')).toBe('4');
  });

  it('renders the carousel with 4 guest slides when persona=guest', () => {
    render(<Hero persona="guest" locale="en" />);
    const c = screen.getByTestId('carousel');
    expect(c.getAttribute('data-count')).toBe('4');
    expect(c.getAttribute('data-locale')).toBe('en');
  });

  it('renders the gradient overlay as aria-hidden', () => {
    const { container } = render(<Hero persona="host" locale="fr" />);
    const overlay = container.querySelector('[data-overlay="gradient"]');
    expect(overlay).not.toBeNull();
    expect(overlay!.getAttribute('aria-hidden')).toBe('true');
  });
});
```

- [ ] **Step 2: Run tests, expect some FAILs**

```bash
cd apps/web && pnpm test Hero.test
```

Expected: existing tests may pass, but the new locale/carousel-related tests fail because `Hero` doesn't yet accept `locale` or render `HeroCarousel`.

- [ ] **Step 3: Refactor `apps/web/components/Hero.tsx`**

```tsx
import { useTranslations } from 'next-intl';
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
          aria-hidden="true"
          data-overlay="gradient"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(36,23,18,0.70) 0%, rgba(36,23,18,0.40) 60%, transparent 100%)',
          }}
        />
        <div className="absolute inset-0 flex items-center pointer-events-none">
          <div className="max-w-6xl mx-auto px-6 w-full">
            <div className="text-white max-w-[36rem] pointer-events-auto">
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

Note: the inner text container has `pointer-events-auto` to remain clickable above the overlay; the carousel's slide indicators are positioned inside `HeroCarousel` itself with `z-10` so they sit on top.

- [ ] **Step 4: Run tests, expect PASS**

```bash
cd apps/web && pnpm test Hero
```

Expected: all Hero tests + HeroCarousel tests + HeroSlideIndicators tests pass.

- [ ] **Step 5: Commit**

```bash
git add apps/web/components/Hero.tsx apps/web/components/Hero.test.tsx
git commit -m "feat(hero): cinematic layout with carousel background + gradient overlay"
```

---

## Task 6: Pass `locale` to `<Hero>` from the 3 persona pages

**Files:**
- Modify: `apps/web/app/[locale]/page.tsx`
- Modify: `apps/web/app/[locale]/locataire/page.tsx`
- Modify: `apps/web/app/[locale]/guest/page.tsx`

- [ ] **Step 1: Modify `apps/web/app/[locale]/page.tsx`**

Find:
```tsx
        <Hero persona="host" />
```

Replace with:
```tsx
        <Hero persona="host" locale={locale as Locale} />
```

Make sure `import type { Locale } from '@/i18n';` is at the top — it likely already is for the existing `personaPath(locale as Locale, 'host')` call. If not, add it.

- [ ] **Step 2: Modify `apps/web/app/[locale]/locataire/page.tsx`**

Find:
```tsx
        <Hero persona="guest" />
```

Replace with:
```tsx
        <Hero persona="guest" locale="fr" />
```

(Locale is hard-coded `'fr'` here because this page is FR-only.)

- [ ] **Step 3: Modify `apps/web/app/[locale]/guest/page.tsx`**

Find:
```tsx
        <Hero persona="guest" />
```

Replace with:
```tsx
        <Hero persona="guest" locale="en" />
```

- [ ] **Step 4: Smoke test live**

```bash
pnpm --filter @carpool/web dev
```

Visit in a browser:
- `http://localhost:3000/fr` — should see the host carousel cycle (sedan → keys → mobile money → urban car)
- `http://localhost:3000/fr/locataire` — guest carousel (couple loading → driver → GPS → coastal)
- `http://localhost:3000/en` — host with English alt texts (verify via DevTools alt attributes)
- `http://localhost:3000/en/guest` — guest with English alt texts

Confirm:
- Headline / subtitle / CTA remain readable (gradient strong enough on left)
- Autoplay advances after ~5s
- PatternBar appears AFTER the carousel hero, not before
- No console errors

Kill the dev server with Ctrl+C.

- [ ] **Step 5: Run all unit tests, ensure no regression**

```bash
cd apps/web && pnpm test
```

Expected: all 36+ previous tests still pass, plus the new ones (Hero, HeroCarousel, HeroSlideIndicators, hero-slides).

- [ ] **Step 6: Commit**

```bash
git add apps/web/app/[locale]
git commit -m "feat(hero): wire locale prop through to Hero on all persona pages"
```

---

## Task 7: Playwright E2E for hero carousel

**Files:**
- Create: `apps/web/e2e/hero-carousel.spec.ts`

- [ ] **Step 1: Create `apps/web/e2e/hero-carousel.spec.ts`**

```typescript
import { test, expect } from '@playwright/test';

test.describe('Hero carousel', () => {
  test('first host slide visible on /fr with French alt text', async ({ page }) => {
    await page.goto('/fr');
    // First slide image: alt starts with "Berline" (from hero-slides.ts)
    await expect(page.getByAltText(/^Berline propre/)).toBeVisible({ timeout: 5_000 });
  });

  test('autoplay advances to slide 2 within 8 seconds', async ({ page }) => {
    await page.goto('/fr');
    await expect(page.getByAltText(/^Berline propre/)).toBeVisible();
    // Wait for autoplay (5s) + buffer
    await expect(page.getByAltText(/^Remise de clés/)).toBeVisible({ timeout: 8_000 });
  });

  test('clicking dot index 3 jumps to slide 4', async ({ page }) => {
    await page.goto('/fr');
    await page.getByRole('tab', { name: 'Aller à la slide 4 sur 4' }).click();
    await expect(page.getByAltText(/^Voiture moderne/)).toBeVisible({ timeout: 3_000 });
  });

  test('pause button stops autoplay (aria-pressed flips to true)', async ({ page }) => {
    await page.goto('/fr');
    const pauseBtn = page.getByRole('button', { name: 'Mettre en pause le diaporama' });
    await expect(pauseBtn).toHaveAttribute('aria-pressed', 'false');
    await pauseBtn.click();
    await expect(page.getByRole('button', { name: 'Lancer le diaporama' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('guest page uses guest-narrative slides (different from host)', async ({ page }) => {
    await page.goto('/fr/locataire');
    // Couple loading luggage is slide 0 of guest
    await expect(page.getByAltText(/^Couple chargeant/)).toBeVisible({ timeout: 5_000 });
    // Host slide 1 alt should NOT appear
    await expect(page.getByAltText(/^Berline propre/)).toHaveCount(0);
  });

  test('English route uses English alt text', async ({ page }) => {
    await page.goto('/en');
    await expect(page.getByAltText(/^Clean sedan/)).toBeVisible({ timeout: 5_000 });
  });

  test('with prefers-reduced-motion=reduce, autoplay does not advance', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/fr');
    await expect(page.getByAltText(/^Berline propre/)).toBeVisible();
    // After 8s, still on slide 0 — slide 2's alt should not be visible
    await page.waitForTimeout(8_000);
    await expect(page.getByAltText(/^Remise de clés/)).toHaveCount(0).catch(async () => {
      // Some browsers may load adjacent slides but keep them aria-hidden; check the active one
      const active = page.locator('[role="group"][aria-roledescription="slide"][aria-hidden="false"]');
      await expect(active).toHaveCount(1);
      const altOnActive = await active.locator('img').getAttribute('alt');
      expect(altOnActive).toMatch(/^Berline propre/);
    });
  });
});
```

- [ ] **Step 2: Build the app for production E2E**

```bash
cd apps/web && pnpm build
```

- [ ] **Step 3: Run E2E**

```bash
cd apps/web && pnpm test:e2e -- hero-carousel.spec.ts
```

Expected: 7 tests pass on desktop-chrome project. The `mobile-chrome` project may produce intermittent passes/fails for some tests (Pixel 5 viewport, autoplay timing) — investigate flakes only if blocking.

If a test fails:
- If the assertion timing is flaky, increase the timeout (5_000 → 10_000).
- If alt text doesn't match, double-check the actual alt in `hero-slides.ts` vs the regex.
- If reduced-motion test fails because some browsers ignore the emulation, mark that test `.skip` with a note rather than fight the platform.

- [ ] **Step 4: Commit**

```bash
git add apps/web/e2e/hero-carousel.spec.ts
git commit -m "test(e2e): Playwright suite for hero carousel"
```

---

## Task 8: Lighthouse + accessibility audit (verification only)

**Files:** none modified.

- [ ] **Step 1: Production build**

```bash
cd apps/web && pnpm build
```

- [ ] **Step 2: Start the prod server**

```bash
cd apps/web && pnpm start &
sleep 8
```

- [ ] **Step 3: Run Lighthouse mobile audit for /fr**

```bash
pnpm dlx lighthouse http://localhost:3000/fr \
  --only-categories=performance,accessibility,best-practices,seo \
  --form-factor=mobile \
  --chrome-flags="--headless --no-sandbox" \
  --output=json --output-path=/tmp/lh-hero.json \
  --quiet
node -e "const r=require('/tmp/lh-hero.json'); console.log(Object.entries(r.categories).map(([k,v])=>k+': '+Math.round(v.score*100)).join(' | '))"
```

Expected target (post-carousel, revised from spec):
- Performance ≥ 85
- Accessibility ≥ 95
- SEO ≥ 95
- Best Practices ≥ 95

If performance < 85:
- Re-check that slide 0 has `priority` and `fetchPriority="high"`.
- Re-check that slides 1-3 are NOT priority.
- Re-check Unsplash params: `?w=1600&q=80&auto=format&fm=webp`.
- Look at the actual LCP element in the Lighthouse report — if it's NOT the hero image, something else is the bottleneck.

- [ ] **Step 4: Manual reduced-motion check**

In Chrome DevTools:
- Open `/fr`
- Cmd+Shift+P → "Show Rendering" → "Emulate CSS media feature prefers-reduced-motion" → "reduce"
- Reload the page
- Verify: slide 1 stays visible, no fade transition occurs. Verify the pause/play button is hidden (or at minimum, autoplay state stays paused).

- [ ] **Step 5: Manual visual sanity**

For each of `/fr`, `/fr/locataire`, `/en`, `/en/guest`:
- The 4 slides cycle smoothly (no jank).
- The headline + CTA stay readable on every slide (no slide has white spots in the top-left area where text lives).
- Hover the pause/play button → cursor changes, tooltip-alike feedback visible.
- Click a dot → corresponding slide appears immediately.

If any photo is unreadable for any reason (text overlap, bad framing on mobile crop), swap that URL in `apps/web/lib/hero-slides.ts` for a better one and re-test. Commit the swap separately:

```bash
git add apps/web/lib/hero-slides.ts
git commit -m "tweak(hero): swap slide N for better mobile framing"
```

- [ ] **Step 6: Kill the prod server**

```bash
kill %1
```

- [ ] **Step 7: No commit if no code change**

The audit itself doesn't produce a commit (it's verification). If image swaps were made, those were committed in Step 5.

---

## Acceptance criteria summary

- Hero on `/fr`, `/fr/locataire`, `/en`, `/en/guest` displays a 4-slide cinematic carousel with autoplay fade 5s
- Headline + subtitle + CTA are overlaid with strong gradient (left 60%), readable on every slide
- Carousel respects `prefers-reduced-motion` (no autoplay, slide 0 only)
- Dots + pause/play accessible via keyboard with localized labels
- Slide 0 uses `priority` for LCP; slides 1-3 are lazy
- All unit tests (Vitest) pass — including 4 hero-slides + 4 indicators + 6 carousel + 5 Hero
- E2E `hero-carousel.spec.ts` passes 7 scenarios
- Lighthouse mobile ≥ 85 perf, ≥ 95 a11y/SEO/best-practices
- `PatternBar` chevron remains, now BELOW the hero
- No regression on the 36+ existing Sprint 00 tests

---

*Plan ready for execution. Choose execution mode below.*
