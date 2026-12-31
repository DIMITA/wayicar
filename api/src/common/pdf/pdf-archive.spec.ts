import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { identifyPdf, touchPdf } from './pdf-archive';
import { embedPdfFonts, PdfWriter } from './pdf-writer';

const created = new Date('2026-10-30T10:15:00.123Z');
const later = new Date('2026-10-31T08:00:00Z');

async function sample(title = 'Reçu <1> & « test »'): Promise<Buffer> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  identifyPdf(doc, { title, created, modified: created });
  const fonts = await embedPdfFonts(doc);
  const writer = new PdfWriter(doc, fonts);
  writer.heading('Titre', 14);
  writer.paragraph('Du 02/11 → 04/11 : 175\u202f000 FCFA, « Awa Koné » — œuvre 🚗');
  return Buffer.from(await doc.save());
}

const xmpOf = (doc: PDFDocument) => {
  const stream = doc.context.lookup(doc.catalog.get(PDFName.of('Metadata'))) as PDFRawStream;
  return Buffer.from(stream.getContents()).toString('utf8');
};

describe('Archivage PDF/A-2b (D-042)', () => {
  it('annonce sa conformité avec les mêmes métadonnées des deux côtés', async () => {
    const doc = await PDFDocument.load(await sample(), { updateMetadata: false });
    const xmp = xmpOf(doc);
    expect(xmp).toContain('<pdfaid:part>2</pdfaid:part>');
    expect(xmp).toContain('Reçu &lt;1&gt; &amp; « test »');
    expect(xmp).toContain('<xmp:CreateDate>2026-10-30T10:15:00Z</xmp:CreateDate>');
    expect(doc.getCreationDate()?.toISOString()).toBe('2026-10-30T10:15:00.000Z');
    expect(doc.catalog.has(PDFName.of('OutputIntents'))).toBe(true);
    expect(doc.context.trailerInfo.ID).toBeDefined();
  });

  it('incorpore ses polices', async () => {
    const raw = await PDFDocument.load(await sample());
    const fontFiles = raw.context
      .enumerateIndirectObjects()
      .filter(([, object]) => object.toString().includes('/FontFile2'));
    expect(fontFiles).toHaveLength(2);
  });

  it('est reproductible', async () => {
    expect((await sample()).equals(await sample())).toBe(true);
  });

  it('suit une nouvelle version, sans rien promettre pour un document plus ancien', async () => {
    const doc = await PDFDocument.load(await sample(), { updateMetadata: false });
    touchPdf(doc, later);
    expect(xmpOf(doc)).toContain('<xmp:ModifyDate>2026-10-31T08:00:00Z</xmp:ModifyDate>');
    expect(xmpOf(doc)).toContain('<xmp:CreateDate>2026-10-30T10:15:00Z</xmp:CreateDate>');

    const older = await PDFDocument.create();
    touchPdf(older, later);
    expect(older.catalog.has(PDFName.of('Metadata'))).toBe(false);
    expect(older.getModificationDate()).toEqual(later);
  });
});
