import { describe, it, expect } from 'vitest';
import { heroSlides } from './hero-slides';

describe('heroSlides', () => {
  it('has exactly 4 slides per persona', () => {
    expect(heroSlides.host).toHaveLength(4);
    expect(heroSlides.guest).toHaveLength(4);
  });

  it('every slide has a valid Unsplash src', () => {
    const all = [...heroSlides.host, ...heroSlides.guest];
    for (const s of all) {
      expect(s.src).toMatch(/^https:\/\/images\.unsplash\.com\//);
      expect(s.src).toContain('fm=webp');
      expect(s.src).toContain('w=1600');
    }
  });

  it('every slide has non-empty alt text in both locales', () => {
    const all = [...heroSlides.host, ...heroSlides.guest];
    for (const s of all) {
      expect(s.alt.fr.length).toBeGreaterThan(10);
      expect(s.alt.en.length).toBeGreaterThan(10);
    }
  });

  it('host slides have different alt texts from guest slides', () => {
    const hostFr = heroSlides.host.map((s) => s.alt.fr);
    const guestFr = heroSlides.guest.map((s) => s.alt.fr);
    for (const h of hostFr) {
      expect(guestFr).not.toContain(h);
    }
  });
});
