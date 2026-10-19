import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { DomainError, forbidden } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { isoDate } from '../kyc/kyc-file.store';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { User } from '../users/entities/user.entity';
import { containsContactDetails } from './domain/vehicle-details';
import { VehicleAction, VehicleStatus } from './domain/vehicle-status';
import { VehicleDocument } from './entities/vehicle-document.entity';
import { VehiclePhoto } from './entities/vehicle-photo.entity';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleCompliance } from './vehicle-compliance';
import { coordinatesOf } from './vehicle-details.mapper';
import { VehicleDecisionReason, VehicleNotifier } from './vehicle-notifier';
import { VehiclePhotosService } from './vehicle-photos.service';
import { TransitionCommand, VehicleStore } from './vehicle.store';
import { toDocumentView, toHistoryView, toPhotoView } from './vehicles.view';

export type VehicleAnomaly =
  'HOLDER_NAME_MISMATCH' | 'DUPLICATE_PHOTO_ELSEWHERE' | 'CONTACT_DETAILS_IN_DESCRIPTION';

interface Decision {
  actorId: string;
  vehicleId: string;
  action: VehicleAction;
  client: ClientContext;
  reason?: VehicleDecisionReason | null;
  message?: string | null;
}

/**
 * Revue manuelle et modération continue (MFC-03G) : file d'attente, contrôle de conformité,
 * décisions motivées, historisées et notifiées.
 */
@Injectable()
export class VehicleModerationService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly store: VehicleStore,
    private readonly compliance: VehicleCompliance,
    private readonly photos: VehiclePhotosService,
    private readonly notifier: VehicleNotifier,
    private readonly settings: SettingsService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  async queue(statuses: VehicleStatus[] = [VehicleStatus.PendingReview]) {
    const vehicles = await this.vehicles.find({
      where: { status: In(statuses) },
      relations: { owner: true },
      order: { submittedAt: { direction: 'ASC', nulls: 'LAST' }, createdAt: 'ASC' },
      take: 200,
    });
    return vehicles.map((vehicle) => ({
      id: vehicle.id,
      status: vehicle.status,
      brand: vehicle.brand,
      model: vehicle.model,
      year: vehicle.year,
      plateNumber: vehicle.plateNumber,
      city: vehicle.city,
      owner: {
        id: vehicle.ownerId,
        firstName: vehicle.owner?.firstName,
        lastName: vehicle.owner?.lastName,
      },
      submittedAt: vehicle.submittedAt,
    }));
  }

  async detail(vehicleId: string) {
    const vehicle = await this.store.getById(vehicleId);
    const owner = await this.users.findOneByOrFail({ id: vehicle.ownerId });
    const situation = await this.compliance.documentSituation(vehicle);
    const documents = await this.vehicles.manager.find(VehicleDocument, {
      where: { vehicleId },
      order: { createdAt: 'DESC' },
    });
    const photos = await this.vehicles.manager.find(VehiclePhoto, {
      where: { vehicleId },
      order: { position: 'ASC', createdAt: 'ASC' },
    });
    const duplicated = await this.photos.duplicatesElsewhere(vehicleId);
    const anomalies: VehicleAnomaly[] = [];
    if (!situation.holderIsOwner) anomalies.push('HOLDER_NAME_MISMATCH');
    if (duplicated.length) anomalies.push('DUPLICATE_PHOTO_ELSEWHERE');
    if (containsContactDetails(vehicle.description))
      anomalies.push('CONTACT_DETAILS_IN_DESCRIPTION');
    const today = isoDate(new Date());
    const reminderDays = this.settings.get('vehicles.documentExpiryReminderDays');
    const { owner: _owner, location: _location, ...fields } = vehicle;
    return {
      ...fields,
      ...coordinatesOf(vehicle),
      owner: {
        id: owner.id,
        firstName: owner.firstName,
        lastName: owner.lastName,
        phone: owner.phone,
        email: owner.email,
        kycStatus: owner.kycStatus,
      },
      anomalies,
      requiredDocuments: situation.required,
      readiness: await this.compliance.readiness(vehicle, 'APPROVE'),
      documents: documents.map((document) => ({
        ...toDocumentView(document, today, reminderDays),
        files: (['FRONT', 'BACK'] as const)
          .filter((side) => side === 'FRONT' || document.backKey)
          .map((side) => ({ side, url: `/admin/vehicles/documents/${document.id}/${side}` })),
      })),
      photos: photos.map((photo) => ({
        ...toPhotoView(photo),
        duplicateElsewhere: duplicated.includes(photo.id),
      })),
      history: (await this.store.historyOf(vehicleId)).map(toHistoryView),
    };
  }

  /** Publication : documents validés, photos suffisantes, KYC du propriétaire valide (MFC-03G §4). */
  async approve(
    actorId: string,
    vehicleId: string,
    comment: string | undefined,
    client: ClientContext,
  ) {
    const vehicle = await this.store.getById(vehicleId);
    this.assertNotOwner(actorId, vehicle);
    const readiness = await this.compliance.readiness(vehicle, 'APPROVE');
    const ownerVerified = await this.compliance.ownerVerified(vehicle);
    if (vehicle.status === VehicleStatus.PendingReview && (!readiness.ready || !ownerVerified)) {
      throw new DomainError(
        'VEHICLE_NOT_COMPLIANT',
        'Le véhicule n’est pas conforme : validez les documents, vérifiez les photos et le KYC du propriétaire avant de publier.',
        HttpStatus.UNPROCESSABLE_ENTITY,
        { ...readiness, ownerVerified },
      );
    }
    return this.decide(
      { actorId, vehicleId, action: VehicleAction.Approve, client, message: comment },
      (manager) => this.photos.approvePending(manager, vehicleId),
    );
  }

  async decide(decision: Decision, alongside?: TransitionCommand['alongside']) {
    const vehicle = await this.store.getById(decision.vehicleId);
    this.assertNotOwner(decision.actorId, vehicle);
    const {
      vehicle: decided,
      from,
      to,
    } = await this.store.transition({
      vehicle,
      action: decision.action,
      actorId: decision.actorId,
      reason: decision.reason ?? null,
      message: decision.message ?? null,
      alongside,
    });
    await this.securityEvents.record({
      type: SecurityEventType.VehicleModerated,
      userId: vehicle.ownerId,
      actorId: decision.actorId,
      client: decision.client,
      metadata: {
        vehicleId: vehicle.id,
        action: decision.action,
        from,
        to,
        reason: decision.reason ?? null,
      },
    });
    await this.notifier.statusChanged(decided, decision.action, {
      reason: decision.reason,
      message: decision.message,
    });
    return this.detail(vehicle.id);
  }

  private assertNotOwner(actorId: string, vehicle: Vehicle): void {
    if (actorId === vehicle.ownerId) {
      throw forbidden(
        'VEHICLE_SELF_REVIEW_FORBIDDEN',
        'Vous ne pouvez pas modérer votre propre véhicule.',
      );
    }
  }
}
