import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CounterBanner } from './CounterBanner';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

vi.mock('../LiveCounter', () => ({
  LiveCounter: ({ initial }: { initial: number }) => <span data-testid="live-counter">{initial}</span>,
}));

describe('CounterBanner', () => {
  it('renders the initial count via LiveCounter', () => {
    render(<CounterBanner initialCount={47} />);
    expect(screen.getByTestId('live-counter').textContent).toBe('47');
  });

  it('renders the label and subtitle from i18n', () => {
    render(<CounterBanner initialCount={0} />);
    expect(screen.getByText('label')).toBeInTheDocument();
    expect(screen.getByText('subtitle')).toBeInTheDocument();
  });
});
