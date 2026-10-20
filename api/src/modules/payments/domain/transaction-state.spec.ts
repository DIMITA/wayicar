import { ChargeStatus as C } from './charge-status';
import { PayoutStatus as P } from './payout';
import { RefundStatus as R } from './refund';
import { transactionState, TransactionState as S } from './transaction-state';

describe('transactionState : statut affiché dans l’historique (MFC-06F §7)', () => {
  it.each([
    ['CHARGE', C.Initiated, S.Pending],
    ['CHARGE', C.Pending, S.Pending],
    ['CHARGE', C.Succeeded, S.Succeeded],
    ['CHARGE', C.Failed, S.Failed],
    ['CHARGE', C.Timeout, S.Failed],
    ['CHARGE', C.Cancelled, S.Cancelled],
    ['CHARGE', C.PartiallyRefunded, S.Refunded],
    ['CHARGE', C.Refunded, S.Refunded],
    ['REFUND', R.Requested, S.Pending],
    ['REFUND', R.InProgress, S.Pending],
    ['REFUND', R.Refunded, S.Succeeded],
    ['DEPOSIT_SETTLEMENT', R.Failed, S.Failed],
    ['PAYOUT', P.Held, S.Pending],
    ['PAYOUT', P.Ready, S.Pending],
    ['PAYOUT', P.InProgress, S.Pending],
    ['PAYOUT', P.Paid, S.Succeeded],
    ['PAYOUT', P.Failed, S.Failed],
  ])('%s %s → %s', (type, status, state) => {
    expect(transactionState(type, status)).toBe(state);
  });
});
