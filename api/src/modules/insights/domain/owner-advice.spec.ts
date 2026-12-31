import { formatXof } from '../../../common/money/xof';
import {
  adviceFor,
  AdvicePolicy,
  forecast,
  OwnerSituation,
  simulate,
  VehicleSituation,
} from './owner-advice';

const POLICY: AdvicePolicy = {
  promotionPercent: 10,
  weeklyDiscountPercent: 10,
  priceGapPercent: 15,
  minPhotos: 5,
  idleDays: 25,
};
const TODAY = '2026-03-01';
const vehicle = (over: Partial<VehicleSituation> = {}): VehicleSituation => ({
  id: 'v1',
  label: 'Toyota Corolla',
  published: true,
  dailyPrice: 30_000,
  weeklyDiscountPercent: 10,
  marketMedian: 30_000,
  occupancyPercent: 50,
  freeDaysNext30: 10,
  hasPromotion: false,
  photoCount: 6,
  ...over,
});
const owner = (over: Partial<OwnerSituation> = {}): OwnerSituation => ({
  unanswered: 0,
  acceptancePercent: 100,
  responseMinutes: 10,
  ...over,
});
const types = (v: VehicleSituation, o = owner()) =>
  adviceFor([v], o, POLICY, TODAY).map((advice) => advice.type);

describe('conseils au propriétaire', () => {
  it('ne dit rien quand tout va bien', () => {
    expect(types(vehicle())).toEqual([]);
  });

  it('propose le prix du marché à un véhicule cher et peu loué', () => {
    const [advice] = adviceFor(
      [vehicle({ dailyPrice: 40_000, occupancyPercent: 20 })],
      owner(),
      POLICY,
      TODAY,
    );
    expect(advice).toMatchObject({
      key: 'LOWER_PRICE:v1',
      vehicleId: 'v1',
      action: { kind: 'DAILY_PRICE', dailyPrice: 30_000 },
    });
    expect(advice.explanation).toContain(formatXof(30_000));
  });

  it('ne baisse pas le prix d’un véhicule cher mais bien loué', () => {
    expect(types(vehicle({ dailyPrice: 40_000, occupancyPercent: 70 }))).toEqual([]);
  });

  it('monte un prix trop bas par étapes, sans dépasser le marché', () => {
    const [advice] = adviceFor(
      [vehicle({ dailyPrice: 20_000, occupancyPercent: 80 })],
      owner(),
      POLICY,
      TODAY,
    );
    expect(advice).toMatchObject({
      type: 'RAISE_PRICE',
      action: { kind: 'DAILY_PRICE', dailyPrice: 23_000 },
    });
  });

  it('ne compare pas les prix sans marché connu', () => {
    expect(types(vehicle({ dailyPrice: 90_000, marketMedian: null, occupancyPercent: 5 }))).toEqual(
      [],
    );
  });

  it('propose une promotion sur un mois presque vide', () => {
    const [advice] = adviceFor([vehicle({ freeDaysNext30: 28 })], owner(), POLICY, TODAY);
    expect(advice).toMatchObject({
      type: 'FILL_IDLE_PERIOD',
      action: {
        kind: 'PROMOTION',
        discountPercent: 10,
        startDate: '2026-03-02',
        endDate: '2026-03-31',
      },
    });
    expect(types(vehicle({ freeDaysNext30: 28, hasPromotion: true }))).toEqual([]);
  });

  it('signale les photos manquantes et la réduction à la semaine absente', () => {
    expect(types(vehicle({ photoCount: 3, weeklyDiscountPercent: 0 }))).toEqual([
      'OFFER_WEEKLY_DISCOUNT',
      'ADD_PHOTOS',
    ]);
  });

  it('ignore une annonce qui n’est pas en ligne', () => {
    expect(types(vehicle({ published: false, photoCount: 0, freeDaysNext30: 30 }))).toEqual([]);
  });

  it('alerte sur les demandes laissées sans réponse', () => {
    expect(types(vehicle(), owner({ unanswered: 2, acceptancePercent: 60 }))).toEqual([
      'ANSWER_REQUESTS',
    ]);
  });
});

describe('prévision', () => {
  it('ajoute au revenu déjà acquis le rythme habituel des jours encore libres', () => {
    expect(
      forecast({
        days: 30,
        vehicles: 1,
        securedNet: 60_000,
        securedDays: 3,
        pastNet: 450_000,
        pastRentedDays: 18,
        pastAvailableDays: 90,
      }),
    ).toEqual({
      days: 30,
      securedNet: 60_000,
      securedDays: 3,
      // 27 jours libres × 20 % d'occupation × 25 000 FCFA nets par jour loué.
      expectedNet: 195_000,
      expectedOccupancyPercent: 28,
      reliable: true,
    });
  });

  it('se limite à l’acquis sans historique', () => {
    expect(
      forecast({
        days: 30,
        vehicles: 1,
        securedNet: 60_000,
        securedDays: 3,
        pastNet: 0,
        pastRentedDays: 0,
        pastAvailableDays: 5,
      }),
    ).toMatchObject({ expectedNet: 60_000, expectedOccupancyPercent: 10, reliable: false });
  });
});

describe('simulation', () => {
  it('compare deux hypothèses de prix et d’occupation', () => {
    expect(
      simulate({
        days: 30,
        commissionPercent: 25,
        current: { dailyPrice: 30_000, occupancyPercent: 20 },
        scenario: { dailyPrice: 25_000, occupancyPercent: 40 },
      }),
    ).toEqual({
      days: 30,
      current: { rentedDays: 6, gross: 180_000, commission: 45_000, net: 135_000 },
      scenario: { rentedDays: 12, gross: 300_000, commission: 75_000, net: 225_000 },
      difference: 90_000,
      breakEvenOccupancyPercent: 24,
    });
  });
});
