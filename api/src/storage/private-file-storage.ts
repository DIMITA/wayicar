import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { decryptFile, encryptFile, parseEncryptionKey } from './private-file-encryption';

/**
 * Stockage des fichiers sensibles (pièces d'identité, selfies). Jamais servi en statique :
 * la lecture passe par un endpoint authentifié qui journalise l'accès.
 */
export abstract class PrivateFileStorage {
  abstract save(folder: string, extension: string, content: Buffer): Promise<string>;
  abstract read(key: string): Promise<Buffer>;
  abstract remove(key: string): Promise<void>;
}

const KEY_PATTERN = /^[a-z0-9-]+\/[0-9a-f-]{36}\.(jpg|png|webp|pdf|mp4|m4a|csv|xlsx|json|zip)$/;

/**
 * Disque local chiffré en AES-256-GCM, en écriture unique : un fichier existant n'est jamais
 * écrasé (contrats archivés). À remplacer par un stockage objet privé en production.
 */
@Injectable()
export class LocalEncryptedFileStorage extends PrivateFileStorage {
  private readonly root: string;
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    super();
    this.root = resolve(config.getOrThrow<string>('PRIVATE_STORAGE_DIR'));
    this.key = parseEncryptionKey(config.getOrThrow<string>('PRIVATE_STORAGE_KEY'));
    assertOutside(this.root, resolve(config.getOrThrow<string>('STORAGE_DIR')));
  }

  async save(folder: string, extension: string, content: Buffer): Promise<string> {
    const key = `${folder}/${randomUUID()}.${extension}`;
    await mkdir(join(this.root, folder), { recursive: true });
    await writeFile(this.pathOf(key), encryptFile(content, this.key), {
      mode: 0o600,
      flag: 'wx',
    });
    return key;
  }

  async read(key: string): Promise<Buffer> {
    return decryptFile(await readFile(this.pathOf(key)), this.key);
  }

  async remove(key: string): Promise<void> {
    await rm(this.pathOf(key), { force: true });
  }

  private pathOf(key: string): string {
    if (!KEY_PATTERN.test(key)) throw new Error(`Clé de fichier privé invalide : ${key}`);
    return join(this.root, key);
  }
}

function assertOutside(privateRoot: string, publicRoot: string): void {
  const fromPublic = relative(publicRoot, privateRoot);
  if (!fromPublic || !fromPublic.startsWith('..')) {
    throw new Error(
      'PRIVATE_STORAGE_DIR ne doit pas se trouver dans STORAGE_DIR (fichiers publics).',
    );
  }
}
