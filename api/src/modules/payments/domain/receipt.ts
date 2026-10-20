/** Justificatifs émis automatiquement (MFC-06G §4). Factures : voir docs/api/MFC-06.md. */
export enum ReceiptType {
  PaymentReceipt = 'PAYMENT_RECEIPT',
  RefundReceipt = 'REFUND_RECEIPT',
  PayoutStatement = 'PAYOUT_STATEMENT',
}

const SERIES: Record<ReceiptType, string> = {
  [ReceiptType.PaymentReceipt]: 'RP',
  [ReceiptType.RefundReceipt]: 'RR',
  [ReceiptType.PayoutStatement]: 'JV',
};

export const receiptSeries = (type: ReceiptType) => SERIES[type];

/** Numéro unique et chronologique : série, année, rang sur 6 chiffres au moins. */
export function receiptNumber(type: ReceiptType, year: number, sequence: number): string {
  return `${SERIES[type]}-${year}-${String(sequence).padStart(6, '0')}`;
}
