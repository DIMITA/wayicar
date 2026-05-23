import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { CounterBanner } from './CounterBanner';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

describe('CounterBanner', () => {
  it('renders the initial count as static text', () => {
    render(<CounterBanner initialCount={47} />);
    expect(screen.getByText('47')).toBeInTheDocument();
  });

  it('renders zero gracefully', () => {
    render(<CounterBanner initialCount={0} />);
    expect(screen.getByText('0')).toBeInTheDocument();
  });

  it('renders the label and subtitle from i18n', () => {
    render(<CounterBanner initialCount={0} />);
    expect(screen.getByText('label')).toBeInTheDocument();
    expect(screen.getByText('subtitle')).toBeInTheDocument();
  });
});
