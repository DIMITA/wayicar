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

describe('Hero', () => {
  it('shows host content when persona=host', () => {
    render(<Hero persona="host" />);
    expect(screen.getByText('Votre voiture dort.')).toBeInTheDocument();
    expect(screen.getByText('Je propose →')).toBeInTheDocument();
  });

  it('shows guest content when persona=guest', () => {
    render(<Hero persona="guest" />);
    expect(screen.getByText('Louez sans galère.')).toBeInTheDocument();
    expect(screen.getByText('Je veux louer →')).toBeInTheDocument();
  });
});
