import { PDFDocument } from 'pdf-lib';
import { formatXof } from '../../common/money/xof';
import { identifyPdf } from '../../common/pdf/pdf-archive';
import { drawPdfFooter, embedPdfFonts, PdfWriter } from '../../common/pdf/pdf-writer';
import { PaymentLineKind } from '../bookings/domain/booking-price';
import { ReceiptType } from './domain/receipt';
import { Receipt } from './entities/receipt.entity';

type Row = [label: string, value: string];

const TITLES: Record<ReceiptType, string> = {
  [ReceiptType.PaymentReceipt]: 'Reçu de paiement',
  [ReceiptType.RefundReceipt]: 'Reçu de remboursement',
  [ReceiptType.PayoutStatement]: 'Justificatif de versement',
  [ReceiptType.TopUpReceipt]: 'Reçu de rechargement',
  [ReceiptType.WithdrawalReceipt]: 'Justificatif de retrait',
  [ReceiptType.ClientInvoice]: 'Facture',
  [ReceiptType.ClientCreditNote]: 'Avoir',
  [ReceiptType.CommissionInvoice]: 'Facture de commission',
  [ReceiptType.CommissionCreditNote]: 'Avoir sur commission',
};

const LINES: Record<PaymentLineKind, string> = {
  [PaymentLineKind.Rental]: 'Location',
  [PaymentLineKind.Options]: 'Options',
  [PaymentLineKind.ServiceFee]: 'Frais de service',
  [PaymentLineKind.Deposit]: 'Caution',
};

const METHODS: Record<string, string> = {
  MOBILE_MONEY: 'Mobile Money',
  CARD: 'Carte bancaire',
  BANK_TRANSFER: 'Virement bancaire',
  WALLET: 'Wallet Wayicar',
  COMPANY: 'Facturé à l’entreprise',
};

const formatDay = (date: Date) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(date);

export const receiptTitle = (type: ReceiptType) => TITLES[type];

export function receiptContent({ number, type, issuedAt, amount, details }: Receipt) {
  const facts: [string, string | null | undefined][] = [
    ['Numéro', number],
    ['Date', formatDay(issuedAt)],
    ['Destinataire', details.recipient?.name],
    ['Réservation', details.bookingReference],
    ['Facture d’origine', details.references?.join(', ')],
    ['Motif', details.reason],
    ['Moyen de paiement', details.method && (METHODS[details.method] ?? details.method)],
    ['Compte', [details.operator, details.phoneMasked].filter(Boolean).join(' · ')],
    ['Référence', details.providerReference],
  ];
  const lines = details.lines.map((line): Row => [LINES[line.kind], formatXof(line.amount)]);
  return {
    title: TITLES[type],
    facts: facts.filter((fact): fact is Row => Boolean(fact[1])),
    amounts: [...lines, ['Total', formatXof(amount)] as Row],
  };
}

/** Rendu reproductible : le document est figé, son PDF aussi. Il n'est donc pas stocké. */
export async function renderReceiptPdf(receipt: Receipt): Promise<Buffer> {
  const { title, facts, amounts } = receiptContent(receipt);
  const doc = await PDFDocument.create({ updateMetadata: false });
  identifyPdf(doc, {
    title: `${title} ${receipt.number}`,
    created: receipt.issuedAt,
    modified: receipt.issuedAt,
  });
  const fonts = await embedPdfFonts(doc);
  const writer = new PdfWriter(doc, fonts);
  writer.heading(title, 18);
  writer.muted('Émis par Wayicar');
  writer.gap(12);
  for (const [label, value] of facts) writer.paragraph(`${label} : ${value}`);
  writer.gap(12);
  amounts.forEach(([label, value], index) =>
    writer.row(label, value, index === amounts.length - 1),
  );
  drawPdfFooter(doc, fonts.regular, `Wayicar · ${receipt.number}`);
  return Buffer.from(await doc.save());
}
