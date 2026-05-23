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

export default async function GuestPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'en') notFound();
  setRequestLocale(locale);
  const path = personaPath('en', 'guest');
  const initialCount = await getInitialCount();

  return (
    <>
      <Navbar locale="en" />
      <main>
        <Hero persona="guest" locale="en" />
        <ValueProps persona="guest" />
        <TrustBand />
        <section className="py-16 px-6">
          <WaitlistForm locale="en" initialRole="guest" />
        </section>
      </main>
      <Footer locale="en" pathname={path} />
      <StickyCTA initialCount={initialCount} />
    </>
  );
}
