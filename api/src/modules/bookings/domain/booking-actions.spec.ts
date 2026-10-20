import { availableActions, UserAction } from './booking-actions';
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
