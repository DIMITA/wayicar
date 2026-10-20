import type { ContractData } from './contract-data';

/** Données d'un contrat complet et cohérent, pour les tests. */
export function sampleContractData(overrides: Partial<ContractData> = {}): ContractData {
  return {
    bookingId: '7d1c1b9e-0000-4000-8000-000000000001',
    bookingReference: 'WC-7K3M9QXA',
    timezone: 'Africa/Porto-Novo',
    renter: {
      userId: 'renter-id',
      fullName: 'Awa Koné',
      city: 'Cotonou',
      identityDocument: { kind: 'NATIONAL_ID', last4: '1234', issuingCountry: 'BJ' },
      drivingLicence: { last4: '5678', categories: ['B'], expiryDate: '2030-01-31' },
    },
    owner: {
      userId: 'owner-id',
      fullName: 'Koffi Mensah',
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
    ...overrides,
  };
}
