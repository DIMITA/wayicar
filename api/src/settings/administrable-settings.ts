import { DEFAULT_SETTINGS, Settings } from './settings.service';

interface Common {
  label: string;
  /** Sa modification demande l'accord d'un second administrateur (MFC-16 §5). */
  critical?: true;
}
export type SettingRule =
  | (Common & { kind?: 'integer'; unit: string; min: number; max: number })
  | (Common & { kind: 'boolean' })
  /** `closed` : seules les valeurs livrées avec le code sont possibles. `code` : majuscules. */
  | (Common & { kind: 'list'; closed?: true; code?: true })
  | (Common & { kind: 'catalog'; code?: true })
  | (Common & { kind: 'refundTiers' })
  /** « AAAA-MM-JJ », ou vide. */
  | (Common & { kind: 'date' })
  /** Montant propre à un pays ; un pays absent suit la valeur générale. */
  | (Common & { kind: 'countryAmounts'; unit: string; min: number; max: number });

const integer = (label: string, unit: string, min: number, max: number) => ({
  label,
  unit,
  min,
  max,
});
const feature = (label: string) => ({ kind: 'boolean' as const, label: `Fonction : ${label}` });

/** Réglages modifiables par l'administration (MFC-16). */
export const ADMINISTRABLE_SETTINGS = {
  'features.walletTopUps': feature('rechargement du wallet'),
  'features.referrals': feature('parrainage et coupons'),
  'features.messaging': feature('messagerie'),
  'features.promoCodes': feature('codes promo des propriétaires'),
  'features.fleet': feature('gestionnaires de flotte'),
  'features.companies': feature('comptes entreprise'),
  'features.trackers': feature('traceurs GPS'),
  'features.recommendations': feature('recommandations'),
  'features.assistant': feature('assistant, résumés et traductions'),
  'features.aiReviewCheck': feature('contrôle automatique des avis'),
  'features.cardPayments': feature('paiement par carte bancaire'),
  'features.bankPayouts': feature('versement par virement bancaire'),
  'features.englishContracts': feature('contrats en anglais'),
  'catalog.cities': { kind: 'list', label: 'Villes proposées' },
  'catalog.models': { kind: 'catalog', label: 'Marques et modèles proposés' },
  'vehicles.categories': { kind: 'list', code: true, label: 'Catégories de véhicules' },
  'vehicles.equipmentCatalog': { kind: 'catalog', code: true, label: 'Équipements' },
  'vehicles.optionCatalog': { kind: 'catalog', code: true, label: 'Options de location' },
  'vehicles.allowedCountries': {
    kind: 'list',
    closed: true,
    label: 'Pays où un véhicule peut être loué',
  },
  'auth.allowedPhoneCountries': {
    kind: 'list',
    closed: true,
    label: 'Pays des numéros de téléphone acceptés',
  },
  'payments.mobileMoneyOperators': {
    kind: 'list',
    closed: true,
    critical: true,
    label: 'Opérateurs Mobile Money',
  },
  'bookings.cancellationPolicies': {
    kind: 'refundTiers',
    critical: true,
    label: 'Paliers de remboursement par politique d’annulation',
  },
  'bookings.ownerCancellationPenaltyPercent': integer(
    'Pénalité du propriétaire qui annule',
    '%',
    0,
    100,
  ),
  'bookings.ownerResponseHours': integer('Délai de réponse du propriétaire', 'h', 1, 72),
  'bookings.minLeadMinutes': integer('Délai minimum entre la demande et le départ', 'min', 0, 1440),
  'bookings.disputeWindowHours': integer('Délai de contestation après le retour', 'h', 1, 336),
  'bookings.lateReturnGraceMinutes': integer('Tolérance de retard au retour', 'min', 0, 240),
  'contracts.shareLinkHours': integer('Durée d’un lien de partage de contrat', 'h', 1, 720),
  'inspections.fuelFeePerQuarter': integer(
    'Carburant manquant, par quart de réservoir',
    'FCFA',
    0,
    100_000,
  ),
  'inspections.lateReturnHourlyPercent': integer(
    'Retard, par heure, en part du prix du jour',
    '%',
    0,
    100,
  ),
  'vehicles.minDailyPrice': integer('Prix par jour minimum', 'FCFA', 1, 1_000_000),
  'vehicles.maxDailyPrice': integer('Prix par jour maximum', 'FCFA', 1, 5_000_000),
  'vehicles.maxDepositAmount': integer('Caution maximum', 'FCFA', 1, 10_000_000),
  'vehicles.minPhotos': integer('Photos exigées pour publier', '', 1, 20),
  'auth.passwordMinLength': integer('Longueur minimale du mot de passe', 'caractères', 8, 64),
  'auth.maxLoginFailures': integer('Échecs de connexion avant verrouillage', '', 3, 20),
  'auth.lockMinutes': integer('Durée du verrouillage', 'min', 1, 1440),
  'auth.accessTokenMinutes': integer('Durée du jeton d’accès', 'min', 5, 60),
  'auth.refreshTokenDays': integer('Durée d’une session sans activité', 'jours', 1, 90),
  'kyc.reviewSlaHours': integer('Délai d’examen d’un dossier KYC', 'h', 1, 240),
  'kyc.maxRejectionsBeforeFinal': integer('Refus KYC avant refus définitif', '', 1, 10),
  'kyc.expiryReminderDays': integer('Rappel avant l’expiration d’une pièce', 'jours', 1, 90),
  'reviews.windowDays': integer('Délai pour laisser un avis', 'jours', 1, 90),
  'notifications.campaignApprovalThreshold': integer(
    'Campagne : destinataires au-delà desquels un second membre valide',
    '',
    0,
    100_000,
  ),
  'recommendations.count': integer('Véhicules recommandés affichés', '', 1, 30),
  'payments.commissionPercent': {
    critical: true,
    label: 'Commission prélevée sur la part du propriétaire',
    unit: '%',
    min: 0,
    max: 100,
  },
  'payments.payoutDelayHours': {
    label: 'Délai de versement au propriétaire après le retour du véhicule',
    unit: 'h',
    min: 0,
    max: 720,
  },
  'payments.minPayoutAmount': {
    label: 'Montant minimum d’un versement au propriétaire',
    unit: 'FCFA',
    min: 1,
    max: 1_000_000,
  },
  'payments.payoutIntervalHours': {
    label: 'Délai minimum entre deux versements au même propriétaire (0 : dès que possible)',
    unit: 'h',
    min: 0,
    max: 720,
  },
  'payments.refundApprovalThreshold': {
    critical: true,
    label: 'Remboursement exceptionnel : montant au-delà duquel une seconde personne valide',
    unit: 'FCFA',
    min: 0,
    max: 1_000_000,
  },
  'payments.autoSendReceipts': {
    label: 'Envoyer les reçus et factures par e-mail dès leur émission (1 : oui, 0 : non)',
    unit: '',
    min: 0,
    max: 1,
  },
  'wallet.minTopUpAmount': {
    label: 'Wallet : rechargement minimum',
    unit: 'FCFA',
    min: 1,
    max: 1_000_000,
  },
  'wallet.maxTopUpAmount': {
    label: 'Wallet : rechargement maximum',
    unit: 'FCFA',
    min: 1,
    max: 2_000_000,
  },
  'wallet.maxBalance': {
    critical: true,
    label: 'Wallet : solde maximum autorisé par un rechargement',
    unit: 'FCFA',
    min: 1,
    max: 10_000_000,
  },
  'wallet.minWithdrawalAmount': {
    label: 'Wallet : retrait minimum',
    unit: 'FCFA',
    min: 1,
    max: 1_000_000,
  },
  'wallet.maxWithdrawalPerDay': {
    label: 'Wallet : total des retraits sur 24 heures (0 : retraits bloqués)',
    unit: 'FCFA',
    min: 0,
    max: 10_000_000,
  },
  'wallet.creditValidityDays': {
    label: 'Avoirs : durée de validité par défaut',
    unit: 'jours',
    min: 1,
    max: 1825,
  },
  'companies.creditLimit': {
    label: 'Entreprises : montant dû au plus, par défaut (0 : pas de facture à échéance)',
    unit: 'FCFA',
    min: 0,
    max: 100_000_000,
    critical: true,
  },
  'companies.paymentTermDays': {
    label: 'Entreprises : délai de paiement d’une facture, par défaut',
    unit: 'j',
    min: 1,
    max: 120,
  },
  'retention.messageYears': {
    ...integer('Messages : conservation après la fin de la location', 'ans', 1, 30),
    critical: true,
  },
  'retention.reviewYears': {
    ...integer('Avis : conservation du texte (la note reste)', 'ans', 1, 30),
    critical: true,
  },
  'retention.kycYears': {
    ...integer('Pièces d’identité : conservation après suppression du compte', 'ans', 1, 30),
    critical: true,
  },
  'inspections.retentionYears': {
    ...integer('États des lieux : conservation des photos', 'ans', 1, 30),
    critical: true,
  },
  'disputes.retentionYears': {
    ...integer('Litiges : conservation du dossier', 'ans', 1, 30),
    critical: true,
  },
  'notifications.historyRetentionDays': {
    ...integer('Notifications : conservation de l’historique', 'j', 30, 3650),
    critical: true,
  },
  'messaging.voiceMaxSeconds': integer('Messagerie : durée d’un message vocal', 's', 10, 600),
  'assistant.maxPerHour': integer(
    'Assistant : demandes par personne et par heure',
    'demandes',
    1,
    500,
  ),
  'messaging.openDaysAfterEnd': {
    label: 'Messagerie : jours pour encore écrire après la fin d’une location',
    unit: 'j',
    min: 0,
    max: 365,
  },
  'referrals.referrerReward': {
    label: 'Parrainage : avoir du parrain',
    unit: 'FCFA',
    min: 0,
    max: 100_000,
  },
  'referrals.refereeReward': {
    label: 'Parrainage : avoir du filleul',
    unit: 'FCFA',
    min: 0,
    max: 100_000,
  },
  'referrals.rewardValidityDays': {
    label: 'Parrainage : durée de validité des avoirs',
    unit: 'jours',
    min: 1,
    max: 1825,
  },
  'referrals.claimDays': {
    label: 'Parrainage : délai pour saisir un code après l’inscription',
    unit: 'jours',
    min: 1,
    max: 365,
  },
  'referrals.expiryDays': {
    label: 'Parrainage : délai pour terminer une première location',
    unit: 'jours',
    min: 1,
    max: 730,
  },
  'referrals.maxRewardsPerYear': {
    label: 'Parrainage : récompenses par parrain et par an',
    unit: '',
    min: 0,
    max: 1000,
  },
  'risk.unusualAmount': {
    label: 'Risque : montant inhabituel pour une seule opération',
    unit: 'FCFA',
    min: 1,
    max: 10_000_000,
  },
  'risk.dailyAmount': {
    label: 'Risque : total inhabituel sur 24 heures',
    unit: 'FCFA',
    min: 1,
    max: 50_000_000,
  },
  'risk.unusualAmountByCountry': {
    kind: 'countryAmounts',
    label: 'Risque : montant inhabituel, par pays',
    unit: 'FCFA',
    min: 1,
    max: 10_000_000,
  },
  'risk.dailyAmountByCountry': {
    kind: 'countryAmounts',
    label: 'Risque : total inhabituel sur 24 heures, par pays',
    unit: 'FCFA',
    min: 1,
    max: 50_000_000,
  },
  'reviews.founderLaunchDate': {
    kind: 'date',
    label: 'Badge « Hôte fondateur » : date de lancement (vide : aucun badge)',
  },
  'reviews.founderWindowDays': integer(
    'Badge « Hôte fondateur » : délai après le lancement pour terminer une première location',
    'jours',
    0,
    730,
  ),
  'risk.failedPaymentsPerDay': {
    label: 'Risque : paiements refusés sur 24 heures',
    unit: '',
    min: 1,
    max: 100,
  },
  'risk.newAccountDays': {
    label: 'Risque : compte considéré comme neuf',
    unit: 'jours',
    min: 0,
    max: 365,
  },
  'risk.sharedIpAccounts': {
    label: 'Risque : comptes connectés depuis la même adresse',
    unit: '',
    min: 2,
    max: 1000,
  },
  'risk.sharedDeviceAccounts': {
    label: 'Risque : comptes connectés depuis le même appareil et la même adresse',
    unit: '',
    min: 2,
    max: 1000,
  },
  'risk.fastWithdrawalHours': {
    label: 'Risque : retrait trop proche d’un rechargement',
    unit: 'h',
    min: 0,
    max: 720,
  },
  'risk.alertScore': {
    label: 'Risque : score qui ouvre une alerte',
    unit: '/100',
    min: 1,
    max: 100,
  },
  'risk.blockScore': {
    critical: true,
    label: 'Risque : score qui bloque l’opération',
    unit: '/100',
    min: 1,
    max: 100,
  },
  'risk.clearanceHours': {
    label: 'Risque : durée sans blocage après un faux positif',
    unit: 'h',
    min: 1,
    max: 720,
  },
  'vehicles.halfDayMaxHours': {
    label: 'Durée maximale d’une demi-journée',
    unit: 'h',
    min: 1,
    max: 12,
  },
  'vehicles.maxDeliveryRadiusKm': {
    label: 'Rayon maximal de livraison',
    unit: 'km',
    min: 1,
    max: 500,
  },
  'vehicles.maxDeliveryFee': {
    label: 'Frais maximaux de livraison',
    unit: 'FCFA',
    min: 0,
    max: 1_000_000,
  },
  'staff.inactiveDays': {
    label: 'Équipe : jours sans activité avant de perdre ses droits (0 : jamais)',
    unit: 'jours',
    min: 0,
    max: 730,
  },
  'bookings.paymentDeadlineMinutes': {
    label: 'Délai laissé au locataire pour payer après l’accord du propriétaire',
    unit: 'min',
    min: 5,
    max: 1440,
  },
  'vehicles.minDepositAmount': {
    label: 'Caution minimum demandée pour publier un véhicule',
    unit: 'FCFA',
    min: 1,
    max: 1_000_000,
  },
} as const satisfies Partial<Record<keyof Settings, SettingRule>>;

export type AdministrableKey = keyof typeof ADMINISTRABLE_SETTINGS;
export type SettingValue = Settings[AdministrableKey];

export const ADMINISTRABLE_KEYS = Object.keys(ADMINISTRABLE_SETTINGS) as AdministrableKey[];

export const settingRule = (key: AdministrableKey): SettingRule => ADMINISTRABLE_SETTINGS[key];

export const isAdministrable = (key: string): key is AdministrableKey =>
  Object.hasOwn(ADMINISTRABLE_SETTINGS, key);

const MAX_ITEMS = 200;
const CODE = /^[A-Z][A-Z0-9_]{1,39}$/;

/** null si la valeur est acceptable, sinon la règle à afficher. */
export function settingValueError(key: AdministrableKey, value: unknown): string | null {
  const rule = settingRule(key);
  switch (rule.kind) {
    case 'boolean':
      return typeof value === 'boolean' ? null : 'Choisissez oui ou non.';
    case 'list':
      return listError(value, rule.code, rule.closed && (DEFAULT_SETTINGS[key] as string[]));
    case 'catalog':
      return catalogError(value, rule.code);
    case 'refundTiers':
      return tiersError(value);
    case 'date':
      return value === '' || isDay(value) ? null : 'Saisissez une date valide, ou laissez vide.';
    case 'countryAmounts':
      return countryAmountsError(value, rule);
    default: {
      const { min, max } = rule;
      const valid = Number.isInteger(value) && Number(value) >= min && Number(value) <= max;
      return valid ? null : `Saisissez un nombre entier entre ${min} et ${max}.`;
    }
  }
}

const isDay = (value: unknown) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

function countryAmountsError(value: unknown, { min, max }: { min: number; max: number }) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return 'Saisissez un montant par pays.';
  }
  const countries = DEFAULT_SETTINGS['auth.allowedPhoneCountries'];
  if (!Object.keys(value).every((country) => countries.includes(country))) {
    return `Pays possibles : ${countries.join(', ')}.`;
  }
  const amounts = Object.values(value as Record<string, unknown>);
  const valid = amounts.every(
    (amount) => Number.isInteger(amount) && Number(amount) >= min && Number(amount) <= max,
  );
  return valid ? null : `Chaque montant est un nombre entier entre ${min} et ${max}.`;
}

function listError(value: unknown, code?: true, allowed?: false | string[]): string | null {
  if (!Array.isArray(value) || !value.length || value.length > MAX_ITEMS) {
    return `Saisissez de 1 à ${MAX_ITEMS} valeurs.`;
  }
  const items = value as unknown[];
  if (!items.every((item) => typeof item === 'string' && !!item.trim() && item.length <= 60)) {
    return 'Chaque valeur est un texte de 1 à 60 caractères.';
  }
  if (new Set(items).size !== items.length) return 'Une valeur est en double.';
  if (code && !items.every((item) => CODE.test(item as string))) {
    return 'Chaque code est en majuscules, sans espace (ex. PICKUP).';
  }
  if (allowed && !items.every((item) => allowed.includes(item as string))) {
    return `Valeurs possibles : ${allowed.join(', ')}.`;
  }
  return null;
}

function catalogError(value: unknown, code?: true): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return 'Saisissez des groupes, chacun avec sa liste de valeurs.';
  }
  const groups = Object.entries(value);
  if (!groups.length || groups.length > MAX_ITEMS) return `Saisissez de 1 à ${MAX_ITEMS} groupes.`;
  return (
    listError(groups.map(([name]) => name)) ??
    groups.map(([, items]) => listError(items, code)).find((error) => error !== null) ??
    null
  );
}

/** Même politiques qu'à la livraison, paliers du plus tôt au plus tard, remboursement décroissant. */
function tiersError(value: unknown): string | null {
  const expected = Object.keys(DEFAULT_SETTINGS['bookings.cancellationPolicies']).sort().join();
  if (!value || typeof value !== 'object' || Object.keys(value).sort().join() !== expected) {
    return `Renseignez les politiques ${expected.replace(/,/g, ', ')}.`;
  }
  const valid = Object.values(value as Record<string, unknown>).every((tiers) => {
    if (!Array.isArray(tiers) || !tiers.length || tiers.length > 10) return false;
    return tiers.every((tier: Record<string, unknown> | null, index) => {
      const previous = tiers[index - 1] as Record<string, number> | undefined;
      const hours = tier?.minHoursBeforeStart;
      const percent = tier?.refundPercent;
      return (
        Object.keys(tier ?? {}).length === 2 &&
        Number.isInteger(hours) &&
        Number.isInteger(percent) &&
        Number(hours) >= 0 &&
        Number(percent) >= 0 &&
        Number(percent) <= 100 &&
        (!previous ||
          (Number(hours) < previous.minHoursBeforeStart &&
            Number(percent) <= previous.refundPercent))
      );
    });
  });
  return valid ? null : 'Classez les paliers du plus tôt au plus tard, de 100 % à 0 %.';
}

/** Un minimum ne dépasse jamais son maximum (MFC-16 §7). */
const ORDERED: [AdministrableKey, AdministrableKey][] = [
  ['wallet.minTopUpAmount', 'wallet.maxTopUpAmount'],
  ['wallet.maxTopUpAmount', 'wallet.maxBalance'],
  ['vehicles.minDepositAmount', 'vehicles.maxDepositAmount'],
  ['vehicles.minDailyPrice', 'vehicles.maxDailyPrice'],
  ['risk.alertScore', 'risk.blockScore'],
];

/** Vérifie la nouvelle valeur face aux autres réglages en vigueur. */
export function settingConflict(
  key: AdministrableKey,
  value: unknown,
  current: (key: AdministrableKey) => unknown,
): string | null {
  const read = (other: AdministrableKey) => Number(other === key ? value : current(other));
  const broken = ORDERED.find(
    ([low, high]) => (low === key || high === key) && read(low) > read(high),
  );
  if (!broken) return null;
  const [low, high] = broken.map((item) => settingRule(item).label);
  return `« ${low} » ne peut pas dépasser « ${high} ».`;
}
