import type { Metadata } from 'next';
import { SettingsBoard } from '@/components/settings-board';

export const metadata: Metadata = { title: 'Réglages' };

export default function Page() {
  return <SettingsBoard />;
}
