import { detectImageType } from './image-type';

export interface ImageSize {
  width: number;
  height: number;
}

/** Marqueurs SOF des JPEG (hors DHT, JPG, DAC) : la hauteur et la largeur suivent la précision. */
const isStartOfFrame = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

function jpegSize(buffer: Buffer): ImageSize | null {
  let offset = 2;
  while (offset + 9 <= buffer.length) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (isStartOfFrame(marker)) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

function webpSize(buffer: Buffer): ImageSize | null {
  const chunk = buffer.toString('ascii', 12, 16);
  if (chunk === 'VP8X' && buffer.length >= 30) {
    return { width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 };
  }
  if (chunk === 'VP8 ' && buffer.length >= 30) {
    return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  }
  if (chunk === 'VP8L' && buffer.length >= 25) {
    const bits = buffer.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  return null;
}

/** Dimensions lues dans l'en-tête, sans décoder l'image. null si l'en-tête est illisible. */
export function imageSize(buffer: Buffer): ImageSize | null {
  switch (detectImageType(buffer)?.extension) {
    case 'png':
      return buffer.length >= 24
        ? { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
        : null;
    case 'jpg':
      return jpegSize(buffer);
    case 'webp':
      return webpSize(buffer);
    default:
      return null;
  }
}

/** Vidéo MP4 / MOV ISO : boîte « ftyp » en tête de fichier. */
export const isMp4 = (buffer: Buffer): boolean =>
  buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp';
