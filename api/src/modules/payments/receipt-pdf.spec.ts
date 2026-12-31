import { PDFDocument } from 'pdf-lib';
import { PaymentLineKind } from '../bookings/domain/booking-price';
import { ReceiptType } from './domain/receipt';
import { Receipt } from './entities/receipt.entity';
import { receiptContent, renderReceiptPdf } from './receipt-pdf';

const invoice = (overrides: Partial<Receipt> = {}): Receipt => ({
  id: 'id',
  number: 'FA-2026-000001',
  type: ReceiptType.ClientInvoice,
  userId: 'user',
  bookingId: 'booking',
  sourceId: 'source',
  amount: 70_000,
  currency: 'XOF',
  issuedAt: new Date('2026-10-20T10:00:00Z'),
  details: {
    bookingReference: 'WC-7K3M9QXA',
    lines: [{ kind: PaymentLineKind.Rental, amount: 70_000 }],
    method: null,
    operator: null,
    phoneMasked: null,
    providerReference: null,
    recipient: { name: 'Awa Koné' },
  },
  ...overrides,
});

describe('PDF des reçus et factures (MFC-06G)', () => {
  it('reprend le numéro, le destinataire, les lignes et le total', () => {
    const { title, facts, amounts } = receiptContent(invoice());
    expect(title).toBe('Facture');
    expect(facts).toEqual([
      ['Numéro', 'FA-2026-000001'],
      ['Date', '20 octobre 2026'],
      ['Destinataire', 'Awa Koné'],
      ['Réservation', 'WC-7K3M9QXA'],
    ]);
    expect(amounts.map(([label]) => label)).toEqual(['Location', 'Total']);
  });

  it('un avoir cite la facture d’origine et son motif', () => {
    const base = invoice();
    const { title, facts } = receiptContent({
      ...base,
      type: ReceiptType.ClientCreditNote,
      details: { ...base.details, references: ['FA-2026-000001'], reason: 'Nom erroné' },
    });
    expect(title).toBe('Avoir');
    expect(facts).toContainEqual(['Facture d’origine', 'FA-2026-000001']);
    expect(facts).toContainEqual(['Motif', 'Nom erroné']);
  });

  it('même document, mêmes octets', async () => {
    const [a, b] = await Promise.all([renderReceiptPdf(invoice()), renderReceiptPdf(invoice())]);
    expect(a.equals(b)).toBe(true);
    expect((await PDFDocument.load(a)).getPageCount()).toBe(1);
  });
});
