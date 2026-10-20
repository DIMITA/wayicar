import { PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from 'pdf-lib';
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

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 56;
const WIDTH = A4[0] - 2 * MARGIN;
const BODY_SIZE = 10;
const LINE_HEIGHT = 14;
const INK = rgb(0.1, 0.1, 0.12);
const MUTED = rgb(0.4, 0.4, 0.45);

/** Remplacements des caractères absents des polices standard (encodage WinAnsi). */
const SUBSTITUTES: Record<string, string> = {
  '→': '->',
  ' ': ' ',
  ' ': ' ',
  '\t': ' ',
};

interface Fonts {
  regular: PDFFont;
  bold: PDFFont;
}

/** Mise en page ligne à ligne, avec saut de page automatique. */
class Writer {
  private page: PDFPage;
  private y = 0;

  constructor(
    private readonly doc: PDFDocument,
    private readonly fonts: Fonts,
  ) {
    this.page = this.newPage();
  }

  heading(text: string, size: number): void {
    this.paragraph(text, this.fonts.bold, size, INK);
    this.y -= 4;
  }

  paragraph(text: string, font = this.fonts.regular, size = BODY_SIZE, color = INK): void {
    for (const line of text.split('\n')) {
      for (const wrapped of wrap(clean(line, font), font, size)) {
        if (this.y < MARGIN + LINE_HEIGHT) this.page = this.newPage();
        this.page.drawText(wrapped, { x: MARGIN, y: this.y, size, font, color });
        this.y -= Math.max(LINE_HEIGHT, size + 4);
      }
    }
  }

  muted(text: string): void {
    this.paragraph(text, this.fonts.regular, 8.5, MUTED);
  }

  gap(points = 8): void {
    this.y -= points;
  }

  private newPage(): PDFPage {
    const page = this.doc.addPage(A4);
    this.y = A4[1] - MARGIN;
    return page;
  }
}

function clean(text: string, font: PDFFont): string {
  const supported = new Set(font.getCharacterSet());
  const substituted = [...text].map((char) => SUBSTITUTES[char] ?? char).join('');
  return [...substituted]
    .map((char) => (supported.has(char.codePointAt(0)!) ? char : '?'))
    .join('');
}

function wrap(text: string, font: PDFFont, size: number): string[] {
  const fits = (line: string) => font.widthOfTextAtSize(line, size) <= WIDTH;
  const lines: string[] = [];
  let current = '';
  for (const word of text.split(' ')) {
    const candidate = current ? `${current} ${word}` : word;
    if (fits(candidate)) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = word;
    while (!fits(current)) {
      let cut = current.length - 1;
      while (cut > 1 && !fits(current.slice(0, cut))) cut -= 1;
      lines.push(current.slice(0, cut));
      current = current.slice(cut);
    }
  }
  lines.push(current);
  return lines;
}

async function embedFonts(doc: PDFDocument): Promise<Fonts> {
  return {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
}

function footer(doc: PDFDocument, font: PDFFont, label: string): void {
  const pages = doc.getPages();
  pages.forEach((page, index) => {
    page.drawText(clean(`${label} · page ${index + 1}/${pages.length}`, font), {
      x: MARGIN,
      y: MARGIN / 2,
      size: 8,
      font,
      color: MUTED,
    });
  });
}

/**
 * Rendu reproductible : métadonnées fixées à la date de génération, aucune donnée aléatoire. Le
 * même contenu figé produit donc les mêmes octets et la même empreinte.
 */
export async function renderContractPdf(input: ContractPdfInput): Promise<Buffer> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  setMetadata(doc, input.title, input.generatedAt, input.generatedAt);
  const fonts = await embedFonts(doc);
  const writer = new Writer(doc, fonts);
  writer.heading(input.title, 15);
  writer.muted(`Wayicar · ${input.number} · version ${input.version}`);
  writer.gap(10);
  for (const section of input.sections) {
    writer.heading(section.title, 11);
    writer.paragraph(section.body);
    writer.gap();
  }
  footer(doc, fonts.regular, `${input.number} · version ${input.version}`);
  return Buffer.from(await doc.save());
}

/** Document signé : le document présenté, suivi d'un certificat de signature (MFC-07G §5.7). */
export async function sealContractPdf(
  original: Buffer,
  certificate: SignatureCertificate,
): Promise<Buffer> {
  const doc = await PDFDocument.load(original, { updateMetadata: false });
  doc.setModificationDate(certificate.sealedAt);
  const fonts = await embedFonts(doc);
  const writer = new Writer(doc, fonts);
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

function setMetadata(doc: PDFDocument, title: string, created: Date, modified: Date): void {
  doc.setTitle(title);
  doc.setLanguage('fr-FR');
  doc.setProducer('Wayicar');
  doc.setCreator('Wayicar');
  doc.setCreationDate(created);
  doc.setModificationDate(modified);
}
