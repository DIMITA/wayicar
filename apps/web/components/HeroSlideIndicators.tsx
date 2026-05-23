'use client';

type Labels = {
  play: string;
  pause: string;
  goToSlide: (n: number, total: number) => string;
};

type Props = {
  count: number;
  selectedIndex: number;
  isPlaying: boolean;
  onSelect: (index: number) => void;
  onTogglePlay: () => void;
  labels: Labels;
};

export function HeroSlideIndicators({
  count,
  selectedIndex,
  isPlaying,
  onSelect,
  onTogglePlay,
  labels,
}: Props) {
  return (
    <div className="absolute bottom-6 left-6 z-10 flex items-center gap-3">
      <div aria-label="Slides" className="flex items-center gap-2">
        {Array.from({ length: count }).map((_, i) => {
          const active = i === selectedIndex;
          return (
            <button
              key={i}
              type="button"
              aria-current={active ? 'step' : undefined}
              aria-label={labels.goToSlide(i + 1, count)}
              onClick={() => onSelect(i)}
              className="inline-flex items-center justify-center p-2 -m-2"
            >
              <span
                className={[
                  'block rounded-full transition-all',
                  active ? 'h-2 w-6 bg-white' : 'h-2 w-2 bg-white/50 hover:bg-white/80',
                ].join(' ')}
              />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        aria-pressed={!isPlaying}
        aria-label={isPlaying ? labels.pause : labels.play}
        onClick={onTogglePlay}
        className="ml-2 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/60 text-white hover:bg-white/10"
      >
        {isPlaying ? (
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <rect x="2" y="1" width="2" height="8" fill="currentColor" />
            <rect x="6" y="1" width="2" height="8" fill="currentColor" />
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
            <polygon points="2,1 9,5 2,9" fill="currentColor" />
          </svg>
        )}
      </button>
    </div>
  );
}
