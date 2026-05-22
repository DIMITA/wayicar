import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { CarIllustration } from './CarIllustration';

describe('CarIllustration', () => {
  it('renders sedan variant SVG', () => {
    const { container } = render(<CarIllustration variant="sedan" />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute('data-variant')).toBe('sedan');
  });

  it('applies color prop to body fill', () => {
    const { container } = render(<CarIllustration variant="suv" color="#5F7355" />);
    const body = container.querySelector('[data-role="body"]');
    expect(body?.getAttribute('fill')).toBe('#5F7355');
  });

  it('supports all 5 variants', () => {
    const variants = ['sedan', 'suv', 'hatch', 'mini', 'mini_bus'] as const;
    for (const v of variants) {
      const { container } = render(<CarIllustration variant={v} />);
      expect(container.querySelector(`svg[data-variant="${v}"]`)).not.toBeNull();
    }
  });
});
