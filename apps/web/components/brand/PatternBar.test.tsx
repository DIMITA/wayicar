import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { PatternBar } from './PatternBar';

describe('PatternBar', () => {
  it('renders with chevron kind by default', () => {
    const { container } = render(<PatternBar />);
    const el = container.firstChild as HTMLElement;
    expect(el).toBeInTheDocument();
    expect(el.style.backgroundImage).toContain('linear-gradient(135deg');
  });

  it('renders dots pattern when kind=dots', () => {
    const { container } = render(<PatternBar kind="dots" />);
    const el = container.firstChild as HTMLElement;
    expect(el.style.backgroundImage).toContain('radial-gradient');
  });

  it('applies height in px', () => {
    const { container } = render(<PatternBar height={24} />);
    const el = container.firstChild as HTMLElement;
    expect(el.style.height).toBe('24px');
  });
});
