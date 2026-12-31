import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'node:crypto';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { conflict, DomainError, notFound } from '../../common/errors/domain-error';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { detectImageType } from '../../storage/image-type';
import {
  assertCanAddPhoto,
  assertCanRemovePhoto,
  COUNTED_PHOTO_STATUSES,
  PhotoAngle,
  reorderPhotos,
  VehiclePhotoStatus,
} from './domain/vehicle-photos';
import { VehicleStatus } from './domain/vehicle-status';
import { VehiclePhoto } from './entities/vehicle-photo.entity';
import { VehicleNotifier } from './vehicle-notifier';
import { VehiclePhotoFiles } from './vehicle-photo-files';
import { VehicleStore } from './vehicle.store';
import { VehiclesService } from './vehicles.service';
import { applyRule } from './vehicles.errors';
import { PhotoView, toPhotoView } from './vehicles.view';

const LISTED = [VehicleStatus.Published, VehicleStatus.Paused, VehicleStatus.Suspended];

/**
 * Photos de l'annonce (MFC-03C). Stockage public ; une photo ajoutée reste « en analyse » et
 * n'apparaît au public qu'après validation de l'annonce ou de la photo par l'administration.
 * Une photo refusée ou retirée quitte le dossier public (VehiclePhotoFiles).
 */
@Injectable()
export class VehiclePhotosService {
  constructor(
    @InjectRepository(VehiclePhoto) private readonly photos: Repository<VehiclePhoto>,
    private readonly vehicles: VehiclesService,
    private readonly store: VehicleStore,
    private readonly files: VehiclePhotoFiles,
    private readonly notifier: VehicleNotifier,
    private readonly settings: SettingsService,
  ) {}

  async upload(
    ownerId: string,
    vehicleId: string,
    content: Buffer | undefined,
    angle: PhotoAngle | undefined,
  ): Promise<PhotoView[]> {
    const vehicle = await this.vehicles.editable(ownerId, vehicleId);
    if (!content) throw new DomainError('FILE_REQUIRED', 'Ajoutez une photo puis réessayez.');
    const image = this.checkImage(content);
    const contentHash = createHash('sha256').update(content).digest('hex');
    const photo = await this.photos.manager.transaction(async (manager) => {
      await this.store.lock(manager, vehicleId);
      const counted = await this.counted(vehicleId, manager);
      applyRule(() => assertCanAddPhoto(counted.length, this.settings.get('vehicles.maxPhotos')));
      if (counted.some((existing) => existing.contentHash === contentHash)) {
        throw conflict('PHOTO_DUPLICATE', 'Cette photo figure déjà dans l’annonce.');
      }
      const stored = await this.files.publish(image.extension, content);
      return manager.save(
        manager.create(VehiclePhoto, {
          vehicleId,
          status: VehiclePhotoStatus.Pending,
          position: (counted.at(-1)?.position ?? -1) + 1,
          angle: angle ?? null,
          storageKey: stored.key,
          url: stored.url,
          mime: image.mime,
          sizeBytes: content.length,
          contentHash,
        }),
      );
    });
    await this.store.record(vehicle, {
      action: 'PHOTO_ADDED',
      actorId: ownerId,
      details: { photoId: photo.id },
    });
    return this.list(ownerId, vehicleId);
  }

  async list(ownerId: string, vehicleId: string): Promise<PhotoView[]> {
    await this.store.getOwned(ownerId, vehicleId);
    const photos = await this.photos.find({
      where: { vehicleId, status: Not(VehiclePhotoStatus.Archived) },
      order: { position: 'ASC', createdAt: 'ASC' },
    });
    return photos.map(toPhotoView);
  }

  /** La première photo est l'image principale (MFC-03C §7). */
  async reorder(ownerId: string, vehicleId: string, photoIds: string[]): Promise<PhotoView[]> {
    const vehicle = await this.vehicles.editable(ownerId, vehicleId);
    await this.photos.manager.transaction(async (manager) => {
      await this.store.lock(manager, vehicleId);
      const counted = await this.counted(vehicleId, manager);
      const ordered = applyRule(() =>
        reorderPhotos(
          counted.map((photo) => photo.id),
          photoIds,
        ),
      );
      await this.applyOrder(manager, ordered);
    });
    await this.store.record(vehicle, {
      action: 'PHOTOS_REORDERED',
      actorId: ownerId,
      details: { photoIds },
    });
    return this.list(ownerId, vehicleId);
  }

  async setMain(ownerId: string, vehicleId: string, photoId: string): Promise<PhotoView[]> {
    await this.store.getOwned(ownerId, vehicleId);
    const counted = await this.counted(vehicleId);
    if (!counted.some((photo) => photo.id === photoId)) throw this.notFound();
    const ids = counted.map((photo) => photo.id);
    return this.reorder(ownerId, vehicleId, [photoId, ...ids.filter((id) => id !== photoId)]);
  }

  /**
   * Une photo retirée est archivée : l'historique des médias est conservé (MFC-03C §7), hors du
   * dossier public.
   */
  async remove(ownerId: string, vehicleId: string, photoId: string): Promise<PhotoView[]> {
    const vehicle = await this.vehicles.editable(ownerId, vehicleId);
    const publicKey = await this.photos.manager.transaction(async (manager) => {
      await this.store.lock(manager, vehicleId);
      const photo = await manager.findOneBy(VehiclePhoto, {
        id: photoId,
        vehicleId,
        status: Not(VehiclePhotoStatus.Archived),
      });
      if (!photo) throw this.notFound();
      const counted = await this.counted(vehicleId, manager);
      if (COUNTED_PHOTO_STATUSES.includes(photo.status)) {
        applyRule(() =>
          assertCanRemovePhoto(
            counted.length,
            this.settings.get('vehicles.minPhotos'),
            LISTED.includes(vehicle.status),
          ),
        );
      }
      const withdrawnKey = await this.files.archive(photo);
      await manager.update(
        VehiclePhoto,
        { id: photoId },
        { status: VehiclePhotoStatus.Archived, archivedAt: new Date(), withdrawnKey },
      );
      await this.applyOrder(
        manager,
        counted.filter((other) => other.id !== photoId).map((other) => other.id),
      );
      return photo.storageKey;
    });
    await this.files.removePublic(publicKey);
    await this.store.record(vehicle, {
      action: 'PHOTO_REMOVED',
      actorId: ownerId,
      details: { photoId },
    });
    return this.list(ownerId, vehicleId);
  }

  /** Une photo validée après un refus est republiée à une nouvelle URL. */
  async approve(actorId: string, photoId: string): Promise<PhotoView> {
    const photo = await this.moderated(photoId);
    const republished = photo.withdrawnKey ? await this.files.republish(photo) : null;
    await this.photos.update(
      { id: photoId },
      {
        status: VehiclePhotoStatus.Approved,
        rejectionReason: null,
        ...(republished && {
          storageKey: republished.key,
          url: republished.url,
          withdrawnKey: null,
        }),
      },
    );
    if (republished) await this.files.removePrivate(photo.withdrawnKey!);
    const vehicle = await this.store.getById(photo.vehicleId);
    await this.store.record(vehicle, { action: 'PHOTO_APPROVED', actorId, details: { photoId } });
    return toPhotoView(await this.photos.findOneByOrFail({ id: photoId }));
  }

  async reject(actorId: string, photoId: string, reason: string): Promise<PhotoView> {
    const photo = await this.moderated(photoId);
    const vehicle = await this.store.getById(photo.vehicleId);
    const withdrawnKey = await this.files.archive(photo);
    await this.photos.update(
      { id: photoId },
      { status: VehiclePhotoStatus.Rejected, rejectionReason: reason, withdrawnKey },
    );
    await this.files.removePublic(photo.storageKey);
    await this.store.record(vehicle, {
      action: 'PHOTO_REJECTED',
      actorId,
      comment: reason,
      details: { photoId },
    });
    await this.notifier.toOwner(vehicle, NotificationTemplate.VehiclePhotoRejected, {
      message: reason,
    });
    return toPhotoView(await this.photos.findOneByOrFail({ id: photoId }));
  }

  /** Validation de l'annonce : ses photos en analyse deviennent visibles. */
  async approvePending(manager: EntityManager, vehicleId: string): Promise<void> {
    await manager.update(
      VehiclePhoto,
      { vehicleId, status: VehiclePhotoStatus.Pending },
      { status: VehiclePhotoStatus.Approved },
    );
  }

  /** Même fichier publié sur un autre véhicule : signal de fraude pour le modérateur. */
  async duplicatesElsewhere(vehicleId: string): Promise<string[]> {
    const rows: { id: string }[] = await this.photos
      .createQueryBuilder('photo')
      .select('photo.id', 'id')
      .where('photo.vehicleId = :vehicleId', { vehicleId })
      .andWhere('photo.status IN (:...counted)', { counted: COUNTED_PHOTO_STATUSES })
      .andWhere(
        `EXISTS (SELECT 1 FROM vehicle_photos other WHERE other."contentHash" = photo."contentHash" AND other."vehicleId" <> photo."vehicleId" AND other.status IN (:...counted))`,
      )
      .getRawMany();
    return rows.map((row) => row.id);
  }

  private counted(vehicleId: string, manager?: EntityManager): Promise<VehiclePhoto[]> {
    return (manager ?? this.photos.manager).find(VehiclePhoto, {
      where: { vehicleId, status: In(COUNTED_PHOTO_STATUSES) },
      order: { position: 'ASC', createdAt: 'ASC' },
    });
  }

  private async applyOrder(manager: EntityManager, ids: string[]): Promise<void> {
    for (const [position, id] of ids.entries()) {
      await manager.update(VehiclePhoto, { id }, { position });
    }
  }

  private checkImage(content: Buffer) {
    const maxBytes = this.settings.get('vehicles.photoMaxBytes');
    if (content.length > maxBytes) {
      throw new DomainError(
        'FILE_TOO_LARGE',
        `Photo trop volumineuse (${Math.floor(maxBytes / 1_048_576)} Mo maximum). Compressez-la puis réessayez.`,
        HttpStatus.PAYLOAD_TOO_LARGE,
      );
    }
    const image = detectImageType(content);
    if (!image) {
      throw new DomainError(
        'FILE_TYPE_UNSUPPORTED',
        'Format de photo non supporté. Utilisez JPEG, PNG ou WebP.',
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      );
    }
    return image;
  }

  private async moderated(photoId: string): Promise<VehiclePhoto> {
    const photo = await this.photos.findOneBy({
      id: photoId,
      status: Not(VehiclePhotoStatus.Archived),
    });
    if (!photo) throw this.notFound();
    return photo;
  }

  private notFound() {
    return notFound('PHOTO_NOT_FOUND', 'Photo introuvable.');
  }
}
