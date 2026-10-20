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
