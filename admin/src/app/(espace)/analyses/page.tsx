import type { Metadata } from 'next';
import { Analytics } from '@/components/analytics';

export const metadata: Metadata = { title: 'Analyses' };

export default function Page() {
  return <Analytics />;
}
