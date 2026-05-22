import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { Navbar } from './Navbar';

afterEach(cleanup);

vi.mock('next-intl', () => ({
  useTranslations: (ns: string) => (key: string) => `${ns}.${key}`,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/fr',
}));
vi.mock('next/link', () => ({
  default: ({ children, href, 'aria-current': ariaCurrent }: any) => (
    <a href={href} aria-current={ariaCurrent}>{children}</a>
  ),
}));

describe('Navbar', () => {
  it('renders wordmark, tab switcher, locale toggle and CTA', () => {
    render(<Navbar locale="fr" />);
    expect(screen.getByText('car')).toBeInTheDocument();
    expect(screen.getByText('Pool')).toBeInTheDocument();
    expect(screen.getByText('nav.switchToHost')).toBeInTheDocument();
    expect(screen.getByText('nav.switchToGuest')).toBeInTheDocument();
    expect(screen.getByText('FR')).toBeInTheDocument();
    expect(screen.getByText('EN')).toBeInTheDocument();
    expect(screen.getByText('nav.cta')).toBeInTheDocument();
  });

  it('locale switcher link to /en preserves host persona', () => {
    render(<Navbar locale="fr" />);
    const enLink = screen.getByText('EN').closest('a')!;
    expect(enLink.getAttribute('href')).toBe('/en');
  });
});
