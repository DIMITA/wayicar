/** Documents émis automatiquement (MFC-06G §4). */
export enum ReceiptType {
  PaymentReceipt = 'PAYMENT_RECEIPT',
  RefundReceipt = 'REFUND_RECEIPT',
  PayoutStatement = 'PAYOUT_STATEMENT',
  TopUpReceipt = 'TOP_UP_RECEIPT',
  WithdrawalReceipt = 'WITHDRAWAL_RECEIPT',
  /** Facture client : location, options et frais de service, hors caution. */
  ClientInvoice = 'CLIENT_INVOICE',
  ClientCreditNote = 'CLIENT_CREDIT_NOTE',
  /** Facture propriétaire : commission de Wayicar. */
  CommissionInvoice = 'COMMISSION_INVOICE',
  CommissionCreditNote = 'COMMISSION_CREDIT_NOTE',
}

/** Facture et avoir qui la corrige : un document émis ne se modifie jamais. */
export const CREDIT_NOTE_OF = {
  [ReceiptType.ClientInvoice]: ReceiptType.ClientCreditNote,
  [ReceiptType.CommissionInvoice]: ReceiptType.CommissionCreditNote,
} as const;
export type InvoiceType = keyof typeof CREDIT_NOTE_OF;

export const isInvoice = (type: ReceiptType): type is InvoiceType => type in CREDIT_NOTE_OF;

export const INVOICE_DOCUMENTS = [
  ReceiptType.ClientInvoice,
  ReceiptType.ClientCreditNote,
  ReceiptType.CommissionInvoice,
  ReceiptType.CommissionCreditNote,
];

/** MFC-06G §7. « En génération » n'existe pas : le document est créé avec l'opération. */
export enum ReceiptStatus {
  Available = 'AVAILABLE',
  Sent = 'SENT',
  Cancelled = 'CANCELLED',
}

const SERIES: Record<ReceiptType, string> = {
  [ReceiptType.PaymentReceipt]: 'RP',
  [ReceiptType.RefundReceipt]: 'RR',
  [ReceiptType.PayoutStatement]: 'JV',
  [ReceiptType.TopUpReceipt]: 'RW',
  [ReceiptType.WithdrawalReceipt]: 'JR',
  [ReceiptType.ClientInvoice]: 'FA',
  [ReceiptType.ClientCreditNote]: 'AV',
  [ReceiptType.CommissionInvoice]: 'FC',
  [ReceiptType.CommissionCreditNote]: 'AC',
};

export const receiptSeries = (type: ReceiptType) => SERIES[type];

/** Numéro unique et chronologique : série, année, rang sur 6 chiffres au moins. */
export function receiptNumber(type: ReceiptType, year: number, sequence: number): string {
  return `${SERIES[type]}-${year}-${String(sequence).padStart(6, '0')}`;
}
