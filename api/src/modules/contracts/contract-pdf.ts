import { PDFDocument } from 'pdf-lib';
import {
  drawPdfFooter,
  embedPdfFonts,
  PdfWriter,
  setPdfMetadata,
} from '../../common/pdf/pdf-writer';
import type { TemplateSection } from './domain/contract-template';

export interface ContractPdfInput {
  title: string;
  number: string;
  version: number;
  generatedAt: Date;
  sections: TemplateSection[];
}

export interface SignatureCertificate {
  sealedAt: Date;
  /** Empreinte du document présenté aux signataires. */
  documentSha256: string;
  lines: string[];
}

/**
 * Rendu reproductible : métadonnées fixées à la date de génération, aucune donnée aléatoire. Le
 * même contenu figé produit donc les mêmes octets et la même empreinte.
 */
export async function renderContractPdf(input: ContractPdfInput): Promise<Buffer> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  setPdfMetadata(doc, input.title, input.generatedAt, input.generatedAt);
  const fonts = await embedPdfFonts(doc);
  const writer = new PdfWriter(doc, fonts);
  writer.heading(input.title, 15);
  writer.muted(`Wayicar · ${input.number} · version ${input.version}`);
  writer.gap(10);
  for (const section of input.sections) {
    writer.heading(section.title, 11);
    writer.paragraph(section.body);
    writer.gap();
  }
  drawPdfFooter(doc, fonts.regular, `${input.number} · version ${input.version}`);
  return Buffer.from(await doc.save());
}

/** Document signé : le document présenté, suivi d'un certificat de signature (MFC-07G §5.7). */
export async function sealContractPdf(
  original: Buffer,
  certificate: SignatureCertificate,
): Promise<Buffer> {
  const doc = await PDFDocument.load(original, { updateMetadata: false });
  doc.setModificationDate(certificate.sealedAt);
  const fonts = await embedPdfFonts(doc);
  const writer = new PdfWriter(doc, fonts);
  writer.heading('Certificat de signature électronique', 14);
  writer.paragraph(
    'Signature électronique simple : consentement explicite de chaque partie, authentifiée par son compte Wayicar et un code à usage unique, horodatage par le serveur Wayicar.',
  );
  writer.gap();
  writer.paragraph(`Empreinte SHA-256 du document signé : ${certificate.documentSha256}`);
  writer.paragraph(`Scellé le ${certificate.sealedAt.toISOString()} (UTC).`);
  writer.gap();
  for (const line of certificate.lines) writer.paragraph(line);
  return Buffer.from(await doc.save());
}
