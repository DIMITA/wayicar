import { colors } from '@carpool/design-tokens';

type Variant = 'sedan' | 'suv' | 'hatch' | 'mini' | 'mini_bus';
type Props = { variant: Variant; color?: string; className?: string };

const profiles: Record<Variant, string> = {
  sedan:    'M5 28 L10 14 Q14 10 22 10 L42 10 Q50 10 53 14 L60 28 Z',
  suv:      'M4 28 L8 12 Q12 8 20 8 L46 8 Q54 8 58 14 L62 28 Z',
  hatch:    'M6 28 L10 16 Q12 12 18 12 L44 12 Q50 12 54 16 L58 28 Z',
  mini:     'M8 26 L12 16 Q14 13 19 13 L41 13 Q46 13 48 16 L52 26 Z',
  mini_bus: 'M4 28 L6 10 Q8 6 14 6 L52 6 Q58 6 60 10 L62 28 Z',
};

export function CarIllustration({ variant, color = colors.terra, className = '' }: Props) {
  return (
    <svg
      viewBox="0 0 66 36"
      width="100%"
      height="auto"
      data-variant={variant}
      className={className}
      aria-hidden="true"
    >
      <path d={profiles[variant]} fill={color} data-role="body" />
      <circle cx="18" cy="28" r="5" fill={colors.cocoa} />
      <circle cx="48" cy="28" r="5" fill={colors.cocoa} />
      <circle cx="18" cy="28" r="2" fill={colors.cream} />
      <circle cx="48" cy="28" r="2" fill={colors.cream} />
    </svg>
  );
}
