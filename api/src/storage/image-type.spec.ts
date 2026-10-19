import { detectDocumentType, detectImageType } from './image-type';

const bytes = (...values: number[]) => Buffer.from(values);

describe('detectImageType', () => {
  it('reconnaît un JPEG', () => {
    expect(detectImageType(bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0))).toEqual({
      mime: 'image/jpeg',
      extension: 'jpg',
    });
  });

  it('reconnaît un PNG', () => {
    expect(detectImageType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toEqual({
      mime: 'image/png',
      extension: 'png',
    });
  });

  it('reconnaît un WebP', () => {
    const webp = Buffer.concat([Buffer.from('RIFF'), bytes(0, 0, 0, 0), Buffer.from('WEBP')]);
    expect(detectImageType(webp)).toEqual({
      mime: 'image/webp',
      extension: 'webp',
    });
  });

  it("refuse un fichier dont seule l'extension est une image", () => {
    expect(detectImageType(Buffer.from('<?php echo 1; ?>'))).toBeNull();
  });

  it('refuse un fichier trop court', () => {
    expect(detectImageType(bytes(0xff))).toBeNull();
  });
});

describe('detectDocumentType', () => {
  it('reconnaît un PDF', () => {
    expect(detectDocumentType(Buffer.from('%PDF-1.7\n%âãÏÓ'))).toEqual({
      mime: 'application/pdf',
      extension: 'pdf',
    });
  });

  it('accepte aussi les images', () => {
    expect(detectDocumentType(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime).toBe('image/jpeg');
  });

  it('refuse un fichier inconnu', () => {
    expect(detectDocumentType(Buffer.from('GIF89a'))).toBeNull();
  });
});
