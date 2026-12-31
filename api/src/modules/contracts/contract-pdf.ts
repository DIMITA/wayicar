import { PDFDocument } from 'pdf-lib';
import { identifyPdf, touchPdf } from '../../common/pdf/pdf-archive';
import { drawPdfFooter, embedPdfFonts, PdfWriter } from '../../common/pdf/pdf-writer';
import { ContractLanguage, contractWording } from './domain/contract-wording';
import type { TemplateSection } from './domain/contract-template';

export interface ContractPdfInput {
  title: string;
  number: string;
  version: number;
  language: ContractLanguage;
  generatedAt: Date;
  sections: TemplateSection[];
}

export interface SignatureCertificate {
  language: ContractLanguage;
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
  identifyPdf(doc, {
    title: input.title,
    created: input.generatedAt,
    modified: input.generatedAt,
    language: input.language,
  });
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
  touchPdf(doc, certificate.sealedAt);
  const fonts = await embedPdfFonts(doc);
  const writer = new PdfWriter(doc, fonts);
  const wording = contractWording(certificate.language).certificate;
  writer.heading(wording.title, 14);
  writer.paragraph(wording.method);
  writer.gap();
  writer.paragraph(wording.fingerprint(certificate.documentSha256));
  writer.paragraph(wording.sealed(certificate.sealedAt.toISOString()));
  writer.gap();
  for (const line of certificate.lines) writer.paragraph(line);
  return Buffer.from(await doc.save());
}
