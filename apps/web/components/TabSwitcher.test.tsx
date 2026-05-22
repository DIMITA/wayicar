import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

afterEach(cleanup);
import { TabSwitcher } from './TabSwitcher';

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

describe('TabSwitcher', () => {
  it('marks host as active on /fr root', () => {
    render(<TabSwitcher locale="fr" />);
    const hostTab = screen.getByText('nav.switchToHost').closest('a')!;
    expect(hostTab.getAttribute('aria-current')).toBe('page');
  });

  it('links to /fr/locataire for guest persona', () => {
    render(<TabSwitcher locale="fr" />);
    const guestTab = screen.getByText('nav.switchToGuest').closest('a')!;
    expect(guestTab.getAttribute('href')).toBe('/fr/locataire');
  });
});
