import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FAQ } from './FAQ';

const items = [
  { q: 'Quand carPool ?', a: 'Phase 1 Cotonou juin 2026.' },
  { q: 'Caution ?',       a: 'Bloquée via KKiaPay.' },
  { q: 'Litige ?',        a: 'Arbitrage agent.' },
  { q: 'Paiements ?',     a: 'MTN, Moov, Orange.' },
  { q: 'WhatsApp ?',      a: 'Fallback SMS.' },
];

vi.mock('next-intl', () => ({
  useTranslations: () => Object.assign(
    (key: string) => key,
    { raw: (key: string) => (key === 'items' ? items : null) },
  ),
}));

describe('FAQ', () => {
  it('renders 5 questions as <details> elements', () => {
    const { container } = render(<FAQ />);
    const details = container.querySelectorAll('details');
    expect(details).toHaveLength(5);
  });

  it('each <details> has a <summary> with the question text', () => {
    render(<FAQ />);
    expect(screen.getByText('Quand carPool ?')).toBeInTheDocument();
    expect(screen.getByText('Paiements ?')).toBeInTheDocument();
  });

  it('clicking a summary toggles the open attribute', () => {
    const { container } = render(<FAQ />);
    const details = container.querySelectorAll('details');
    const summary = details[0].querySelector('summary')!;
    expect(details[0].open).toBe(false);
    fireEvent.click(summary);
    expect(details[0].open).toBe(true);
  });
});
