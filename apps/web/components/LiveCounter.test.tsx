// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { LiveCounter } from './LiveCounter';

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, params?: Record<string, unknown>) => {
    if (key === 'sticky.counter' && params) return `${params.count} inscrits`;
    return key;
  },
}));

describe('LiveCounter', () => {
  it('renders initial count from prop', () => {
    render(<LiveCounter initial={17} translationKey="sticky.counter" />);
    const el = screen.getByText('17 inscrits');
    expect(el.textContent).toContain('17');
  });
});
