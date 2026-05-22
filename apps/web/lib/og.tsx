import { ImageResponse } from 'next/og';
import { colors } from '@carpool/design-tokens';

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = 'image/png';

export function renderOG({ title, accent }: { title: string; accent: string }) {
  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          background: colors.paper,
          padding: 80,
          justifyContent: 'space-between',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 48,
              height: 48,
              background: colors.cocoa,
              transform: 'rotate(45deg)',
              borderRadius: 4,
            }}
          />
          <div style={{ fontSize: 48, fontWeight: 800, color: colors.cocoa, letterSpacing: -2, display: 'flex' }}>
            car<span style={{ color: colors.terra, display: 'flex' }}>Pool</span>
          </div>
        </div>
        <div style={{ fontSize: 88, fontWeight: 700, color: colors.cocoa, letterSpacing: -3, lineHeight: 1.05, maxWidth: 1000, display: 'flex' }}>
          {title}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 200, height: 12, background: accent, borderRadius: 6 }} />
          <div style={{ fontSize: 22, color: colors.cocoa3, display: 'flex' }}>Dakar · Abidjan · 2026</div>
        </div>
      </div>
    ),
    ogSize,
  );
}
