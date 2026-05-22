import { colors } from '@carpool/design-tokens';

type MarkProps = { size?: number; dark?: boolean };

export function CarPoolMark({ size = 40, dark = false }: MarkProps) {
  const fg = dark ? colors.cream : colors.cocoa;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <path d="M20 2 L38 20 L20 38 L2 20 Z" fill={fg} />
      <path d="M20 9 L31 20 L20 31 L9 20 Z" fill={colors.terra} />
      <circle cx="20" cy="20" r="3" fill={fg} />
    </svg>
  );
}

type WordmarkProps = { size?: number; dark?: boolean };

export function CarPoolWordmark({ size = 28, dark = false }: WordmarkProps) {
  const fg = dark ? colors.cream : colors.cocoa;
  return (
    <span className="inline-flex items-center gap-2">
      <CarPoolMark size={size} dark={dark} />
      <span
        className="font-display font-bold tracking-tight"
        style={{ fontSize: size * 0.85, color: fg, letterSpacing: '-0.04em' }}
      >
        car
        <span style={{ color: colors.terra }}>Pool</span>
      </span>
    </span>
  );
}
