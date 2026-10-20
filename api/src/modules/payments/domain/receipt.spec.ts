import { receiptNumber, ReceiptType } from './receipt';

describe('receiptNumber : numérotation chronologique par série et par année (MFC-06G §6)', () => {
  it.each([
    [ReceiptType.PaymentReceipt, 2026, 1, 'RP-2026-000001'],
    [ReceiptType.RefundReceipt, 2026, 42, 'RR-2026-000042'],
    [ReceiptType.PayoutStatement, 2027, 1_234_567, 'JV-2027-1234567'],
  ])('%s n° %s/%s → %s', (type, year, sequence, expected) => {
    expect(receiptNumber(type, year, sequence)).toBe(expected);
  });
});
