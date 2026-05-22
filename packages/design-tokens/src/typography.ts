export const typography = {
  fontFamily: {
    display: "'Bricolage Grotesque', 'Georgia', serif",
    sans:    "'Geist', system-ui, -apple-system, sans-serif",
    mono:    "'JetBrains Mono', ui-monospace, monospace",
  },
  fontSize: {
    hero: '56px',
    h1: '40px',
    h2: '32px',
    h3: '24px',
    body: '15px',
    small: '13px',
    micro: '11px',
  },
  fontWeight: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  letterSpacing: {
    display: '-0.02em',
    body: '-0.01em',
    mono: '0.04em',
  },
} as const;
