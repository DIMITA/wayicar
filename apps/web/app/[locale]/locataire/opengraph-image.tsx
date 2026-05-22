import { renderOG, ogSize, ogContentType } from '@/lib/og';
import { colors } from '@carpool/design-tokens';

export const size = ogSize;
export const contentType = ogContentType;
export const runtime = 'nodejs';

export default async function og() {
  return renderOG({ title: 'Louez sans galère.', accent: colors.sage });
}
