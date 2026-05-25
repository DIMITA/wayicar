type Locale = 'fr' | 'en';

export const templates = {
  otp: (locale: Locale, code: string): string =>
    locale === 'fr' ? `Votre code carPool : ${code}` : `Your carPool code: ${code}`,

  kycSubmittedToAgent: (userPhone: string, city: string | null, kycId: string): string =>
    `[carPool] Nouvelle soumission KYC #${kycId.slice(0,8)} — utilisateur ${userPhone}${city ? ` (${city})` : ''}. Validez sur admin.carpool.app`,

  kycApproved: (locale: Locale): { title: string; body: string } =>
    locale === 'fr'
      ? { title: 'KYC validé ✅', body: 'Votre identité est vérifiée. Vous pouvez maintenant utiliser carPool.' }
      : { title: 'KYC approved ✅', body: 'Your identity is verified. You can now use carPool.' },

  kycRejected: (locale: Locale, reason: string): { title: string; body: string } =>
    locale === 'fr'
      ? { title: 'KYC refusé', body: `Raison : ${reason}. Soumettez à nouveau depuis l'app.` }
      : { title: 'KYC rejected', body: `Reason: ${reason}. Resubmit from the app.` },

  welcome: (locale: Locale, firstName: string | null): string =>
    locale === 'fr'
      ? `Bienvenue${firstName ? ' ' + firstName : ''} sur carPool ! Première réservation à Cotonou très bientôt.`
      : `Welcome${firstName ? ' ' + firstName : ''} to carPool! First booking in Cotonou coming very soon.`,

  vehicleSubmittedToAgent: (vehicleSummary: string, hostName: string, vehicleId: string): string =>
    `[carPool] Nouvelle annonce véhicule à valider — ${vehicleSummary} par ${hostName}. admin.carpool.app/vehicles/${vehicleId}`,

  vehicleApproved: (locale: Locale, vehicleSummary: string): { title: string; body: string } =>
    locale === 'fr'
      ? { title: 'Annonce publiée ✅', body: `Votre annonce ${vehicleSummary} est en ligne.` }
      : { title: 'Listing live ✅', body: `Your listing ${vehicleSummary} is now live.` },

  vehicleRejected: (locale: Locale, vehicleSummary: string, reason: string): { title: string; body: string } =>
    locale === 'fr'
      ? { title: 'Annonce refusée', body: `${vehicleSummary} — Raison : ${reason}. Modifie et resoumets.` }
      : { title: 'Listing rejected', body: `${vehicleSummary} — Reason: ${reason}. Edit and resubmit.` },
};
