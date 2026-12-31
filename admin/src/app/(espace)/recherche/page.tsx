import type { Metadata } from 'next';
import { GlobalSearch } from '@/components/global-search';

export const metadata: Metadata = { title: 'Recherche' };

export default function Page() {
  return <GlobalSearch />;
}
