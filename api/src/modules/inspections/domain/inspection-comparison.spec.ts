import { FuelLevel, InspectionZone } from './inspection-checklist';
import { compareInspections, ComparisonInput, InspectionSnapshot } from './inspection-comparison';

const ZONES = [
  InspectionZone.Front,
  InspectionZone.Rear,
  InspectionZone.Left,
  InspectionZone.Right,
  InspectionZone.FrontRight,
  InspectionZone.RearLeft,
  InspectionZone.Interior,
  InspectionZone.Dashboard,
];

const departure: InspectionSnapshot = {
  mileageKm: 48_210,
  fuelLevel: FuelLevel.Full,
  photographedZones: ZONES,
  accessories: ['KEYS', 'REGISTRATION', 'SPARE_WHEEL'],
  signedAt: new Date('2026-10-24T09:04:00Z'),
};

const input = (
  checkOut: Partial<InspectionSnapshot> = {},
  extra: Partial<ComparisonInput> = {},
): ComparisonInput => ({
  checkIn: departure,
  checkOut: {
    ...departure,
    mileageKm: 48_790,
    signedAt: new Date('2026-10-27T17:40:00Z'),
    ...checkOut,
  },
  requiredZones: ZONES,
  newDamageIds: [],
  booking: {
    endAt: new Date('2026-10-27T18:00:00Z'),
    includedKm: 750,
    extraKmPrice: 150,
    dailyRate: 25_000,
  },
  settings: {
    mileageToleranceKm: 0,
    fuelToleranceQuarters: 0,
    fuelFeePerQuarter: 6_000,
    lateReturnGraceMinutes: 30,
    lateReturnHourlyPercent: 10,
  },
  ...extra,
});

describe('Comparaison automatique départ / retour (MFC-08D)', () => {
  it('écran 18 : retour conforme, aucun écart, aucun frais', () => {
    const report = compareInspections(input());
    expect(report.status).toBe('NO_DISCREPANCY');
    expect(report.fees).toEqual([]);
    expect(report.items).toEqual([
      { element: 'MILEAGE', checkIn: 48_210, checkOut: 48_790, delta: 580, significant: false },
      { element: 'FUEL', checkIn: 'FULL', checkOut: 'FULL', delta: 0, significant: false },
      { element: 'PHOTOS', checkIn: 8, checkOut: 8, delta: 0, significant: false },
      {
        element: 'ACCESSORIES',
        checkIn: 3,
        checkOut: 3,
        delta: 0,
        significant: false,
        missing: [],
      },
      { element: 'DAMAGES', checkIn: 0, checkOut: 0, delta: 0, significant: false },
      { element: 'RETURN_TIME', checkIn: null, checkOut: null, delta: 0, significant: false },
    ]);
  });

  it('écran 26 : 160 km en trop et un demi-réservoir manquant, 36 000 FCFA', () => {
    const report = compareInspections(input({ mileageKm: 49_120, fuelLevel: FuelLevel.Half }));
    expect(report.status).toBe('DISCREPANCY_DETECTED');
    expect(report.fees.map((fee) => [fee.kind, fee.amount])).toEqual([
      ['EXTRA_MILEAGE', 24_000],
      ['FUEL', 12_000],
    ]);
    expect(report.totalFees).toBe(36_000);
    expect(report.items.filter((item) => item.significant).map((item) => item.element)).toEqual([
      'MILEAGE',
      'FUEL',
    ]);
  });

  it('écarts sous les seuils de tolérance : ni alerte ni frais', () => {
    const report = compareInspections(
      input(
        { mileageKm: 48_970, fuelLevel: FuelLevel.ThreeQuarters },
        {
          settings: {
            mileageToleranceKm: 20,
            fuelToleranceQuarters: 1,
            fuelFeePerQuarter: 6_000,
            lateReturnGraceMinutes: 30,
            lateReturnHourlyPercent: 10,
          },
        },
      ),
    );
    expect(report.status).toBe('NO_DISCREPANCY');
    expect(report.fees).toEqual([]);
  });

  it('au-delà du seuil, tous les kilomètres en trop sont dus', () => {
    const report = compareInspections(
      input(
        { mileageKm: 49_000 },
        {
          settings: {
            mileageToleranceKm: 20,
            fuelToleranceQuarters: 0,
            fuelFeePerQuarter: 6_000,
            lateReturnGraceMinutes: 30,
            lateReturnHourlyPercent: 10,
          },
        },
      ),
    );
    expect(report.fees).toEqual([
      { kind: 'EXTRA_MILEAGE', quantity: 40, unitAmount: 150, amount: 6_000, drivenKm: 790 },
    ]);
  });

  it('accessoire non restitué et nouveau dommage : écarts sans frais automatiques', () => {
    const report = compareInspections(
      input({ accessories: ['KEYS', 'REGISTRATION'] }, { newDamageIds: ['d1'] }),
    );
    expect(report.status).toBe('DISCREPANCY_DETECTED');
    expect(report.items.find((item) => item.element === 'ACCESSORIES')).toMatchObject({
      significant: true,
      missing: ['SPARE_WHEEL'],
    });
    expect(report.items.find((item) => item.element === 'DAMAGES')).toMatchObject({
      checkOut: 1,
      significant: true,
    });
    expect(report.fees).toEqual([]);
  });

  it('retour en retard : écart et frais de retard', () => {
    const report = compareInspections(input({ signedAt: new Date('2026-10-27T19:15:00Z') }));
    expect(report.items.find((item) => item.element === 'RETURN_TIME')).toEqual({
      element: 'RETURN_TIME',
      checkIn: null,
      checkOut: null,
      delta: 75,
      significant: true,
    });
    expect(report.fees).toEqual([
      { kind: 'LATE_RETURN', quantity: 2, unitAmount: 2_500, amount: 5_000, lateMinutes: 75 },
    ]);
  });

  it('photos de retour manquantes pour une zone : comparaison signalée insuffisante', () => {
    const report = compareInspections(input({ photographedZones: ZONES.slice(0, 6) }));
    expect(report.items.find((item) => item.element === 'PHOTOS')).toMatchObject({
      checkOut: 6,
      significant: true,
    });
  });
});
