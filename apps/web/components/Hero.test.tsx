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
