import { patterns, type PatternKind } from '@carpool/design-tokens';

type Props = {
  kind?: PatternKind;
  color?: string;
  height?: number;
  className?: string;
};

export function PatternBar({
  kind = 'chevron',
  color = 'currentColor',
  height = 16,
  className = '',
}: Props) {
  const p = patterns[kind];
  return (
    <div
      className={className}
      style={{
        height: `${height}px`,
        color,
        backgroundImage: p.backgroundImage,
        backgroundSize: p.backgroundSize,
        backgroundPosition: 'backgroundPosition' in p ? p.backgroundPosition : '0 0',
      }}
      aria-hidden="true"
    />
  );
}
