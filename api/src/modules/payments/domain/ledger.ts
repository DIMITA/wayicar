import { PaymentLine, PaymentLineKind, percentOf } from '../../bookings/domain/booking-price';
import { PaymentRuleError } from './payment-rule-error';

/**
 * Journal comptable en partie double (MFC-06F « journal d'audit financier », RG-PAY-03 à 05).
 * Convention : débit positif, crédit négatif ; chaque écriture est équilibrée (somme nulle).
 */
export enum LedgerAccount {
  /** Fonds détenus chez le prestataire de paiement (actif). */
  PspClearing = 'PSP_CLEARING',
  /** Cautions en séquestre, dues au locataire (D-001). */
  DepositEscrow = 'DEPOSIT_ESCROW',
  /** Dû au propriétaire : revenu net et retenues de caution, avant versement. */
  OwnerPayable = 'OWNER_PAYABLE',
  PlatformCommission = 'PLATFORM_COMMISSION',
  PlatformServiceFee = 'PLATFORM_SERVICE_FEE',
  /** Frais du prestataire restés à la charge de Wayicar (charge). */
  ProviderFees = 'PROVIDER_FEES',
  /** Versements soumis au prestataire, pas encore confirmés. */
  PayoutsInTransit = 'PAYOUTS_IN_TRANSIT',
  /** Soldes des portefeuilles, dus aux utilisateurs (MFC-06B). */
  UserWallet = 'USER_WALLET',
  /** Dû par les entreprises facturées à échéance (D-105), actif. */
  CompanyReceivable = 'COMPANY_RECEIVABLE',
  /** Contrepartie des ajustements décidés par l'administration. */
  PlatformAdjustments = 'PLATFORM_ADJUSTMENTS',
}

export enum LedgerMovement {
  RentalCollected = 'RENTAL_COLLECTED',
  ServiceFeeCollected = 'SERVICE_FEE_COLLECTED',
  DepositCollected = 'DEPOSIT_COLLECTED',
  PlatformCommission = 'PLATFORM_COMMISSION',
  OwnerEarning = 'OWNER_EARNING',
  Refund = 'REFUND',
  DepositReleased = 'DEPOSIT_RELEASED',
  DepositRetained = 'DEPOSIT_RETAINED',
  ProviderFee = 'PROVIDER_FEE',
  Payout = 'PAYOUT',
  PayoutReversed = 'PAYOUT_REVERSED',
  WalletTopUp = 'WALLET_TOP_UP',
  WalletPayment = 'WALLET_PAYMENT',
  WalletRefund = 'WALLET_REFUND',
  WalletPayout = 'WALLET_PAYOUT',
  WalletWithdrawal = 'WALLET_WITHDRAWAL',
  WalletWithdrawalReversed = 'WALLET_WITHDRAWAL_REVERSED',
  WalletAdjustment = 'WALLET_ADJUSTMENT',
  WalletCredit = 'WALLET_CREDIT',
  WalletCreditExpired = 'WALLET_CREDIT_EXPIRED',
  CompanyCharge = 'COMPANY_CHARGE',
  CompanyRefund = 'COMPANY_REFUND',
  CompanyInvoicePaid = 'COMPANY_INVOICE_PAID',
}

export interface LedgerLine {
  account: LedgerAccount;
  movement: LedgerMovement;
  amount: number;
  partyId: string | null;
  bookingId: string | null;
}

export interface BookingParties {
  bookingId: string;
  ownerId: string;
  renterId: string;
}

export interface LinesPostingInput {
  lines: PaymentLine[];
  /** Commission figée sur la réservation (RG-PAY-03). */
  commissionPercent: number;
  /** Location et options encaissées nettes avant cette écriture : base cumulée de la commission. */
  netSubtotalBefore: number;
}

const amountOf = (lines: PaymentLine[], ...kinds: PaymentLineKind[]) =>
  lines.filter((line) => kinds.includes(line.kind)).reduce((sum, line) => sum + line.amount, 0);

function split(lines: PaymentLine[]) {
  return {
    subtotal: amountOf(lines, PaymentLineKind.Rental, PaymentLineKind.Options),
    fee: amountOf(lines, PaymentLineKind.ServiceFee),
    deposit: amountOf(lines, PaymentLineKind.Deposit),
  };
}

/** Commission due sur le cumul net, moins celle déjà comptée : aucun arrondi ne s'accumule. */
const commissionDelta = (before: number, after: number, percent: number) =>
  percentOf(after, percent) - percentOf(before, percent);

function line(
  account: LedgerAccount,
  movement: LedgerMovement,
  amount: number,
  partyId: string | null,
  bookingId: string | null,
): LedgerLine {
  return { account, movement, amount, partyId, bookingId };
}

const nonZero = (lines: LedgerLine[]) => lines.filter((entry) => entry.amount !== 0);

/**
 * Frais d'encaissement supportés par le propriétaire, dans la limite de ce qui lui revient : une
 * location entièrement remboursée ne le met jamais en dette.
 */
export function chargePosting(
  parties: BookingParties,
  input: LinesPostingInput & { providerFee?: number },
): LedgerLine[] {
  const { subtotal, fee, deposit } = split(input.lines);
  const before = input.netSubtotalBefore;
  const commission = commissionDelta(before, before + subtotal, input.commissionPercent);
  const providerFee = input.providerFee ?? 0;
  const ownerFee = Math.min(providerFee, subtotal - commission);
  const { bookingId, ownerId, renterId } = parties;
  const A = LedgerAccount;
  const M = LedgerMovement;
  return checked(
    nonZero([
      line(A.PspClearing, M.RentalCollected, subtotal, null, bookingId),
      line(A.PspClearing, M.ServiceFeeCollected, fee, null, bookingId),
      line(A.PspClearing, M.DepositCollected, deposit, renterId, bookingId),
      line(A.OwnerPayable, M.OwnerEarning, -(subtotal - commission), ownerId, bookingId),
      line(A.PlatformCommission, M.PlatformCommission, -commission, null, bookingId),
      line(A.PlatformServiceFee, M.ServiceFeeCollected, -fee, null, bookingId),
      line(A.DepositEscrow, M.DepositCollected, -deposit, renterId, bookingId),
      line(A.PspClearing, M.ProviderFee, -providerFee, null, bookingId),
      line(A.OwnerPayable, M.ProviderFee, ownerFee, ownerId, bookingId),
      line(A.ProviderFees, M.ProviderFee, providerFee - ownerFee, null, bookingId),
    ]),
  );
}

export function refundPosting(
  parties: BookingParties,
  input: LinesPostingInput & { ownerProviderFee?: number },
): LedgerLine[] {
  const { subtotal, fee, deposit } = split(input.lines);
  const before = input.netSubtotalBefore;
  if (subtotal > before) {
    throw new PaymentRuleError('REFUND_EXCEEDS_COLLECTED', { amount: subtotal, available: before });
  }
  const commission = -commissionDelta(before, before - subtotal, input.commissionPercent);
  const after = before - subtotal;
  const ownerKeeps = after - percentOf(after, input.commissionPercent);
  const feeTakenOver = Math.max(0, (input.ownerProviderFee ?? 0) - ownerKeeps);
  const { bookingId, ownerId, renterId } = parties;
  const A = LedgerAccount;
  const M = LedgerMovement;
  return checked(
    nonZero([
      line(A.OwnerPayable, M.OwnerEarning, subtotal - commission, ownerId, bookingId),
      line(A.PlatformCommission, M.PlatformCommission, commission, null, bookingId),
      line(A.PlatformServiceFee, M.Refund, fee, null, bookingId),
      line(A.PspClearing, M.Refund, -(subtotal + fee), renterId, bookingId),
      line(A.DepositEscrow, M.DepositReleased, deposit, renterId, bookingId),
      line(A.PspClearing, M.DepositReleased, -deposit, renterId, bookingId),
      line(A.OwnerPayable, M.ProviderFee, -feeTakenOver, ownerId, bookingId),
      line(A.ProviderFees, M.ProviderFee, feeTakenOver, null, bookingId),
    ]),
  );
}

export function depositSettlementPosting(
  parties: BookingParties,
  input: { depositAmount: number; retainedAmount: number },
): LedgerLine[] {
  const { depositAmount, retainedAmount } = input;
  if (!Number.isInteger(retainedAmount) || retainedAmount < 0 || retainedAmount > depositAmount) {
    throw new PaymentRuleError('DEPOSIT_RETENTION_INVALID', { depositAmount, retainedAmount });
  }
  const released = depositAmount - retainedAmount;
  const { bookingId, ownerId, renterId } = parties;
  const A = LedgerAccount;
  const M = LedgerMovement;
  return checked(
    nonZero([
      line(A.DepositEscrow, M.DepositReleased, released, renterId, bookingId),
      line(A.PspClearing, M.DepositReleased, -released, renterId, bookingId),
      line(A.DepositEscrow, M.DepositRetained, retainedAmount, renterId, bookingId),
      line(A.OwnerPayable, M.DepositRetained, -retainedAmount, ownerId, bookingId),
    ]),
  );
}

export type PayoutStage = 'INITIATED' | 'SUCCEEDED' | 'FAILED';

export function payoutPosting(
  stage: PayoutStage,
  ownerId: string,
  items: { bookingId: string; amount: number }[],
): LedgerLine[] {
  const total = items.reduce((sum, item) => sum + item.amount, 0);
  const A = LedgerAccount;
  const M = LedgerMovement;
  if (stage === 'SUCCEEDED') {
    return checked([
      line(A.PayoutsInTransit, M.Payout, total, ownerId, null),
      line(A.PspClearing, M.Payout, -total, ownerId, null),
    ]);
  }
  const sign = stage === 'INITIATED' ? 1 : -1;
  const movement = stage === 'INITIATED' ? M.Payout : M.PayoutReversed;
  return checked(
    nonZero([
      ...items.map((item) =>
        line(A.OwnerPayable, movement, sign * item.amount, ownerId, item.bookingId),
      ),
      line(A.PayoutsInTransit, movement, -sign * total, ownerId, null),
    ]),
  );
}

/** `amount` : ce qui s'ajoute à la dette de l'entreprise (négatif : ce qui en sort). */
export function companyPosting(
  movement: LedgerMovement,
  companyId: string,
  amount: number,
  bookingId: string | null,
): LedgerLine[] {
  return checked([
    line(LedgerAccount.CompanyReceivable, movement, amount, companyId, bookingId),
    line(LedgerAccount.PspClearing, movement, -amount, null, bookingId),
  ]);
}

type Entry = Pick<LedgerLine, 'account' | 'movement' | 'amount'>;

/** Solde créditeur en positif, sans zéro négatif. */
const negate = (amount: number) => 0 - amount;

/** Location et options encaissées, nettes des remboursements : base de la commission. */
export function netSubtotal(entries: Entry[]): number {
  return negate(
    entries
      .filter(
        (entry) =>
          (entry.account === LedgerAccount.OwnerPayable &&
            entry.movement === LedgerMovement.OwnerEarning) ||
          entry.account === LedgerAccount.PlatformCommission,
      )
      .reduce((sum, entry) => sum + entry.amount, 0),
  );
}

/** Frais du prestataire actuellement déduits du dû au propriétaire. */
export const ownerProviderFee = (entries: Entry[]): number =>
  total(entries, LedgerAccount.OwnerPayable, LedgerMovement.ProviderFee);

/** Dû au propriétaire non encore versé (positif : Wayicar doit ; négatif : dette). */
export function ownerBalance(entries: Entry[]): number {
  return negate(
    entries
      .filter((entry) => entry.account === LedgerAccount.OwnerPayable)
      .reduce((sum, entry) => sum + entry.amount, 0),
  );
}

export function assertBalanced(lines: LedgerLine[]): void {
  const total = lines.reduce((sum, entry) => sum + entry.amount, 0);
  if (total !== 0 || lines.some((entry) => !Number.isInteger(entry.amount))) {
    throw new PaymentRuleError('LEDGER_UNBALANCED', { total });
  }
}

function checked(lines: LedgerLine[]): LedgerLine[] {
  assertBalanced(lines);
  return lines;
}

const total = (entries: Entry[], account: LedgerAccount, ...movements: LedgerMovement[]) =>
  entries
    .filter(
      (entry) =>
        entry.account === account && (!movements.length || movements.includes(entry.movement)),
    )
    .reduce((sum, entry) => sum + entry.amount, 0);

/** Bilan d'une réservation : ce qui a réellement circulé, remboursements et versements compris. */
export function bookingFinancials(entries: Entry[]) {
  const A = LedgerAccount;
  const M = LedgerMovement;
  const collected = {
    rental: total(entries, A.PspClearing, M.RentalCollected),
    serviceFee: total(entries, A.PspClearing, M.ServiceFeeCollected),
    deposit: total(entries, A.PspClearing, M.DepositCollected),
  };
  const serviceFeeRefunded = total(entries, A.PlatformServiceFee, M.Refund);
  const refunded = {
    rental: negate(total(entries, A.PspClearing, M.Refund)) - serviceFeeRefunded,
    serviceFee: serviceFeeRefunded,
    deposit: negate(total(entries, A.PspClearing, M.DepositReleased)),
  };
  return {
    collected: { ...collected, total: collected.rental + collected.serviceFee + collected.deposit },
    refunded: { ...refunded, total: refunded.rental + refunded.serviceFee + refunded.deposit },
    deposit: {
      collected: collected.deposit,
      released: refunded.deposit,
      retained: total(entries, A.DepositEscrow, M.DepositRetained),
      held: negate(total(entries, A.DepositEscrow)),
    },
    platform: {
      commission: negate(total(entries, A.PlatformCommission)),
      serviceFee: negate(total(entries, A.PlatformServiceFee)),
      providerFee: total(entries, A.ProviderFees),
    },
    owner: {
      earned: negate(total(entries, A.OwnerPayable, M.OwnerEarning)),
      providerFee: ownerProviderFee(entries),
      depositRetained: negate(total(entries, A.OwnerPayable, M.DepositRetained)),
      paidOut: total(entries, A.OwnerPayable, M.Payout, M.PayoutReversed),
      balance: ownerBalance(entries),
    },
  };
}
