import fontkit from '@pdf-lib/fontkit';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument, PDFFont, PDFPage, rgb } from 'pdf-lib';

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 56;
const WIDTH = A4[0] - 2 * MARGIN;
const BODY_SIZE = 10;
const LINE_HEIGHT = 14;
const INK = rgb(0.1, 0.1, 0.12);
const MUTED = rgb(0.4, 0.4, 0.45);

/** Remplacements des caractères absents de la police incorporée. */
const SUBSTITUTES: Record<string, string> = {
  '→': '->',
  ' ': ' ',
  ' ': ' ',
  '\t': ' ',
};

export interface PdfFonts {
  regular: PDFFont;
  bold: PDFFont;
}

/** Mise en page ligne à ligne, avec saut de page automatique. */
export class PdfWriter {
  private page: PDFPage;
  private y = 0;

  constructor(
    private readonly doc: PDFDocument,
    private readonly fonts: PdfFonts,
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

  /** Libellé à gauche, valeur alignée à droite. */
  row(label: string, value: string, bold = false): void {
    if (this.y < MARGIN + LINE_HEIGHT) this.page = this.newPage();
    const font = bold ? this.fonts.bold : this.fonts.regular;
    const text = clean(value, font);
    const x = A4[0] - MARGIN - font.widthOfTextAtSize(text, BODY_SIZE);
    this.page.drawText(text, { x, y: this.y, size: BODY_SIZE, font, color: INK });
    this.paragraph(label, font);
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

const characterSets = new WeakMap<PDFFont, Set<number>>();

function charactersOf(font: PDFFont): Set<number> {
  const known = characterSets.get(font) ?? new Set(font.getCharacterSet());
  characterSets.set(font, known);
  return known;
}

function clean(text: string, font: PDFFont): string {
  const supported = charactersOf(font);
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

const fontFiles = new Map<string, Buffer>();

function fontFile(name: string): Buffer {
  const content = fontFiles.get(name) ?? readFileSync(join(__dirname, 'assets', name));
  fontFiles.set(name, content);
  return content;
}

/** Polices incorporées (sous-ensemble) : le document se lit à l'identique partout (PDF/A). */
export async function embedPdfFonts(doc: PDFDocument): Promise<PdfFonts> {
  doc.registerFontkit(fontkit);
  return {
    regular: await doc.embedFont(fontFile('Poppins-Regular.ttf'), { subset: true }),
    bold: await doc.embedFont(fontFile('Poppins-Bold.ttf'), { subset: true }),
  };
}

export function drawPdfFooter(doc: PDFDocument, font: PDFFont, label: string): void {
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
