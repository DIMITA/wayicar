import { ChangeStatus } from './booking-change';
import { BookingParty, BookingStatus } from './booking-status';

/** Actions qu'une partie peut lancer sur l'écran de réservation (ECR-09). */
export enum UserAction {
  Accept = 'ACCEPT',
  Refuse = 'REFUSE',
  Pay = 'PAY',
  Cancel = 'CANCEL',
  RequestChange = 'REQUEST_CHANGE',
  CheckIn = 'CHECK_IN',
  CheckOut = 'CHECK_OUT',
  OpenDispute = 'OPEN_DISPUTE',
}

export interface ActionContext {
  status: BookingStatus;
  party: BookingParty;
  hasOpenChange: boolean;
  disputeWindowOpen: boolean;
}

const A = UserAction;
const S = BookingStatus;

export function availableActions(context: ActionContext): UserAction[] {
  const { status, party, hasOpenChange } = context;
  const renter = party === BookingParty.Renter;
  const change = hasOpenChange ? [] : [A.RequestChange];
  switch (status) {
    case S.PendingOwner:
      return renter ? [A.Cancel] : [A.Accept, A.Refuse];
    case S.PendingPayment:
      return renter ? [A.Pay, A.Cancel] : [A.Cancel];
    case S.Confirmed:
      return [A.Cancel, A.CheckIn, ...change];
    case S.InProgress:
      return [A.CheckOut, ...change];
    case S.Completed:
      return context.disputeWindowOpen ? [A.OpenDispute] : [];
    default:
      return [];
  }
}

/** Actions sur une demande de modification (MFC-05C) : « une demande se retire et se refait ». */
export enum ChangeAction {
  Accept = 'ACCEPT',
  Refuse = 'REFUSE',
  Pay = 'PAY',
  Withdraw = 'WITHDRAW',
}

export function changeActions(context: {
  status: ChangeStatus;
  requestedBy: BookingParty;
  party: BookingParty;
}): ChangeAction[] {
  const { status, requestedBy, party } = context;
  if (party === BookingParty.Admin) return [];
  const author = party === requestedBy;
  switch (status) {
    case ChangeStatus.PendingApproval:
      return author ? [ChangeAction.Withdraw] : [ChangeAction.Accept, ChangeAction.Refuse];
    case ChangeStatus.PendingPayment:
      return [
        ...(party === BookingParty.Renter ? [ChangeAction.Pay] : []),
        ...(author ? [ChangeAction.Withdraw] : []),
      ];
    default:
      return [];
  }
}

export type DeadlineKind = 'OWNER_RESPONSE' | 'PAYMENT';

/** Échéance en cours : celle qui fera expirer la réservation si personne n'agit. */
export function currentDeadline(booking: {
  status: BookingStatus;
  responseDeadline: Date | null;
  paymentDeadline: Date | null;
}): { kind: DeadlineKind; at: Date } | null {
  if (booking.status === S.PendingOwner && booking.responseDeadline) {
    return { kind: 'OWNER_RESPONSE', at: booking.responseDeadline };
  }
  if (booking.status === S.PendingPayment && booking.paymentDeadline) {
    return { kind: 'PAYMENT', at: booking.paymentDeadline };
  }
  return null;
}
