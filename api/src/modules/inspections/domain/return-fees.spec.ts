import { FuelLevel } from './inspection-checklist';
import {
  averageDailyRate,
  depositSplit,
  fuelFee,
  lateReturnFee,
  mileageFee,
  totalOf,
} from './return-fees';

describe('Kilomètres au-delà du forfait (MFC-08D §3, écran 26)', () => {
  it('160 km au-delà des 750 inclus, à 150 FCFA : 24 000 FCFA', () => {
    expect(
      mileageFee({ checkInKm: 48_210, checkOutKm: 49_120, includedKm: 750, extraKmPrice: 150 }),
    ).toEqual({
      kind: 'EXTRA_MILEAGE',
      quantity: 160,
      unitAmount: 150,
      amount: 24_000,
      drivenKm: 910,
    });
  });

  it('aucun frais dans le forfait (580 km sur 750, écran 18)', () => {
    expect(
      mileageFee({ checkInKm: 48_210, checkOutKm: 48_790, includedKm: 750, extraKmPrice: 150 }),
    ).toBeNull();
  });

  it('kilométrage illimité : aucun frais', () => {
    expect(
      mileageFee({ checkInKm: 0, checkOutKm: 5_000, includedKm: null, extraKmPrice: 150 }),
    ).toBeNull();
  });

  it('dépassement sans tarif au km : signalé à 0 FCFA, sans retenue', () => {
    expect(
      mileageFee({ checkInKm: 0, checkOutKm: 900, includedKm: 750, extraKmPrice: null }),
    ).toEqual({ kind: 'EXTRA_MILEAGE', quantity: 150, unitAmount: 0, amount: 0, drivenKm: 900 });
  });
});

describe('Carburant manquant (MFC-08E §4, D-053)', () => {
  it('demi-réservoir manquant à 6 000 FCFA le quart : 12 000 FCFA', () => {
    expect(
      fuelFee({ checkIn: FuelLevel.Full, checkOut: FuelLevel.Half, feePerQuarter: 6_000 }),
    ).toEqual({
      kind: 'FUEL',
      quantity: 2,
      unitAmount: 6_000,
      amount: 12_000,
    });
  });

  it.each([
    [FuelLevel.Half, FuelLevel.Half],
    [FuelLevel.Half, FuelLevel.Full],
  ])('rendu au même niveau ou plus haut : aucun frais (%s → %s)', (checkIn, checkOut) => {
    expect(fuelFee({ checkIn, checkOut, feePerQuarter: 6_000 })).toBeNull();
  });
});

describe('Retard de restitution (D-054)', () => {
  const endAt = new Date('2026-10-27T18:00:00Z');
  const base = { endAt, graceMinutes: 30, dailyRate: 25_000, hourlyPercent: 10 };
  const at = (iso: string) => new Date(iso);

  it.each(['2026-10-27T17:40:00Z', '2026-10-27T18:00:00Z', '2026-10-27T18:30:00Z'])(
    'à l’heure ou dans la tolérance : aucun frais (%s)',
    (returnedAt) => {
      expect(lateReturnFee({ ...base, returnedAt: at(returnedAt) })).toBeNull();
    },
  );

  it('au-delà de la tolérance, chaque heure entamée depuis l’heure prévue est due', () => {
    expect(lateReturnFee({ ...base, returnedAt: at('2026-10-27T18:31:00Z') })).toEqual({
      kind: 'LATE_RETURN',
      quantity: 1,
      unitAmount: 2_500,
      amount: 2_500,
      lateMinutes: 31,
    });
    expect(lateReturnFee({ ...base, returnedAt: at('2026-10-27T20:10:00Z') })?.amount).toBe(7_500);
  });

  it('plafonné à un prix journalier par tranche de 24 h', () => {
    expect(lateReturnFee({ ...base, returnedAt: at('2026-10-28T17:00:00Z') })?.amount).toBe(25_000);
    expect(lateReturnFee({ ...base, returnedAt: at('2026-10-28T20:00:00Z') })?.amount).toBe(
      25_000 + 5_000,
    );
  });

  it('le taux horaire est arrondi au franc', () => {
    expect(
      lateReturnFee({ ...base, dailyRate: 33_333, returnedAt: at('2026-10-27T19:00:00Z') })
        ?.unitAmount,
    ).toBe(3_333);
  });

  it('prix journalier moyen de la location, arrondi au franc', () => {
    expect(averageDailyRate({ baseAmount: 100_000, days: 3 })).toBe(33_333);
    expect(averageDailyRate({ baseAmount: 0, days: 0 })).toBe(0);
  });
});

describe('Retenue sur la caution (MFC-08E §6, D-055)', () => {
  it('écran 26 : 36 000 FCFA retenus, 64 000 FCFA rendus', () => {
    expect(depositSplit({ depositAmount: 100_000, totalFees: 36_000 })).toEqual({
      retained: 36_000,
      refunded: 64_000,
      outstanding: 0,
    });
  });

  it('frais supérieurs à la caution : retenue plafonnée, le reste est dû', () => {
    expect(depositSplit({ depositAmount: 100_000, totalFees: 130_000 })).toEqual({
      retained: 100_000,
      refunded: 0,
      outstanding: 30_000,
    });
  });

  it('sans caution, tout le montant est dû', () => {
    expect(depositSplit({ depositAmount: 0, totalFees: 12_000 })).toEqual({
      retained: 0,
      refunded: 0,
      outstanding: 12_000,
    });
  });

  it('additionne les lignes de frais', () => {
    expect(totalOf([{ amount: 24_000 }, { amount: 12_000 }])).toBe(36_000);
  });
});
