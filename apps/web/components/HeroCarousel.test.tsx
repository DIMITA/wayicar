import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HeroCarousel } from './HeroCarousel';
import type { Slide } from '@/lib/hero-slides';

// Mock embla
vi.mock('embla-carousel-react', () => {
  return {
    default: () => [
      vi.fn(),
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
    expect(firstImg.getAttribute('data-priority')).toBe('true');
  });

  it('renders empty wrapper gracefully when slides is empty', () => {
    render(<HeroCarousel slides={[]} locale="fr" />);
    expect(screen.getByRole('region')).toBeInTheDocument();
  });
});
