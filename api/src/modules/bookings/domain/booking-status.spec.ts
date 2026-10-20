import {
  BookingAction,
  BookingStatus,
  holdsCalendar,
  initialStatus,
  isEngaged,
  nextBookingStatus,
} from './booking-status';
import { ruleCode } from './rule-code.spec-helper';

const S = BookingStatus;
const A = BookingAction;

describe('nextBookingStatus (MFC-05 §8, MFC-05A §7, MFC-05B §7, D-002)', () => {
  const allowed: [BookingStatus, BookingAction, BookingStatus][] = [
    [S.PendingOwner, A.Accept, S.PendingPayment],
    [S.PendingOwner, A.Refuse, S.Refused],
    [S.PendingOwner, A.Expire, S.Expired],
    [S.PendingOwner, A.Cancel, S.Cancelled],
    [S.PendingPayment, A.ConfirmPayment, S.Confirmed],
    [S.PendingPayment, A.Expire, S.Expired],
    [S.PendingPayment, A.Cancel, S.Cancelled],
    [S.Confirmed, A.Cancel, S.Cancelled],
    [S.Confirmed, A.Start, S.InProgress],
    [S.InProgress, A.Complete, S.Completed],
    [S.Completed, A.OpenDispute, S.Disputed],
    [S.Disputed, A.ResolveDispute, S.Completed],
  ];

  it.each(allowed)('%s + %s → %s', (from, action, to) => {
    expect(nextBookingStatus(from, action)).toBe(to);
  });

  const forbidden: [BookingStatus, BookingAction][] = [
    [S.PendingOwner, A.ConfirmPayment],
    [S.PendingPayment, A.Accept],
    [S.PendingPayment, A.Refuse],
    [S.Confirmed, A.Expire],
    [S.Confirmed, A.Complete],
    [S.InProgress, A.Cancel],
    [S.InProgress, A.OpenDispute],
    [S.Refused, A.Accept],
    [S.Expired, A.ConfirmPayment],
    [S.Cancelled, A.Cancel],
    [S.Completed, A.Cancel],
    [S.Disputed, A.Complete],
  ];

  it.each(forbidden)('%s + %s est refusé', (from, action) => {
    expect(ruleCode(() => nextBookingStatus(from, action))).toBe('BOOKING_TRANSITION_FORBIDDEN');
  });
});

describe('initialStatus (MFC-05A §6, MFC-05B §6)', () => {
  it('attend le propriétaire pour une demande', () => {
    expect(initialStatus(false)).toBe(S.PendingOwner);
  });

  it('passe directement au paiement en réservation instantanée', () => {
    expect(initialStatus(true)).toBe(S.PendingPayment);
  });
});

describe('holdsCalendar (MFC-05 §11, RG-BOOK-03, WF-11)', () => {
  it.each([S.PendingOwner, S.PendingPayment, S.Confirmed, S.InProgress])(
    '%s bloque le créneau',
    (status) => expect(holdsCalendar(status)).toBe(true),
  );

  it.each([S.Refused, S.Expired, S.Cancelled, S.Completed, S.Disputed])(
    '%s libère le créneau',
    (status) => expect(holdsCalendar(status)).toBe(false),
  );
});

describe('isEngaged (RM-PROF-006)', () => {
  it('compte une réservation en cours ou en litige', () => {
    expect(isEngaged(S.Confirmed)).toBe(true);
    expect(isEngaged(S.Disputed)).toBe(true);
  });

  it('ignore une réservation close', () => {
    expect(isEngaged(S.Completed)).toBe(false);
    expect(isEngaged(S.Cancelled)).toBe(false);
  });
});
