export interface ImageType {
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
  extension: 'jpg' | 'png' | 'webp';
}

const startsWith = (buffer: Buffer, signature: number[], offset = 0) =>
  buffer.length >= offset + signature.length &&
  signature.every((byte, i) => buffer[offset + i] === byte);

const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

export const IMAGE_MIME_TYPES: readonly ImageType['mime'][] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export function detectImageType(buffer: Buffer): ImageType | null {
  if (startsWith(buffer, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', extension: 'jpg' };
  if (startsWith(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return { mime: 'image/png', extension: 'png' };
  if (startsWith(buffer, ascii('RIFF')) && startsWith(buffer, ascii('WEBP'), 8)) {
    return { mime: 'image/webp', extension: 'webp' };
  }
  return null;
}

export interface DocumentFileType {
  mime: ImageType['mime'] | 'application/pdf';
  extension: ImageType['extension'] | 'pdf';
}

export const DOCUMENT_MIME_TYPES: readonly DocumentFileType['mime'][] = [
  ...IMAGE_MIME_TYPES,
  'application/pdf',
];

/** Pièces justificatives : images ou PDF, reconnus par leur signature et non par leur extension. */
export function detectDocumentType(buffer: Buffer): DocumentFileType | null {
  if (startsWith(buffer, ascii('%PDF-'))) return { mime: 'application/pdf', extension: 'pdf' };
  return detectImageType(buffer);
}
