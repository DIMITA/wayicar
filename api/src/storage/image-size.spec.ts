import { imageSize, isMp4 } from './image-size';

const png = (width: number, height: number) => {
  const buffer = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buffer, 0);
  buffer.writeUInt32BE(13, 8);
  buffer.write('IHDR', 12, 'ascii');
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
};

const jpeg = (width: number, height: number) =>
  Buffer.from([
    0xff,
    0xd8,
    0xff,
    0xe0,
    0x00,
    0x04,
    0x00,
    0x00,
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    0x03,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
  ]);

const webpVp8x = (width: number, height: number) => {
  const buffer = Buffer.alloc(30);
  buffer.write('RIFF', 0, 'ascii');
  buffer.write('WEBP', 8, 'ascii');
  buffer.write('VP8X', 12, 'ascii');
  buffer.writeUIntLE(width - 1, 24, 3);
  buffer.writeUIntLE(height - 1, 27, 3);
  return buffer;
};

describe('Dimensions d’une image, lues dans l’en-tête', () => {
  it('PNG', () => expect(imageSize(png(1280, 960))).toEqual({ width: 1280, height: 960 }));
  it('JPEG', () => expect(imageSize(jpeg(4032, 3024))).toEqual({ width: 4032, height: 3024 }));
  it('WebP étendu', () =>
    expect(imageSize(webpVp8x(1600, 1200))).toEqual({ width: 1600, height: 1200 }));
  it('fichier tronqué ou inconnu : null', () => {
    expect(imageSize(Buffer.from([0xff, 0xd8, 0xff]))).toBeNull();
    expect(imageSize(Buffer.from('bonjour'))).toBeNull();
  });
});

describe('Vidéo MP4', () => {
  it('reconnue à sa boîte ftyp', () => {
    const mp4 = Buffer.alloc(16);
    mp4.writeUInt32BE(16, 0);
    mp4.write('ftypisom', 4, 'ascii');
    expect(isMp4(mp4)).toBe(true);
    expect(isMp4(png(10, 10))).toBe(false);
  });
});
