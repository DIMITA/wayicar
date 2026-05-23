import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ForWhom } from './ForWhom';

const items = [
  { emoji: '🏖', title: 'Vous partez à Grand-Popo', body: 'Body 1' },
  { emoji: '🚗', title: 'Vous avez une 2ème voiture', body: 'Body 2' },
  { emoji: '✈️', title: 'Touriste à Cotonou', body: 'Body 3' },
  { emoji: '🚛', title: 'PME flotte', body: 'Body 4' },
];

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign(
    (key: string) => key,
    { raw: (key: string) => (key === 'items' ? items : null) },
  ),
}));

describe('ForWhom', () => {
  it('renders 4 use-cases with their titles', () => {
    render(<ForWhom />);
    expect(screen.getByText('Vous partez à Grand-Popo')).toBeInTheDocument();
    expect(screen.getByText('PME flotte')).toBeInTheDocument();
  });

  it('renders the 4 emojis', () => {
    render(<ForWhom />);
    expect(screen.getByText('🏖')).toBeInTheDocument();
    expect(screen.getByText('🚛')).toBeInTheDocument();
  });
});
