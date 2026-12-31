'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { labelOf } from '@/config/labels';
import { menuFor } from '@/config/sections';
import { type Me, SessionProvider } from './session';
import { useApi } from './use-api';

export async function signOut(): Promise<void> {
  await fetch('/api/session', { method: 'DELETE' });
  location.assign('/connexion');
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { data: me, error, reload } = useApi<Me>('/me');
  if (error) {
    return (
      <main className="loading">
        <p role="alert">{error}</p>
        <button type="button" className="button" onClick={reload}>Réessayer</button>
      </main>
    );
  }
  if (!me) return <main className="loading">Chargement…</main>;
  return (
    <SessionProvider me={me}>
      <Frame me={me}>{children}</Frame>
    </SessionProvider>
  );
}

function Frame({ me, children }: { me: Me; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const isAdmin = me.roles.includes('ADMIN');
  const isCurrent = (href: string) => (href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <div className="shell">
      <a className="skip" href="#contenu">Aller au contenu</a>
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-head">
          <Link className="brand" href="/">
            <Image src="/wayicar_symbol.svg" alt="" width={32} height={28} unoptimized />
            <span>Wayicar<small>Administration</small></span>
          </Link>
          <button type="button" className="button menu-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
        </div>
        <nav aria-label="Menu principal" onClick={() => setOpen(false)}>
          {menuFor(isAdmin).map(({ group, entries }) => (
            <div key={group}>
              <p className="menu-group">{group}</p>
              <ul className="menu">
                {entries.map(({ href, title }) => (
                  <li key={href}>
                    <Link href={href} prefetch={false} aria-current={isCurrent(href) ? 'page' : undefined}>{title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </aside>
      <div>
        <header className="topbar">
          <form
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              const term = String(new FormData(event.currentTarget).get('q') ?? '').trim();
              if (term.length > 1) router.push(`/recherche?q=${encodeURIComponent(term)}`);
            }}
          >
            <input name="q" type="search" aria-label="Rechercher partout" placeholder="Nom, téléphone, plaque, référence…" />
          </form>
          <div className="account">
            <Link href="/securite">{me.firstName} · {labelOf(isAdmin ? 'ADMIN' : 'SUPPORT')}</Link>
            <button type="button" className="button small" onClick={signOut}>Se déconnecter</button>
          </div>
        </header>
        <main id="contenu" className="page" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
