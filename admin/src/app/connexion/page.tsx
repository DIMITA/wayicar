import type { Metadata } from 'next';
import { LoginForm } from '@/components/login-form';

export const metadata: Metadata = { title: 'Connexion' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ retour?: string | string[] }> }) {
  const { retour } = await searchParams;
  // Seulement un chemin de ce site : `//autre.site` et les adresses complètes sont écartés.
  const target = typeof retour === 'string' && /^\/(?![/\\])/.test(retour) ? retour : '/';
  return (
    <main className="login">
      <LoginForm target={target} />
    </main>
  );
}
