import { setRequestLocale } from 'next-intl/server';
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

export default async function HostPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const path = personaPath(locale as Locale, 'host');
  const initialCount = await getInitialCount();

  return (
    <>
      <Navbar locale={locale as Locale} />
      <main>
        <Hero persona="host" locale={locale as Locale} />
        <ValueProps persona="host" />
        <TrustBand />
        <section className="py-16 px-6">
          <WaitlistForm locale={locale as Locale} initialRole="host" />
        </section>
      </main>
      <Footer locale={locale as Locale} pathname={path} />
      <StickyCTA initialCount={initialCount} />
    </>
  );
}
