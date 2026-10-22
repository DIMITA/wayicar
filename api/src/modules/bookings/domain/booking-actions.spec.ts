import {
  availableActions,
  ChangeAction,
  changeActions,
  currentDeadline,
  UserAction,
} from './booking-actions';
import { ChangeStatus } from './booking-change';
import { BookingParty, BookingStatus } from './booking-status';

const S = BookingStatus;
const { Renter, Owner } = BookingParty;
const base = { hasOpenChange: false, disputeWindowOpen: false };

describe('availableActions (ECR-09 : actions proposées selon le statut)', () => {
  it.each([
    [S.PendingOwner, Owner, [UserAction.Accept, UserAction.Refuse]],
    [S.PendingOwner, Renter, [UserAction.Cancel]],
    [S.PendingPayment, Renter, [UserAction.Pay, UserAction.Cancel]],
    [S.PendingPayment, Owner, [UserAction.Cancel]],
    [S.Confirmed, Renter, [UserAction.Cancel, UserAction.CheckIn, UserAction.RequestChange]],
    [S.Confirmed, Owner, [UserAction.Cancel, UserAction.CheckIn, UserAction.RequestChange]],
    [S.InProgress, Renter, [UserAction.CheckOut, UserAction.RequestChange]],
    [S.Completed, Renter, []],
    [S.Refused, Renter, []],
    [S.Disputed, Owner, []],
  ])('%s, %s → %j', (status, party, actions) => {
    expect(availableActions({ ...base, status, party })).toEqual(actions);
  });

  it('une seule demande de modification à la fois', () => {
    expect(
      availableActions({ ...base, status: S.InProgress, party: Renter, hasOpenChange: true }),
    ).toEqual([UserAction.CheckOut]);
  });

  it('un litige peut être ouvert dans le délai de contestation', () => {
    expect(
      availableActions({ ...base, status: S.Completed, party: Owner, disputeWindowOpen: true }),
    ).toEqual([UserAction.OpenDispute]);
  });
});

describe('changeActions : actions proposées sur une demande de modification (MFC-05C)', () => {
  const C = ChangeStatus;
  const A = ChangeAction;
  it.each([
    [C.PendingApproval, Renter, Renter, [A.Withdraw]],
    [C.PendingApproval, Renter, Owner, [A.Accept, A.Refuse]],
    [C.PendingApproval, Owner, Renter, [A.Accept, A.Refuse]],
    [C.PendingApproval, Owner, Owner, [A.Withdraw]],
    [C.PendingPayment, Renter, Renter, [A.Pay, A.Withdraw]],
    [C.PendingPayment, Renter, Owner, []],
    [C.PendingPayment, Owner, Renter, [A.Pay]],
    [C.PendingPayment, Owner, Owner, [A.Withdraw]],
    [C.Applied, Renter, Renter, []],
    [C.Refused, Renter, Owner, []],
    [C.Cancelled, Owner, Owner, []],
  ])('%s, demandée par %s, vue par %s → %j', (status, requestedBy, party, actions) => {
    expect(changeActions({ status, requestedBy, party })).toEqual(actions);
  });

  it('le staff ne voit aucune action (décision forcée par le back-office)', () => {
    expect(
      changeActions({ status: C.PendingApproval, requestedBy: Renter, party: BookingParty.Admin }),
    ).toEqual([]);
  });
});

describe('currentDeadline : échéance en cours d’une réservation (liste « Mes réservations »)', () => {
  const at = new Date('2026-11-02T09:00:00Z');
  const deadlines = { responseDeadline: at, paymentDeadline: new Date('2026-11-02T10:00:00Z') };

  it('réponse du propriétaire, puis paiement', () => {
    expect(currentDeadline({ status: S.PendingOwner, ...deadlines })).toEqual({
      kind: 'OWNER_RESPONSE',
      at,
    });
    expect(currentDeadline({ status: S.PendingPayment, ...deadlines })).toEqual({
      kind: 'PAYMENT',
      at: deadlines.paymentDeadline,
    });
  });

  it('aucune échéance une fois la réservation confirmée ou close', () => {
    for (const status of [S.Confirmed, S.InProgress, S.Completed, S.Cancelled, S.Expired]) {
      expect(currentDeadline({ status, ...deadlines })).toBeNull();
    }
  });
});
