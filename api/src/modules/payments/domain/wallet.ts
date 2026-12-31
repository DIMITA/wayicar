import { assertBalanced, LedgerAccount, LedgerLine, LedgerMovement } from './ledger';
import { PaymentRuleError } from './payment-rule-error';

/** Portefeuille d'un utilisateur (MFC-06B §7). */
export enum WalletStatus {
  Active = 'ACTIVE',
  Suspended = 'SUSPENDED',
  UnderReview = 'UNDER_REVIEW',
  Closed = 'CLOSED',
}

export const WalletMovement = {
  TopUp: LedgerMovement.WalletTopUp,
  Payment: LedgerMovement.WalletPayment,
  Refund: LedgerMovement.WalletRefund,
  Payout: LedgerMovement.WalletPayout,
  Withdrawal: LedgerMovement.WalletWithdrawal,
  WithdrawalReversed: LedgerMovement.WalletWithdrawalReversed,
  Adjustment: LedgerMovement.WalletAdjustment,
  Credit: LedgerMovement.WalletCredit,
  CreditExpired: LedgerMovement.WalletCreditExpired,
} as const;
export type WalletMovement = (typeof WalletMovement)[keyof typeof WalletMovement];

/** Où va l'argent en face du wallet : fonds chez le prestataire, retrait en route, ou charge. */
const COUNTERPART: Record<WalletMovement, LedgerAccount> = {
  [WalletMovement.TopUp]: LedgerAccount.PspClearing,
  [WalletMovement.Payment]: LedgerAccount.PspClearing,
  [WalletMovement.Refund]: LedgerAccount.PspClearing,
  [WalletMovement.Payout]: LedgerAccount.PspClearing,
  [WalletMovement.Withdrawal]: LedgerAccount.PayoutsInTransit,
  [WalletMovement.WithdrawalReversed]: LedgerAccount.PayoutsInTransit,
  [WalletMovement.Adjustment]: LedgerAccount.PlatformAdjustments,
  [WalletMovement.Credit]: LedgerAccount.PlatformAdjustments,
  [WalletMovement.CreditExpired]: LedgerAccount.PlatformAdjustments,
};

interface PostingOptions {
  bookingId?: string | null;
  providerFee?: number;
}

/** `amount` signé : positif crédite l'utilisateur, négatif le débite. */
export function walletPosting(
  movement: WalletMovement,
  userId: string,
  amount: number,
  { bookingId = null, providerFee = 0 }: PostingOptions = {},
): LedgerLine[] {
  const line = (account: LedgerAccount, value: number, partyId: string | null): LedgerLine => ({
    account,
    movement,
    amount: value,
    partyId,
    bookingId,
  });
  const lines = [
    line(LedgerAccount.UserWallet, 0 - amount, userId),
    line(COUNTERPART[movement], amount, null),
    ...(providerFee
      ? [
          line(LedgerAccount.PspClearing, -providerFee, null),
          line(LedgerAccount.ProviderFees, providerFee, null),
        ]
      : []),
  ];
  assertBalanced(lines);
  return lines;
}

export const walletCreditPosting = (
  movement: WalletMovement,
  userId: string,
  amount: number,
  options?: PostingOptions,
) => walletPosting(movement, userId, amount, options);

export const walletDebitPosting = (
  movement: WalletMovement,
  userId: string,
  amount: number,
  options?: PostingOptions,
) => walletPosting(movement, userId, -amount, options);

/** Retrait arrivé chez l'utilisateur : les fonds quittent le prestataire. */
export function withdrawalPaidPosting(userId: string, amount: number): LedgerLine[] {
  const movement = WalletMovement.Withdrawal;
  const common = { movement, partyId: userId, bookingId: null };
  return [
    { ...common, account: LedgerAccount.PayoutsInTransit, amount },
    { ...common, account: LedgerAccount.PspClearing, amount: -amount },
  ];
}

export const walletBalance = (
  entries: Pick<LedgerLine, 'account' | 'partyId' | 'amount'>[],
  userId: string,
): number =>
  entries
    .filter((entry) => entry.account === LedgerAccount.UserWallet && entry.partyId === userId)
    .reduce((balance, entry) => balance - entry.amount, 0);

function assertActive(status: WalletStatus): void {
  if (status !== WalletStatus.Active) throw new PaymentRuleError('WALLET_UNAVAILABLE', { status });
}

export function assertUsable(status: WalletStatus, balance: number, amount: number): void {
  assertActive(status);
  if (amount > balance) {
    throw new PaymentRuleError('WALLET_BALANCE_INSUFFICIENT', {
      balance,
      missing: amount - balance,
    });
  }
}

const assertRange = (amount: number, min: number, max: number) => {
  if (!Number.isInteger(amount) || amount < min || amount > max) {
    throw new PaymentRuleError('WALLET_AMOUNT_OUT_OF_RANGE', { min, max });
  }
};

export function assertTopUpAllowed(
  status: WalletStatus,
  request: { amount: number; balance: number },
  limits: { min: number; max: number; maxBalance: number },
): void {
  assertActive(status);
  assertRange(request.amount, limits.min, limits.max);
  if (request.balance + request.amount > limits.maxBalance) {
    throw new PaymentRuleError('WALLET_BALANCE_CAP_EXCEEDED', { maxBalance: limits.maxBalance });
  }
}

export function assertWithdrawable(
  status: WalletStatus,
  request: { amount: number; balance: number; withdrawnToday: number },
  limits: { min: number; maxPerDay: number },
): void {
  assertRange(request.amount, limits.min, Number.MAX_SAFE_INTEGER);
  assertUsable(status, request.balance, request.amount);
  const remaining = Math.max(0, limits.maxPerDay - request.withdrawnToday);
  if (request.amount > remaining) {
    throw new PaymentRuleError('WALLET_WITHDRAWAL_CAP_EXCEEDED', { remaining });
  }
}

export function assertAdjustable(balance: number, amount: number): void {
  if (!Number.isInteger(amount) || amount === 0) {
    throw new PaymentRuleError('WALLET_ADJUSTMENT_INVALID');
  }
  if (balance + amount < 0) {
    throw new PaymentRuleError('WALLET_BALANCE_INSUFFICIENT', {
      balance,
      missing: -(balance + amount),
    });
  }
}

export function changeWalletStatus(
  current: WalletStatus,
  next: WalletStatus,
  balance: number,
): WalletStatus {
  if (current === WalletStatus.Closed || current === next) {
    throw new PaymentRuleError('WALLET_TRANSITION_FORBIDDEN', { from: current });
  }
  if (next === WalletStatus.Closed && balance !== 0) {
    throw new PaymentRuleError('WALLET_NOT_EMPTY', { balance });
  }
  return next;
}
