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
import { getInitialCount } from '@carpool/db';
import { CounterBanner } from '@/components/sections/CounterBanner';
import { HowItWorks } from '@/components/sections/HowItWorks';
import { Features } from '@/components/sections/Features';
import { ForWhom } from '@/components/sections/ForWhom';
import { Manifesto } from '@/components/sections/Manifesto';
import { Pricing } from '@/components/sections/Pricing';
import { FAQ } from '@/components/sections/FAQ';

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
        <CounterBanner initialCount={initialCount} />
        <TrustBand />
        <HowItWorks persona="guest" />
        <Features />
        <ForWhom />
        <Manifesto />
        <Pricing />
        <FAQ />
        <section className="py-16 px-6">
          <WaitlistForm locale="en" initialRole="guest" />
        </section>
      </main>
      <Footer locale="en" pathname={path} />
      <StickyCTA initialCount={initialCount} />
    </>
  );
}
