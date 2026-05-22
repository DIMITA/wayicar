import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { HeroSlideIndicators } from './HeroSlideIndicators';

const labels = {
  play: 'Play',
  pause: 'Pause',
  goToSlide: (n: number, total: number) => `Go to slide ${n} of ${total}`,
};

describe('HeroSlideIndicators', () => {
  it('renders one button per slide', () => {
    render(
      <HeroSlideIndicators
        count={4}
        selectedIndex={0}
        isPlaying
        onSelect={() => {}}
        onTogglePlay={() => {}}
        labels={labels}
      />,
    );
    const dots = screen.getAllByRole('button', { name: /Go to slide/ });
    expect(dots).toHaveLength(4);
  });

  it('marks the active dot with aria-current="step"', () => {
    render(
      <HeroSlideIndicators
        count={4}
        selectedIndex={2}
        isPlaying
        onSelect={() => {}}
        onTogglePlay={() => {}}
        labels={labels}
      />,
    );
    const active = screen.getByRole('button', { name: 'Go to slide 3 of 4' });
    expect(active.getAttribute('aria-current')).toBe('step');
    const inactive = screen.getByRole('button', { name: 'Go to slide 1 of 4' });
    expect(inactive.getAttribute('aria-current')).toBeNull();
  });

  it('calls onSelect with the dot index on click', () => {
    const onSelect = vi.fn();
    render(
      <HeroSlideIndicators
        count={4}
        selectedIndex={0}
        isPlaying
        onSelect={onSelect}
        onTogglePlay={() => {}}
        labels={labels}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Go to slide 3 of 4' }));
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('toggles play/pause and updates aria-pressed accordingly', () => {
    const onTogglePlay = vi.fn();
    const { rerender } = render(
      <HeroSlideIndicators
        count={4}
        selectedIndex={0}
        isPlaying
        onSelect={() => {}}
        onTogglePlay={onTogglePlay}
        labels={labels}
      />,
    );
    const btn = screen.getByRole('button', { name: 'Pause' });
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(btn);
    expect(onTogglePlay).toHaveBeenCalled();

    rerender(
      <HeroSlideIndicators
        count={4}
        selectedIndex={0}
        isPlaying={false}
        onSelect={() => {}}
        onTogglePlay={onTogglePlay}
        labels={labels}
      />,
    );
    const btn2 = screen.getByRole('button', { name: 'Play' });
    expect(btn2.getAttribute('aria-pressed')).toBe('true');
  });
});
