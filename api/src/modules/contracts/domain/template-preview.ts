import { amendmentVariables, ContractData, contractVariables } from './contract-data';
import { TemplateType } from './contract-template';
import type { ContractLanguage } from './contract-wording';

/** Données fictives de prévisualisation d'un modèle avant publication (MFC-07F §3). */
function sampleData(): ContractData {
  return {
    bookingId: '00000000-0000-4000-8000-000000000000',
    bookingReference: 'WC-EXEMPLE',
    timezone: 'Africa/Porto-Novo',
    renter: {
      userId: 'renter-id',
      fullName: 'Awa Exemple',
      city: 'Cotonou',
      identityDocument: { kind: 'NATIONAL_ID', last4: '1234', issuingCountry: 'BJ' },
      drivingLicence: { last4: '5678', categories: ['B'], expiryDate: '2030-01-31' },
    },
    owner: {
      userId: 'owner-id',
      fullName: 'Koffi Exemple',
      city: 'Cotonou',
      identityDocument: { kind: 'PASSPORT', last4: '9876', issuingCountry: 'BJ' },
      drivingLicence: null,
    },
    vehicle: {
      id: 'vehicle-id',
      brand: 'Toyota',
      model: 'Corolla',
      version: null,
      year: 2019,
      color: 'Gris',
      plateNumber: 'AB 1001 RB',
      countryCode: 'BJ',
      city: 'Cotonou',
      locationLabel: 'Fidjrossè',
      address: 'Rue 12.345, maison bleue',
    },
    period: {
      startAt: '2026-11-02T08:00:00.000Z',
      endAt: '2026-11-04T08:00:00.000Z',
      days: 2,
    },
    options: [{ code: 'CHILD_SEAT', amount: 5_000 }],
    price: {
      currency: 'XOF',
      rentalAmount: 70_000,
      optionsAmount: 5_000,
      subtotal: 75_000,
      serviceFeeAmount: 0,
      depositAmount: 100_000,
      totalAmount: 175_000,
      includedKm: 400,
      extraKmPrice: 150,
    },
    cancellation: {
      policy: 'MODERATE',
      tiers: [
        { minHoursBeforeStart: 120, refundPercent: 100 },
        { minHoursBeforeStart: 24, refundPercent: 50 },
      ],
    },
    ownerRules: 'Non-fumeur.',
    termsVersion: '2026-10',
  };
}

export function previewVariables(
  type: TemplateType,
  generatedAt: Date,
  language: ContractLanguage = 'fr',
): Record<string, string> {
  const current = sampleData();
  if (type === TemplateType.Rental) {
    return contractVariables(current, { number: 'CT-EXEMPLE', version: 1, generatedAt }, language);
  }
  const previous = sampleData();
  previous.period = { ...previous.period, endAt: '2026-11-03T08:00:00.000Z', days: 1 };
  previous.price = {
    ...previous.price,
    rentalAmount: 35_000,
    subtotal: 40_000,
    totalAmount: 140_000,
  };
  return amendmentVariables(
    { sequence: 1, kind: 'EXTENSION', note: null, previous, current },
    { number: 'CT-EXEMPLE-A1', version: 1, generatedAt },
    'CT-EXEMPLE',
    language,
  );
}
