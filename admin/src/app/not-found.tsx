import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="loading">
      <h1>Page introuvable</h1>
      <p><Link href="/">Revenir au tableau de bord</Link></p>
    </main>
  );
}
