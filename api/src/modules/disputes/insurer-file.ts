import { PDFDocument } from 'pdf-lib';
import { formatXof } from '../../common/money/xof';
import { identifyPdf } from '../../common/pdf/pdf-archive';
import { drawPdfFooter, embedPdfFonts, PdfWriter } from '../../common/pdf/pdf-writer';

export interface InsurerSummary {
  reference: string;
  bookingReference: string;
  generatedAt: Date;
  openedAt: Date;
  description: string;
  claimedAmount: number | null;
  vehicle: string;
  plateNumber: string;
  period: string;
  owner: string;
  renter: string;
  contractNumber: string | null;
  attachments: { name: string; label: string; sha256: string }[];
}

/** Page de garde du dossier remis à l'assureur : les faits, et la liste des pièces jointes. */
export async function renderInsurerSummary(summary: InsurerSummary): Promise<Buffer> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const title = `Dossier de sinistre ${summary.reference}`;
  identifyPdf(doc, { title, created: summary.generatedAt, modified: summary.generatedAt });
  const fonts = await embedPdfFonts(doc);
  const writer = new PdfWriter(doc, fonts);
  writer.heading(title, 16);
  writer.muted(`Établi par Wayicar le ${summary.generatedAt.toISOString().slice(0, 10)}`);
  writer.gap();
  const facts: [string, string | null][] = [
    ['Réservation', summary.bookingReference],
    ['Contrat de location', summary.contractNumber],
    ['Véhicule', summary.vehicle],
    ['Immatriculation', summary.plateNumber],
    ['Période', summary.period],
    ['Propriétaire', summary.owner],
    ['Locataire', summary.renter],
    ['Litige ouvert le', summary.openedAt.toISOString().slice(0, 10)],
    ['Montant réclamé', summary.claimedAmount === null ? null : formatXof(summary.claimedAmount)],
  ];
  for (const [label, value] of facts) if (value) writer.paragraph(`${label} : ${value}`);
  writer.gap();
  writer.heading('Faits déclarés', 11);
  writer.paragraph(summary.description);
  writer.gap();
  writer.heading('Pièces jointes', 11);
  if (!summary.attachments.length) writer.paragraph('Aucune pièce.');
  for (const { name, label, sha256 } of summary.attachments) {
    writer.paragraph(`${name} : ${label}`);
    writer.muted(`SHA-256 ${sha256}`);
  }
  drawPdfFooter(doc, fonts.regular, `Wayicar · ${summary.reference}`);
  return Buffer.from(await doc.save());
}
