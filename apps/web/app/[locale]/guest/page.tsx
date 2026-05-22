import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { Hero } from '@/components/Hero';
import { ValueProps } from '@/components/ValueProps';
import { TrustBand } from '@/components/TrustBand';
import { Footer } from '@/components/Footer';
import { personaPath } from '@/lib/routes';

export default async function GuestPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'en') notFound();
  setRequestLocale(locale);
  const path = personaPath('en', 'guest');

  return (
    <>
      <Navbar locale="en" />
      <main>
        <Hero persona="guest" />
        <ValueProps persona="guest" />
        <TrustBand />
      </main>
      <Footer locale="en" pathname={path} />
    </>
  );
}
