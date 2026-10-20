import { BookingRuleError } from './booking-rule-error';

/** Montants en XOF entiers. Taxes : aucune configurée (MFC-05A §4), à ajouter avec MFC-16. */
export interface BookingPriceInput {
  /** Devis du moteur tarifaire MFC-03E : location après remises, options comprises. */
  quote: { totalAmount: number; optionsAmount: number };
  /** Caution du véhicule (D-001), encaissée avec la location. */
  depositAmount: number;
  /** Commission prélevée sur la part du propriétaire, figée à la réservation (RG-PAY-03). */
  commissionPercent: number;
  /** Frais de service payés par le locataire, figés à la réservation. */
  renterServiceFeePercent: number;
}

export interface BookingPrice {
  currency: 'XOF';
  rentalAmount: number;
  optionsAmount: number;
  /** Location + options : base de la commission et des remboursements. */
  subtotal: number;
  renterServiceFeePercent: number;
  serviceFeeAmount: number;
  depositAmount: number;
  /** Montant demandé au locataire : sous-total + frais + caution. */
  totalAmount: number;
  commissionPercent: number;
  commissionAmount: number;
  ownerPayoutAmount: number;
}

export enum PaymentLineKind {
  Rental = 'RENTAL',
  Options = 'OPTIONS',
  ServiceFee = 'SERVICE_FEE',
  Deposit = 'DEPOSIT',
}

export interface PaymentLine {
  kind: PaymentLineKind;
  amount: number;
}

export const percentOf = (amount: number, percent: number) => Math.round((amount * percent) / 100);

const validPercent = (value: number) => Number.isFinite(value) && value >= 0 && value <= 100;

export function bookingPrice(input: BookingPriceInput): BookingPrice {
  const { quote, depositAmount, commissionPercent, renterServiceFeePercent } = input;
  if (
    !validPercent(commissionPercent) ||
    !validPercent(renterServiceFeePercent) ||
    !Number.isInteger(depositAmount) ||
    depositAmount < 0
  ) {
    throw new BookingRuleError('BOOKING_PRICING_CONFIG_INVALID', {
      commissionPercent,
      renterServiceFeePercent,
      depositAmount,
    });
  }
  const subtotal = quote.totalAmount;
  const serviceFeeAmount = percentOf(subtotal, renterServiceFeePercent);
  const commissionAmount = percentOf(subtotal, commissionPercent);
  return {
    currency: 'XOF',
    rentalAmount: subtotal - quote.optionsAmount,
    optionsAmount: quote.optionsAmount,
    subtotal,
    renterServiceFeePercent,
    serviceFeeAmount,
    depositAmount,
    totalAmount: subtotal + serviceFeeAmount + depositAmount,
    commissionPercent,
    commissionAmount,
    ownerPayoutAmount: subtotal - commissionAmount,
  };
}

/** Lignes séparées de la demande de paiement (MFC-06A §4). La location figure toujours. */
export function paymentLines(price: BookingPrice): PaymentLine[] {
  const lines: PaymentLine[] = [
    { kind: PaymentLineKind.Rental, amount: price.rentalAmount },
    { kind: PaymentLineKind.Options, amount: price.optionsAmount },
    { kind: PaymentLineKind.ServiceFee, amount: price.serviceFeeAmount },
    { kind: PaymentLineKind.Deposit, amount: price.depositAmount },
  ];
  return lines.filter((line) => line.kind === PaymentLineKind.Rental || line.amount > 0);
}
