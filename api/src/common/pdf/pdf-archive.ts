import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument, PDFHexString, PDFName, PDFString } from 'pdf-lib';

export interface PdfIdentity {
  title: string;
  created: Date;
  modified: Date;
  /** Langue du document (ISO 639-1). */
  language?: string;
}

const PRODUCER = 'Wayicar';
const PROFILE = 'sRGB IEC61966-2.1';

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Un PDF date à la seconde près : les deux jeux de métadonnées doivent dire la même chose. */
const toSecond = (date: Date) => new Date(Math.floor(date.getTime() / 1000) * 1000);
const xmpDate = (date: Date) => date.toISOString().replace('.000Z', 'Z');

const xmp = ({ title, created, modified }: PdfIdentity) =>
  `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
<pdfaid:part>2</pdfaid:part><pdfaid:conformance>B</pdfaid:conformance>
<dc:title><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(title)}</rdf:li></rdf:Alt></dc:title>
<xmp:CreatorTool>${PRODUCER}</xmp:CreatorTool><xmp:CreateDate>${xmpDate(created)}</xmp:CreateDate><xmp:ModifyDate>${xmpDate(modified)}</xmp:ModifyDate>
<pdf:Producer>${PRODUCER}</pdf:Producer>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;

/**
 * Métadonnées d'archivage PDF/A-2b (D-042) : XMP, profil de couleur et identifiant. Rien n'est
 * aléatoire : le même contenu donne les mêmes octets.
 */
export function identifyPdf(doc: PDFDocument, identity: PdfIdentity): void {
  const created = toSecond(identity.created);
  const modified = toSecond(identity.modified);
  const { title, language = 'fr' } = identity;
  doc.setTitle(title);
  doc.setLanguage(language);
  doc.setProducer(PRODUCER);
  doc.setCreator(PRODUCER);
  doc.setCreationDate(created);
  doc.setModificationDate(modified);
  writeXmp(doc, { title, created, modified });
  addColorProfile(doc);
  writeId(doc, title, created, modified);
}

/** Nouvelle version d'un PDF déjà archivable ; un document plus ancien garde ses métadonnées. */
export function touchPdf(doc: PDFDocument, modified: Date): void {
  const archival = doc.catalog.has(PDFName.of('OutputIntents'));
  const title = doc.getTitle();
  const created = doc.getCreationDate();
  doc.setModificationDate(toSecond(modified));
  if (!archival || !title || !created) return;
  writeXmp(doc, { title, created, modified: toSecond(modified) });
  writeId(doc, title, created, toSecond(modified));
}

function writeXmp(doc: PDFDocument, identity: PdfIdentity): void {
  const stream = doc.context.stream(Buffer.from(xmp(identity), 'utf8'), {
    Type: 'Metadata',
    Subtype: 'XML',
  });
  doc.catalog.set(PDFName.of('Metadata'), doc.context.register(stream));
}

let profile: Buffer | undefined;
const colorProfile = () =>
  (profile ??= readFileSync(join(__dirname, 'assets', 'sRGB-v2-micro.icc')));

function addColorProfile(doc: PDFDocument): void {
  const stream = doc.context.register(doc.context.flateStream(colorProfile(), { N: 3 }));
  const intent = doc.context.obj({
    Type: 'OutputIntent',
    S: 'GTS_PDFA1',
    OutputConditionIdentifier: PDFString.of(PROFILE),
    Info: PDFString.of(PROFILE),
    DestOutputProfile: stream,
  });
  doc.catalog.set(PDFName.of('OutputIntents'), doc.context.obj([doc.context.register(intent)]));
}

function writeId(doc: PDFDocument, title: string, created: Date, modified: Date): void {
  const id = (...parts: string[]) =>
    PDFHexString.of(createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 32));
  const origin = [title, created.toISOString()];
  doc.context.trailerInfo.ID = doc.context.obj([
    id(...origin),
    id(...origin, modified.toISOString()),
  ]);
}
