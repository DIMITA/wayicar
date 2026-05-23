'use client';

import { useCallback, useEffect, useState } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import Fade from 'embla-carousel-fade';
import Image from 'next/image';
import type { Slide } from '@/lib/hero-slides';
import type { Locale } from '@/i18n';
import { HeroSlideIndicators } from './HeroSlideIndicators';

type Props = {
  slides: Slide[];
  locale: Locale;
};

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function HeroCarousel({ slides, locale }: Props) {
  const reduced = typeof window !== 'undefined' && prefersReducedMotion();

  const plugins = reduced ? [Fade()] : [Fade(), Autoplay({ delay: 5000, stopOnInteraction: false })];
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, plugins);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(!reduced);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    emblaApi.on('select', onSelect);
    onSelect();
    return () => {
      emblaApi.off('select', onSelect);
    };
  }, [emblaApi]);

  const handleSelect = useCallback(
    (i: number) => emblaApi?.scrollTo(i),
    [emblaApi],
  );

  const handleTogglePlay = useCallback(() => {
    const autoplay = (emblaApi?.plugins() as { autoplay?: { play: () => void; stop: () => void; isPlaying: () => boolean } })?.autoplay;
    if (!autoplay) return;
    if (autoplay.isPlaying()) {
      autoplay.stop();
      setIsPlaying(false);
    } else {
      autoplay.play();
      setIsPlaying(true);
    }
  }, [emblaApi]);

  const carouselLabel = locale === 'fr' ? 'Aperçu des locations carPool' : 'carPool rental highlights';
  const labels = {
    play: locale === 'fr' ? 'Lancer le diaporama' : 'Play slideshow',
    pause: locale === 'fr' ? 'Mettre en pause le diaporama' : 'Pause slideshow',
    goToSlide: (n: number, total: number) =>
      locale === 'fr' ? `Aller à la slide ${n} sur ${total}` : `Go to slide ${n} of ${total}`,
  };

  if (slides.length === 0) {
    return (
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={carouselLabel}
        className="absolute inset-0 bg-cp-cream-2"
      />
    );
  }

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={carouselLabel}
      className="absolute inset-0 overflow-hidden"
    >
      <div ref={emblaRef} className="h-full">
        <div className="flex h-full">
          {slides.map((s, i) => (
            <div
              key={s.src}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${slides.length}`}
              className="relative h-full min-w-0 flex-[0_0_100%]"
            >
              <Image
                src={s.src}
                alt={s.alt[locale]}
                fill
                priority={i === 0}
                fetchPriority={i === 0 ? 'high' : 'auto'}
                sizes="100vw"
                style={{ objectFit: 'cover', objectPosition: s.focal ?? 'center 40%' }}
                data-priority={i === 0 ? 'true' : 'false'}
              />
            </div>
          ))}
        </div>
      </div>

      <HeroSlideIndicators
        count={slides.length}
        selectedIndex={selectedIndex}
        isPlaying={isPlaying}
        onSelect={handleSelect}
        onTogglePlay={handleTogglePlay}
        labels={labels}
      />
    </div>
  );
}
