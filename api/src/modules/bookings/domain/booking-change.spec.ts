import { BookingPrice, bookingPrice } from './booking-price';
import { changeSettlement, ChangeKind, classifyChange, ChangeRequestInput } from './booking-change';
import { BookingStatus } from './booking-status';
import { ruleCode } from './rule-code.spec-helper';

const HOUR = 3_600_000;
const now = new Date('2026-11-02T08:00:00Z');
const at = (hours: number) => new Date(now.getTime() + hours * HOUR);

const current = { startAt: at(72), endAt: at(120), options: ['CHILD_SEAT'] };
const confirmed: ChangeRequestInput = {
  status: BookingStatus.Confirmed,
  current,
  requested: { ...current },
  now,
  minHoursBeforeStart: 24,
  minLeadMinutes: 60,
};

describe('classifyChange (MFC-05C §4)', () => {
  it('avant le départ : modification des dates ou des options', () => {
    expect(classifyChange({ ...confirmed, requested: { ...current, startAt: at(96) } })).toBe(
      ChangeKind.Modification,
    );
    expect(classifyChange({ ...confirmed, requested: { ...current, options: [] } })).toBe(
      ChangeKind.Modification,
    );
  });

  it('avant le départ : allonger seulement la fin est une prolongation', () => {
    expect(classifyChange({ ...confirmed, requested: { ...current, endAt: at(144) } })).toBe(
      ChangeKind.Extension,
    );
  });

  it('pendant la location : seule la prolongation est possible', () => {
    const inProgress = { ...confirmed, status: BookingStatus.InProgress, now: at(80) };
    expect(classifyChange({ ...inProgress, requested: { ...current, endAt: at(144) } })).toBe(
      ChangeKind.Extension,
    );
    expect(
      ruleCode(() => classifyChange({ ...inProgress, requested: { ...current, endAt: at(110) } })),
    ).toBe('CHANGE_NOT_ALLOWED_DURING_RENTAL');
    expect(
      ruleCode(() => classifyChange({ ...inProgress, requested: { ...current, options: [] } })),
    ).toBe('CHANGE_NOT_ALLOWED_DURING_RENTAL');
  });

  it('refuse une demande sans changement', () => {
    expect(ruleCode(() => classifyChange(confirmed))).toBe('CHANGE_EMPTY');
  });

  it('ignore l’ordre des options', () => {
    const twoOptions = { ...current, options: ['CHILD_SEAT', 'GPS'] };
    expect(
      ruleCode(() =>
        classifyChange({
          ...confirmed,
          current: twoOptions,
          requested: { ...twoOptions, options: ['GPS', 'CHILD_SEAT'] },
        }),
      ),
    ).toBe('CHANGE_EMPTY');
  });

  it('refuse une modification trop proche du départ', () => {
    expect(
      ruleCode(() =>
        classifyChange({ ...confirmed, now: at(50), requested: { ...current, startAt: at(80) } }),
      ),
    ).toBe('CHANGE_TOO_LATE');
  });

  it('accepte une prolongation même proche du départ', () => {
    expect(
      classifyChange({ ...confirmed, now: at(70), requested: { ...current, endAt: at(130) } }),
    ).toBe(ChangeKind.Extension);
  });

  it('refuse une période incohérente', () => {
    expect(
      ruleCode(() => classifyChange({ ...confirmed, requested: { ...current, endAt: at(72) } })),
    ).toBe('BOOKING_PERIOD_INVALID');
  });

  it('refuse un nouveau départ trop proche', () => {
    expect(
      ruleCode(() =>
        classifyChange({
          ...confirmed,
          minHoursBeforeStart: 0,
          requested: { ...current, startAt: at(0.5) },
        }),
      ),
    ).toBe('BOOKING_START_TOO_SOON');
  });

  it.each([BookingStatus.PendingOwner, BookingStatus.Completed, BookingStatus.Cancelled])(
    'refuse une modification au statut %s',
    (status) => {
      expect(
        ruleCode(() =>
          classifyChange({ ...confirmed, status, requested: { ...current, endAt: at(140) } }),
        ),
      ).toBe('CHANGE_NOT_ALLOWED');
    },
  );
});

describe('changeSettlement (MFC-05C §5, RG-BOOK-05)', () => {
  const price = (subtotal: number): BookingPrice =>
    bookingPrice({
      quote: { totalAmount: subtotal, optionsAmount: 0 },
      depositAmount: 50_000,
      commissionPercent: 25,
      renterServiceFeePercent: 10,
    });

  it('une hausse donne lieu à un paiement complémentaire, frais compris', () => {
    expect(changeSettlement(price(100_000), price(140_000), 0)).toEqual({
      difference: 44_000,
      chargeAmount: 44_000,
      refundAmount: 0,
    });
  });

  it('une baisse est remboursée selon la politique d’annulation', () => {
    expect(changeSettlement(price(100_000), price(60_000), 50)).toEqual({
      difference: -44_000,
      chargeAmount: 0,
      refundAmount: 22_000,
    });
  });

  it('la caution ne change pas', () => {
    expect(changeSettlement(price(100_000), price(100_000), 100)).toEqual({
      difference: 0,
      chargeAmount: 0,
      refundAmount: 0,
    });
  });
});
