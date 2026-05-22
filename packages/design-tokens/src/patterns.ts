export const patterns = {
  chevron: {
    backgroundImage: `linear-gradient(135deg, currentColor 25%, transparent 25%), linear-gradient(225deg, currentColor 25%, transparent 25%)`,
    backgroundSize: '14px 14px',
    backgroundPosition: '0 0, 7px 7px',
  },
  dots: {
    backgroundImage: `radial-gradient(currentColor 1.5px, transparent 1.6px)`,
    backgroundSize: '10px 10px',
  },
  tri: {
    backgroundImage: `linear-gradient(60deg, currentColor 25%, transparent 25.5%, transparent 75%, currentColor 75.5%), linear-gradient(120deg, currentColor 25%, transparent 25.5%, transparent 75%, currentColor 75.5%)`,
    backgroundSize: '16px 28px',
  },
} as const;

export type PatternKind = keyof typeof patterns;
