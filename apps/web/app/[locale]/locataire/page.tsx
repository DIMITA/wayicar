import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { ValueProps } from '@/components/ValueProps';
import { TrustBand } from '@/components/TrustBand';
import { Footer } from '@/components/Footer';
import { personaPath } from '@/lib/routes';
import type { Locale } from '@/i18n';

export default async function LocatairePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'fr') notFound();
  setRequestLocale(locale);
  const path = personaPath('fr', 'guest');

  return (
    <>
      <Navbar locale="fr" />
      <main>
        <Hero persona="guest" />
        <ValueProps persona="guest" />
        <TrustBand />
      </main>
      <Footer locale="fr" pathname={path} />
    </>
  );
}
