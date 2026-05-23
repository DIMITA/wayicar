import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { HowItWorks } from './HowItWorks';

const hostSteps = [
  { num: '01', icon: '📱', title: 'Inscris-toi', body: 'Phone KYC' },
  { num: '02', icon: '🚗', title: 'Liste ta voiture', body: 'Photos' },
  { num: '03', icon: '✓',  title: 'Reçois demandes', body: 'Accepte' },
  { num: '04', icon: '💰', title: 'Sois payé', body: 'Mobile Money' },
];
const guestSteps = [
  { num: '01', icon: '📱', title: 'Inscris-toi', body: 'Phone KYC' },
  { num: '02', icon: '🔍', title: 'Trouve ta voiture', body: 'Recherche' },
  { num: '03', icon: '💳', title: 'Réserve et paie', body: 'KKiaPay' },
  { num: '04', icon: '🛣', title: 'Roule', body: 'Check-in' },
];

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign(
    (key: string) => key,
    {
      raw: (key: string) => {
        if (key === 'host') return hostSteps;
        if (key === 'guest') return guestSteps;
        return null;
      },
    },
  ),
}));

describe('HowItWorks', () => {
  it('renders 4 host steps when persona=host', () => {
    render(<HowItWorks persona="host" />);
    expect(screen.getByText('Liste ta voiture')).toBeInTheDocument();
    expect(screen.getByText('Sois payé')).toBeInTheDocument();
    expect(screen.queryByText('Trouve ta voiture')).not.toBeInTheDocument();
  });

  it('renders 4 guest steps when persona=guest', () => {
    render(<HowItWorks persona="guest" />);
    expect(screen.getByText('Trouve ta voiture')).toBeInTheDocument();
    expect(screen.getByText('Roule')).toBeInTheDocument();
    expect(screen.queryByText('Liste ta voiture')).not.toBeInTheDocument();
  });

  it('renders the section heading', () => {
    render(<HowItWorks persona="host" />);
    expect(screen.getByText('heading')).toBeInTheDocument();
  });
});
