import { renderOG, ogSize, ogContentType } from '@/lib/og';
import { colors } from '@carpool/design-tokens';

export const size = ogSize;
export const contentType = ogContentType;
export const runtime = 'nodejs';

export default async function og({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const title =
    locale === 'en'
      ? 'Your car is sleeping. It can earn.'
      : 'Votre voiture dort. Elle peut rapporter.';
  return renderOG({ title, accent: colors.terra });
}
