import { randomBytes } from 'node:crypto';
import { decryptFile, encryptFile, parseEncryptionKey } from './private-file-encryption';

const key = randomBytes(32);

describe('chiffrement des fichiers privés', () => {
  it('restitue le contenu chiffré', () => {
    const content = Buffer.from('pièce d’identité');
    expect(decryptFile(encryptFile(content, key), key)).toEqual(content);
  });

  it('ne laisse pas le contenu en clair', () => {
    const content = Buffer.from('CNI 123456789');
    expect(encryptFile(content, key).includes(content)).toBe(false);
  });

  it('refuse un contenu altéré', () => {
    const encrypted = encryptFile(Buffer.from('selfie'), key);
    encrypted[encrypted.length - 1] ^= 0xff;
    expect(() => decryptFile(encrypted, key)).toThrow();
  });

  it('refuse une autre clé', () => {
    const encrypted = encryptFile(Buffer.from('permis'), key);
    expect(() => decryptFile(encrypted, randomBytes(32))).toThrow();
  });
});

describe('parseEncryptionKey', () => {
  it('accepte une clé de 32 octets en base64', () => {
    expect(parseEncryptionKey(key.toString('base64'))).toEqual(key);
  });

  it('refuse une clé trop courte', () => {
    expect(() => parseEncryptionKey(randomBytes(16).toString('base64'))).toThrow();
  });
});
