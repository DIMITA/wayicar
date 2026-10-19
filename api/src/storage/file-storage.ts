import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export interface StoredFile {
  key: string;
  url: string;
}

/** Stockage de fichiers publics. Le stockage local sera remplacé par un stockage objet en production. */
export abstract class FileStorage {
  abstract save(folder: string, extension: string, content: Buffer): Promise<StoredFile>;
}

export const PUBLIC_FILES_PREFIX = '/files';

@Injectable()
export class LocalFileStorage extends FileStorage {
  constructor(private readonly config: ConfigService) {
    super();
  }

  async save(folder: string, extension: string, content: Buffer): Promise<StoredFile> {
    const key = `${folder}/${randomUUID()}.${extension}`;
    const path = join(this.rootDir(), key);
    await mkdir(join(this.rootDir(), folder), { recursive: true });
    await writeFile(path, content);
    return {
      key,
      url: `${this.config.getOrThrow<string>('PUBLIC_BASE_URL')}${PUBLIC_FILES_PREFIX}/${key}`,
    };
  }

  rootDir(): string {
    return resolve(this.config.getOrThrow<string>('STORAGE_DIR'));
  }
}
