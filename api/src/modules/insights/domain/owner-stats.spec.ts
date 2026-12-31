import { BookingParty, BookingStatus } from '../../bookings/domain/booking-status';
import {
  acceptance,
  averageGapDays,
  BookingFact,
  cancellations,
  datesOf,
  earningsTotals,
  evolution,
  medianOf,
  occupancy,
  previousPeriod,
  responseMinutes,
  revenueSeries,
  weekdayActivity,
} from './owner-stats';

const at = (value: string) => new Date(`${value}:00Z`);
const fact = (over: Partial<BookingFact> = {}): BookingFact => ({
  id: 'b1',
  vehicleId: 'v1',
  status: BookingStatus.Completed,
  instantBooking: false,
  createdAt: at('2026-01-01T08:00'),
  acceptedAt: at('2026-01-01T09:00'),
  refusedAt: null,
  confirmedAt: at('2026-01-01T10:00'),
  cancelledAt: null,
  cancelledBy: null,
  startAt: at('2026-01-05T00:00'),
  endAt: at('2026-01-08T00:00'),
  ...over,
});
const JANUARY = { from: '2026-01-01', to: '2026-01-31' };

describe('périodes', () => {
  it('compte les deux bornes', () => {
    expect(datesOf({ from: '2026-02-27', to: '2026-03-01' })).toEqual([
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
    ]);
  });

  it('compare à la période de même durée juste avant', () => {
    expect(previousPeriod({ from: '2026-01-11', to: '2026-01-20' })).toEqual({
      from: '2026-01-01',
      to: '2026-01-10',
    });
  });

  it('compare un mois entier au mois précédent entier', () => {
    expect(previousPeriod({ from: '2026-03-01', to: '2026-03-31' })).toEqual({
      from: '2026-02-01',
      to: '2026-02-28',
    });
  });

  it('ne donne pas d’évolution sans base de comparaison', () => {
    expect(evolution(150, 100)).toBe(50);
    expect(evolution(50, 100)).toBe(-50);
    expect(evolution(10, 0)).toBeNull();
    expect(evolution(0, 0)).toBe(0);
  });
});

describe('occupation', () => {
  const vehicles = [{ id: 'v1', since: '2025-06-01', until: null }];

  it('rapporte les jours loués aux jours du parc', () => {
    expect(occupancy([fact()], vehicles, { from: '2026-01-01', to: '2026-01-10' })).toEqual({
      rentedDays: 3,
      availableDays: 10,
      percent: 30,
    });
  });

  it('ignore les réservations annulées, refusées ou pas encore payées', () => {
    const ignored = [
      BookingStatus.Cancelled,
      BookingStatus.Refused,
      BookingStatus.Expired,
      BookingStatus.PendingOwner,
      BookingStatus.PendingPayment,
    ].map((status) => fact({ status }));
    expect(occupancy(ignored, vehicles, JANUARY).rentedDays).toBe(0);
  });

  it('coupe une location aux bornes de la période', () => {
    expect(occupancy([fact()], vehicles, { from: '2026-01-07', to: '2026-01-10' }).rentedDays).toBe(
      1,
    );
  });

  it('ne compte un véhicule qu’entre son ajout et son archivage', () => {
    const partial = [{ id: 'v1', since: '2026-01-04', until: '2026-01-13' }];
    expect(occupancy([fact()], partial, JANUARY)).toMatchObject({ availableDays: 10, percent: 30 });
  });

  it('vaut null sans véhicule', () => {
    expect(occupancy([], [], JANUARY).percent).toBeNull();
  });
});

describe('réponses et annulations', () => {
  it('mesure l’acceptation sur les demandes tranchées ou laissées sans réponse', () => {
    const facts = [
      fact(),
      fact({ status: BookingStatus.Refused, acceptedAt: null, refusedAt: at('2026-01-01T12:00') }),
      fact({ status: BookingStatus.Expired, acceptedAt: null }),
      fact({ status: BookingStatus.PendingOwner, acceptedAt: null }),
      fact({ instantBooking: true }),
    ];
    expect(acceptance(facts)).toEqual({ accepted: 1, refused: 1, unanswered: 1, percent: 33 });
  });

  it('ne compte pas contre le propriétaire une demande retirée par le locataire', () => {
    const withdrawn = fact({
      status: BookingStatus.Cancelled,
      acceptedAt: null,
      cancelledBy: BookingParty.Renter,
    });
    expect(acceptance([withdrawn]).percent).toBeNull();
  });

  it('moyenne le temps de réponse', () => {
    const facts = [
      fact(),
      fact({ acceptedAt: null, refusedAt: at('2026-01-01T11:00') }),
      fact({ acceptedAt: null }),
      fact({ instantBooking: true }),
    ];
    expect(responseMinutes(facts)).toBe(120);
    expect(responseMinutes([])).toBeNull();
  });

  it('sépare les annulations du propriétaire et du locataire, après confirmation', () => {
    const cancelled = (cancelledBy: BookingParty, confirmedAt = at('2026-01-01T10:00')) =>
      fact({ status: BookingStatus.Cancelled, cancelledBy, confirmedAt });
    const facts = [
      fact(),
      fact(),
      cancelled(BookingParty.Owner),
      cancelled(BookingParty.Renter),
      fact({ status: BookingStatus.Cancelled, cancelledBy: BookingParty.Owner, confirmedAt: null }),
    ];
    expect(cancellations(facts)).toEqual({
      confirmed: 4,
      byOwner: 1,
      byRenter: 1,
      ownerPercent: 25,
      renterPercent: 25,
    });
  });
});

describe('revenus', () => {
  const earning = (date: string, net: number, vehicleId = 'v1') => ({
    date,
    vehicleId,
    net,
    commission: net / 5,
    fees: 100,
  });

  it('calcule brut, commission, frais et net', () => {
    expect(earningsTotals([earning('2026-01-02', 1000), earning('2026-01-03', 500)])).toEqual({
      gross: 2000,
      commission: 300,
      fees: 200,
      net: 1500,
    });
  });

  it('suit les jours sur une courte période, les mois sur une longue', () => {
    const earnings = [earning('2026-01-02', 1000), earning('2026-02-10', 500)];
    expect(revenueSeries(earnings, { from: '2026-01-01', to: '2026-01-03' })).toEqual({
      unit: 'DAY',
      points: [
        { key: '2026-01-01', net: 0 },
        { key: '2026-01-02', net: 1000 },
        { key: '2026-01-03', net: 0 },
      ],
    });
    expect(revenueSeries(earnings, { from: '2026-01-01', to: '2026-03-31' })).toEqual({
      unit: 'MONTH',
      points: [
        { key: '2026-01', net: 1000 },
        { key: '2026-02', net: 500 },
        { key: '2026-03', net: 0 },
      ],
    });
  });
});

describe('rythme des locations', () => {
  it('mesure le temps entre deux locations du même véhicule', () => {
    const facts = [
      fact(),
      fact({ startAt: at('2026-01-10T00:00'), endAt: at('2026-01-11T00:00') }),
      fact({ vehicleId: 'v2', startAt: at('2026-01-20T00:00'), endAt: at('2026-01-21T00:00') }),
    ];
    expect(averageGapDays(facts)).toBe(2);
    expect(averageGapDays([fact()])).toBeNull();
  });

  it('compte les jours loués par jour de la semaine, lundi en premier', () => {
    // 5 au 7 janvier 2026 : lundi, mardi, mercredi.
    expect(weekdayActivity([fact()], JANUARY)).toEqual([1, 1, 1, 0, 0, 0, 0]);
  });

  it('prend la valeur du milieu', () => {
    expect(medianOf([3, 1, 2])).toBe(2);
    expect(medianOf([4, 1, 2, 3])).toBe(3);
    expect(medianOf([])).toBeNull();
  });
});
