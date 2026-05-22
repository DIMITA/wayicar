import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { CarPoolMark, CarPoolWordmark } from './CarPoolWordmark';

describe('CarPoolMark', () => {
  it('renders an SVG with the cocoa diamond and terra inner', () => {
    const { container } = render(<CarPoolMark size={40} />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg!.getAttribute('width')).toBe('40');
  });

  it('uses cream foreground when dark', () => {
    const { container } = render(<CarPoolMark dark />);
    const firstPath = container.querySelector('svg path');
    expect(firstPath?.getAttribute('fill')).toBe('#F4EBDD');
  });
});

describe('CarPoolWordmark', () => {
  it('renders mark + text', () => {
    const { container } = render(<CarPoolWordmark size={28} />);
    expect(container.querySelector('svg')).not.toBeNull();
    expect(container.textContent).toContain('car');
    expect(container.textContent).toContain('Pool');
  });
});
