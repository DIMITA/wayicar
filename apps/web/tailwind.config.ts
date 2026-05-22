import type { Config } from 'tailwindcss';
import { colors } from '@carpool/design-tokens';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        cp: {
          cocoa:      colors.cocoa,
          'cocoa-2':  colors.cocoa2,
          'cocoa-3':  colors.cocoa3,
          cream:      colors.cream,
          'cream-2':  colors.cream2,
          'cream-3':  colors.cream3,
          paper:      colors.paper,
          terra:      colors.terra,
          'terra-d':  colors.terraDeep,
          ochre:      colors.ochre,
          mustard:    colors.mustard,
          sage:       colors.sage,
          'sage-2':   colors.sage2,
          ink:        colors.ink,
          ok:         colors.ok,
          warn:       colors.warn,
          bad:        colors.bad,
        },
      },
      fontFamily: {
        display: ['var(--font-display)'],
        sans:    ['var(--font-sans)'],
        mono:    ['var(--font-mono)'],
      },
      borderRadius: {
        'cp':    '14px',
        'cp-lg': '20px',
        'cp-xl': '28px',
      },
    },
  },
  plugins: [],
};

export default config;
