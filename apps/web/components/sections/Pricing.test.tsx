import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { Pricing } from './Pricing';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string) => {
    const map: Record<string, string> = {
      heading: "Commission transparente. Pas d'abonnement.",
      body: 'Vous gardez la main sur vos prix. Pas de coûts cachés.',
      footnote: 'Le détail au lancement.',
    };
    return map[key] ?? key;
  },
}));

vi.mock('../brand/PatternBar', () => ({
  PatternBar: () => <div data-testid="pattern-bar" />,
}));

describe('Pricing', () => {
  it('renders heading and body', () => {
    const { container } = render(<Pricing />);
    const section = container.querySelector('section');
    expect(within(section!).getByText(/Commission transparente/)).toBeInTheDocument();
    expect(within(section!).getByText(/gardez la main sur vos prix/)).toBeInTheDocument();
  });

  it('does NOT include any percent sign in the rendered DOM', () => {
    const { container } = render(<Pricing />);
    expect(container.textContent).not.toContain('%');
  });
});
