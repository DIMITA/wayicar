import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { LoginForm } from './login-form';
import type { Route } from 'next';

export default async function LoginPage() {
  const session = await auth();
  if (session) redirect('/kyc' as Route);

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold text-cp-cocoa mb-1">carPool admin</h1>
        <p className="text-sm text-cp-cocoa-3 mb-6">Connexion agent</p>
        <LoginForm />
      </div>
    </main>
  );
}
