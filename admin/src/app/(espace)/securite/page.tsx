import type { Metadata } from 'next';
import { Security } from '@/components/security';

export const metadata: Metadata = { title: 'Sécurité du compte' };

export default function Page() {
  return <Security />;
}
