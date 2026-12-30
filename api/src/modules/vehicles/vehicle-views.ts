import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { isoDate } from '../kyc/kyc-file.store';
import { User } from '../users/entities/user.entity';
import { currentDocumentOf, documentValidity } from './domain/vehicle-documents';
import { COUNTED_PHOTO_STATUSES, VehiclePhotoStatus } from './domain/vehicle-photos';
import { VehiclePhoto } from './entities/vehicle-photo.entity';
import { Vehicle } from './entities/vehicle.entity';
import { publicCoordinate } from './public-location';
import { VehicleCompliance } from './vehicle-compliance';
import { OwnerVehicleView, toOwnerSummary, toOwnerView, toPublicView } from './vehicles.view';

@Injectable()
export class VehicleViews {
  constructor(
    @InjectRepository(VehiclePhoto) private readonly photos: Repository<VehiclePhoto>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly compliance: VehicleCompliance,
    private readonly settings: SettingsService,
  ) {}

  /** Photos visibles par le propriétaire : toutes sauf les archivées, dans l'ordre d'affichage. */
  ownerPhotos(vehicleId: string): Promise<VehiclePhoto[]> {
    return this.photos.find({
      where: {
        vehicleId,
        status: In([...COUNTED_PHOTO_STATUSES, VehiclePhotoStatus.Rejected]),
      },
      order: { position: 'ASC', createdAt: 'ASC' },
    });
  }

  async owner(vehicle: Vehicle): Promise<OwnerVehicleView> {
    const now = new Date();
    const today = isoDate(now);
    const reminderDays = this.settings.get('vehicles.documentExpiryReminderDays');
    const situation = await this.compliance.documentSituation(vehicle, now);
    const requiredDocuments = situation.required.map((type) => {
      const document = currentDocumentOf(situation.documents, type);
      return {
        type,
        validity: documentValidity(document, today, reminderDays),
        documentId: document?.id ?? null,
        expiryDate: document?.expiryDate ?? null,
      };
    });
    return toOwnerView(vehicle, {
      photos: await this.ownerPhotos(vehicle.id),
      requiredDocuments,
      readiness: await this.compliance.readiness(vehicle, 'SUBMIT', now),
    });
  }

  async summaries(vehicles: Vehicle[]) {
    if (!vehicles.length) return [];
    const photos = await this.photos.find({
      where: { vehicleId: In(vehicles.map((v) => v.id)), status: In(COUNTED_PHOTO_STATUSES) },
      order: { position: 'ASC', createdAt: 'ASC' },
    });
    return vehicles.map((vehicle) =>
      toOwnerSummary(vehicle, photos.find((photo) => photo.vehicleId === vehicle.id)?.url ?? null),
    );
  }

  async public(vehicle: Vehicle) {
    const photos = await this.photos.find({
      where: { vehicleId: vehicle.id, status: VehiclePhotoStatus.Approved },
      order: { position: 'ASC', createdAt: 'ASC' },
    });
    const owner = await this.users.findOneByOrFail({ id: vehicle.ownerId });
    return toPublicView(
      vehicle,
      photos,
      owner,
      await this.approximateLocation(vehicle.id),
      this.cancellation(vehicle),
    );
  }

  private cancellation(vehicle: Vehicle) {
    const policy =
      vehicle.cancellationPolicy ?? this.settings.get('bookings.defaultCancellationPolicy');
    return { policy, tiers: this.settings.get('bookings.cancellationPolicies')[policy] };
  }

  /** Même arrondi que la recherche (D-019) ; null sans position renseignée. */
  private async approximateLocation(
    vehicleId: string,
  ): Promise<{ latitude: number; longitude: number } | null> {
    const row = await this.vehicles
      .createQueryBuilder('v')
      .select(publicCoordinate('v', 'Y'), 'latitude')
      .addSelect(publicCoordinate('v', 'X'), 'longitude')
      .where('v.id = :vehicleId', { vehicleId })
      .andWhere('v.location IS NOT NULL')
      .setParameter('grid', this.settings.get('search.publicLocationGridDegrees'))
      .getRawOne<{ latitude: string; longitude: string }>();
    return row ? { latitude: Number(row.latitude), longitude: Number(row.longitude) } : null;
  }
}
