import {
  assertCheckInOpen,
  assertDisputeWindowOpen,
  isOverdue,
  ownerResponseDeadline,
  paymentDeadline,
  validateBookingPeriod,
} from './booking-deadlines';
import { BookingStatus } from './booking-status';
import { ruleCode } from './rule-code.spec-helper';

const HOUR = 3_600_000;
const now = new Date('2026-11-02T08:00:00Z');
const at = (hours: number) => new Date(now.getTime() + hours * HOUR);

describe('ownerResponseDeadline (MFC-05B §6, D-003)', () => {
  it('laisse le délai configuré au propriétaire', () => {
    expect(ownerResponseDeadline(now, at(48), 2)).toEqual(at(2));
  });

  it('ne dépasse jamais le début de la location', () => {
    expect(ownerResponseDeadline(now, at(1.5), 2)).toEqual(at(1.5));
  });
});

describe('paymentDeadline (D-002, D-020)', () => {
  it('laisse le délai configuré au locataire après l’accord', () => {
    expect(paymentDeadline(now, at(48), 60)).toEqual(at(1));
  });

  it('ne dépasse jamais le début de la location', () => {
    expect(paymentDeadline(now, at(0.5), 60)).toEqual(at(0.5));
  });
});

describe('isOverdue (RG-BOOK-02, WF-11 « acceptation expirée si paiement non réalisé »)', () => {
  const pendingOwner = {
    status: BookingStatus.PendingOwner,
    responseDeadline: at(2),
    paymentDeadline: null,
  };
  const pendingPayment = {
    status: BookingStatus.PendingPayment,
    responseDeadline: at(2),
    paymentDeadline: at(3),
  };

  it('une demande sans réponse expire à l’échéance', () => {
    expect(isOverdue(pendingOwner, at(1.99))).toBe(false);
    expect(isOverdue(pendingOwner, at(2))).toBe(true);
  });

  it('une acceptation non payée expire à l’échéance de paiement', () => {
    expect(isOverdue(pendingPayment, at(2.5))).toBe(false);
    expect(isOverdue(pendingPayment, at(3))).toBe(true);
  });

  it('une réservation confirmée n’expire pas', () => {
    expect(isOverdue({ ...pendingPayment, status: BookingStatus.Confirmed }, at(100))).toBe(false);
  });
});

describe('validateBookingPeriod (MFC-05A §8)', () => {
  const rules = { minLeadMinutes: 60, horizonDays: 365 };

  it('accepte une période future', () => {
    expect(
      ruleCode(() => validateBookingPeriod({ startAt: at(24), endAt: at(48) }, now, rules)),
    ).toBeNull();
  });

  it('refuse une fin avant le début', () => {
    expect(
      ruleCode(() => validateBookingPeriod({ startAt: at(24), endAt: at(24) }, now, rules)),
    ).toBe('BOOKING_PERIOD_INVALID');
  });

  it('refuse un départ trop proche', () => {
    expect(
      ruleCode(() => validateBookingPeriod({ startAt: at(0.5), endAt: at(30) }, now, rules)),
    ).toBe('BOOKING_START_TOO_SOON');
  });

  it('refuse un départ au-delà de l’horizon du calendrier', () => {
    expect(
      ruleCode(() =>
        validateBookingPeriod({ startAt: at(366 * 24), endAt: at(367 * 24) }, now, rules),
      ),
    ).toBe('BOOKING_START_TOO_FAR');
  });
});

describe('assertCheckInOpen (MFC-05E §5 « ouverture le jour du départ »)', () => {
  it('ouvre le check-in quelques heures avant le départ', () => {
    expect(ruleCode(() => assertCheckInOpen(at(10), now, 12))).toBeNull();
  });

  it('refuse un check-in trop tôt', () => {
    expect(ruleCode(() => assertCheckInOpen(at(13), now, 12))).toBe('CHECK_IN_NOT_OPEN');
  });
});

describe('assertDisputeWindowOpen (MFC-06C §6, RG-PAY-04)', () => {
  it('permet une contestation dans le délai suivant le check-out', () => {
    expect(ruleCode(() => assertDisputeWindowOpen(now, at(47), 48))).toBeNull();
  });

  it('refuse une contestation après le délai', () => {
    expect(ruleCode(() => assertDisputeWindowOpen(now, at(48), 48))).toBe('DISPUTE_WINDOW_CLOSED');
  });
});
