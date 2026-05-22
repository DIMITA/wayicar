import { getTranslations, setRequestLocale } from 'next-intl/server';

export default async function HostPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations();
  return (
    <main className="min-h-screen flex items-center justify-center p-10">
      <div>
        <h1 className="font-display text-6xl text-cp-cocoa">{t('hero.host.title')}</h1>
        <p className="mt-4 text-cp-cocoa-3">{t('hero.host.subtitle')}</p>
      </div>
    </main>
  );
}
