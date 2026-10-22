import { Injectable, Logger } from '@nestjs/common';
import { FileStorage, StoredFile } from '../../storage/file-storage';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { VehiclePhoto } from './entities/vehicle-photo.entity';

const PUBLIC_FOLDER = 'vehicle-photos';
const WITHDRAWN_FOLDER = 'vehicle-photos-withdrawn';

const extensionOf = (key: string) => key.slice(key.lastIndexOf('.') + 1);

/**
 * Fichiers des photos d'annonce. Une photo refusée ou retirée quitte le dossier public (servi en
 * statique) pour le stockage privé chiffré : son URL ne répond plus, l'historique est conservé.
 */
@Injectable()
export class VehiclePhotoFiles {
  private readonly logger = new Logger('VehiclePhotoFiles');

  constructor(
    private readonly publicFiles: FileStorage,
    private readonly privateFiles: PrivateFileStorage,
  ) {}

  publish(extension: string, content: Buffer): Promise<StoredFile> {
    return this.publicFiles.save(PUBLIC_FOLDER, extension, content);
  }

  /** Copie privée d'une photo publique ; le fichier public est retiré après l'enregistrement. */
  async archive(photo: VehiclePhoto): Promise<string> {
    if (photo.withdrawnKey) return photo.withdrawnKey;
    const content = await this.publicFiles.read(photo.storageKey);
    return this.privateFiles.save(WITHDRAWN_FOLDER, extensionOf(photo.storageKey), content);
  }

  /** Republie une photo retirée (validée après un refus). */
  async republish(photo: VehiclePhoto): Promise<StoredFile> {
    const content = await this.privateFiles.read(photo.withdrawnKey!);
    return this.publish(extensionOf(photo.storageKey), content);
  }

  /** Échec remonté : une photo refusée ne doit pas rester en ligne ; un nouveau refus réessaie. */
  removePublic(key: string): Promise<void> {
    return this.publicFiles.remove(key);
  }

  /** Copie privée devenue inutile : un échec ne laisse qu'un fichier orphelin, non public. */
  async removePrivate(key: string): Promise<void> {
    try {
      await this.privateFiles.remove(key);
    } catch (error) {
      this.logger.error(`Copie privée ${key} non supprimée : ${String(error)}`);
    }
  }

  /** Toutes les copies d'une photo, à la suppression définitive du véhicule. */
  async purge(photo: VehiclePhoto): Promise<void> {
    await this.publicFiles.remove(photo.storageKey);
    if (photo.withdrawnKey) await this.privateFiles.remove(photo.withdrawnKey);
  }
}
