'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { submitWaitlist } from '@/app/actions/waitlist';
import type { Locale } from '@/i18n';
import type { Persona } from '@/lib/routes';
import { trackEvent } from '@/lib/analytics';

type Role = 'host' | 'guest' | 'both';

const Schema = z.object({
  phone: z.string().min(5),
  role: z.enum(['host', 'guest', 'both']),
  city: z.enum(['cotonou', 'dakar', 'abidjan', 'other']),
  honeypot: z.string().optional(),
});
type FormValues = z.infer<typeof Schema>;

const personaToRole: Record<Persona, Role> = { host: 'host', guest: 'guest' };

export function WaitlistForm({ locale, initialRole }: { locale: Locale; initialRole: Persona }) {
  const t = useTranslations();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<
    | null
    | { ok: true; alreadyRegistered: boolean }
    | { ok: false; message: string }
  >(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(Schema),
    defaultValues: { role: personaToRole[initialRole], city: 'cotonou', honeypot: '' },
  });

  const onSubmit = (values: FormValues) => {
    startTransition(async () => {
      const res = await submitWaitlist({ ...values, locale });
      if (res.ok) {
        trackEvent('waitlist_submit', {
          role: values.role,
          city: values.city,
          locale,
          duplicate: res.alreadyRegistered,
        });
        setResult({ ok: true, alreadyRegistered: res.alreadyRegistered });
      }
      else if (res.error === 'invalid_phone') setResult({ ok: false, message: t('form.errorInvalidPhone') });
      else setResult({ ok: false, message: t('form.errorNetwork') });
    });
  };

  if (result?.ok) {
    return (
      <div className="rounded-cp-lg bg-cp-cream-2 p-6 text-cp-cocoa">
        <p className="font-display text-xl">
          {result.alreadyRegistered ? t('form.successExisting') : t('form.successNew')}
        </p>
      </div>
    );
  }

  return (
    <form id="waitlist" onSubmit={handleSubmit(onSubmit)} className="bg-cp-cream rounded-cp-xl p-6 md:p-8 border border-[var(--cp-line)] space-y-4 max-w-xl mx-auto">
      <h2 className="font-display text-3xl text-cp-cocoa">{t('form.title')}</h2>
      <p className="text-sm text-cp-cocoa-3">{t('form.subtitle')}</p>

      <label className="hidden">
        <input type="text" tabIndex={-1} autoComplete="off" {...register('honeypot')} />
      </label>

      <div>
        <label htmlFor="phone" className="block text-sm font-medium text-cp-cocoa">{t('form.phoneLabel')}</label>
        <input
          id="phone"
          type="tel"
          placeholder={t('form.phonePlaceholder')}
          autoComplete="tel"
          {...register('phone')}
          className="mt-1 w-full rounded-cp bg-white border border-[var(--cp-line-2)] px-4 py-3 text-base focus:border-cp-cocoa outline-none"
        />
        {errors.phone && <p className="mt-1 text-sm text-cp-bad">{t('form.errorRequired')}</p>}
      </div>

      <fieldset>
        <legend className="block text-sm font-medium text-cp-cocoa">{t('form.roleLabel')}</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {(['host', 'guest', 'both'] as Role[]).map((r) => (
            <label key={r} className="rounded-cp bg-white border border-[var(--cp-line-2)] px-3 py-2 text-sm cursor-pointer hover:border-cp-cocoa-3 has-[:checked]:bg-cp-cocoa has-[:checked]:text-cp-cream">
              <input type="radio" value={r} {...register('role')} className="sr-only" />
              {t(`form.role${r === 'host' ? 'Host' : r === 'guest' ? 'Guest' : 'Both'}`)}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="city" className="block text-sm font-medium text-cp-cocoa">{t('form.cityLabel')}</label>
        <select
          id="city"
          {...register('city')}
          className="mt-1 w-full rounded-cp bg-white border border-[var(--cp-line-2)] px-4 py-3 text-base focus:border-cp-cocoa outline-none"
        >
          <option value="cotonou">{t('form.cityCotonou')}</option>
          <option value="dakar">{t('form.cityDakar')}</option>
          <option value="abidjan">{t('form.cityAbidjan')}</option>
          <option value="other">{t('form.cityOther')}</option>
        </select>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-cp-terra hover:bg-cp-terra-d disabled:opacity-50 text-white font-semibold py-3 text-base"
      >
        {pending ? t('form.submitting') : t('form.submit')}
      </button>

      {result && !result.ok && (
        <p className="text-sm text-cp-bad">{result.message}</p>
      )}
    </form>
  );
}
