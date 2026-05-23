import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { ValueProps } from '@/components/ValueProps';
import { TrustBand } from '@/components/TrustBand';
import { WaitlistForm } from '@/components/WaitlistForm';
import { Footer } from '@/components/Footer';
import { StickyCTA } from '@/components/StickyCTA';
import { personaPath } from '@/lib/routes';
import { getInitialCount } from '@/lib/db';
import type { Locale } from '@/i18n';

export default async function LocatairePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'fr') notFound();
  setRequestLocale(locale);
  const path = personaPath('fr', 'guest');
  const initialCount = await getInitialCount();

  return (
    <>
      <Navbar locale="fr" />
      <main>
        <Hero persona="guest" locale="fr" />
        <ValueProps persona="guest" />
        <TrustBand />
        <section className="py-16 px-6">
          <WaitlistForm locale="fr" initialRole="guest" />
        </section>
      </main>
      <Footer locale="fr" pathname={path} />
      <StickyCTA initialCount={initialCount} />
    </>
  );
}
