import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { DomainError } from '../../common/errors/domain-error';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { SecurityEventType } from '../security-events/security-event.entity';
import { EvidenceHoldsService } from '../administration/evidence-holds.service';
import { SecurityEventsService } from '../security-events/security-events.service';
import { KycGate, KycPurpose } from '../kyc/kyc-gate';
import { UserRole } from '../users/entities/user.entity';
import { purgeEligibility } from './domain/vehicle-lifecycle';
import { VehicleAction, VehicleStatus } from './domain/vehicle-status';
import { VehicleDocument } from './entities/vehicle-document.entity';
import { VehiclePhoto } from './entities/vehicle-photo.entity';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleBookings } from './vehicle-bookings.port';
import { VehicleCompliance } from './vehicle-compliance';
import { VehicleNotifier } from './vehicle-notifier';
import { VehiclePhotoFiles } from './vehicle-photo-files';
import { VehicleStore } from './vehicle.store';
import { VehicleViews } from './vehicle-views';
import {
  activeBookings,
  applyRule,
  isUniqueViolation,
  plateAlreadyUsed,
  vehicleIncomplete,
  vinAlreadyUsed,
} from './vehicles.errors';
import { OwnerVehicleView, toHistoryView } from './vehicles.view';

/** Archivage, suppression, restauration et historique (MFC-03I). */
@Injectable()
export class VehicleLifecycleService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly store: VehicleStore,
    private readonly views: VehicleViews,
    private readonly bookings: VehicleBookings,
    private readonly compliance: VehicleCompliance,
    private readonly kycGate: KycGate,
    private readonly notifier: VehicleNotifier,
    private readonly photoFiles: VehiclePhotoFiles,
    private readonly privateFiles: PrivateFileStorage,
    private readonly settings: SettingsService,
    private readonly securityEvents: SecurityEventsService,
    private readonly holds: EvidenceHoldsService,
  ) {}

  /** Pause (WF-07) : hors du catalogue, les réservations déjà prises sont honorées. */
  async pause(ownerId: string, id: string): Promise<OwnerVehicleView> {
    const vehicle = await this.store.getOwned(ownerId, id);
    return this.move(vehicle, VehicleAction.Pause, ownerId);
  }

  /** Reprise sans nouvelle revue, si l'annonce et l'identité du propriétaire sont toujours valides. */
  async resume(ownerId: string, id: string): Promise<OwnerVehicleView> {
    const vehicle = await this.store.getOwned(ownerId, id);
    if (vehicle.status === VehicleStatus.Paused) {
      await this.kycGate.assertVerified(ownerId, KycPurpose.Listing);
      const readiness = await this.compliance.readiness(vehicle, 'APPROVE');
      if (!readiness.ready) throw vehicleIncomplete(readiness);
    }
    return this.move(vehicle, VehicleAction.Resume, ownerId);
  }

  /** L'archivage retire immédiatement le véhicule du catalogue (MFC-03I §6). */
  archive(ownerId: string, id: string): Promise<OwnerVehicleView> {
    return this.withdraw(ownerId, id, VehicleAction.Archive);
  }

  /** Suppression logique : invisible mais récupérable pendant la durée de conservation. */
  async delete(ownerId: string, id: string): Promise<void> {
    await this.withdraw(ownerId, id, VehicleAction.Delete);
  }

  /** La restauration conserve l'identifiant ; l'annonce repart en brouillon (MFC-03I §6). */
  async restore(ownerId: string, id: string): Promise<OwnerVehicleView> {
    const vehicle = await this.store.getOwned(ownerId, id);
    try {
      const { vehicle: restored } = await this.store.transition({
        vehicle,
        action: VehicleAction.Restore,
        actorId: ownerId,
      });
      await this.notifier.statusChanged(restored, VehicleAction.Restore);
      return this.views.owner(restored);
    } catch (error) {
      if (isUniqueViolation(error, 'uq_vehicles_plate_live')) throw plateAlreadyUsed();
      if (isUniqueViolation(error, 'uq_vehicles_vin_live')) throw vinAlreadyUsed();
      throw error;
    }
  }

  /**
   * Propriétaire : son véhicule ; support et administration : tous, y compris l'historique conservé
   * d'un véhicule supprimé définitivement (MFC-03I §6 et §9).
   */
  async history(actor: AuthUser, id: string) {
    const staff = actor.roles.some((role) => role === UserRole.Admin || role === UserRole.Support);
    if (!staff) await this.store.getOwned(actor.id, id);
    const entries = await this.store.historyOf(id);
    if (!entries.length) await this.store.getById(id);
    return entries.map(toHistoryView);
  }

  /**
   * Suppression définitive (administrateur) : jamais avec une réservation active, jamais avant la
   * fin de conservation des données de location. L'historique, sans clé étrangère, est conservé.
   */
  async purge(actorId: string, id: string, client: ClientContext): Promise<void> {
    const vehicle = await this.store.getById(id);
    await this.holds.assertNotHeld(id, vehicle.ownerId);
    if (await this.bookings.hasActiveOrUpcoming(id, new Date())) throw activeBookings();
    const hasBookingHistory = await this.bookings.hasHistory(id);
    const eligibility = applyRule(() =>
      purgeEligibility({
        status: vehicle.status,
        removedAt: vehicle.deletedAt ?? vehicle.archivedAt ?? vehicle.updatedAt,
        hasBookingHistory,
        retentionDays: this.settings.get('vehicles.purgeRetentionDays'),
        now: new Date(),
      }),
    );
    if (!eligibility.allowed) {
      throw new DomainError(
        'VEHICLE_RETENTION_REQUIRED',
        `Les données de ce véhicule doivent être conservées jusqu’au ${eligibility.retainUntil!.toISOString().slice(0, 10)}.`,
        HttpStatus.CONFLICT,
        { retainUntil: eligibility.retainUntil },
      );
    }
    const photos = await this.vehicles.manager.findBy(VehiclePhoto, { vehicleId: id });
    const documents = await this.vehicles.manager.findBy(VehicleDocument, { vehicleId: id });
    await this.vehicles.manager.transaction(async (manager) => {
      await this.store.record(
        vehicle,
        {
          action: 'PURGED',
          actorId,
          fromStatus: vehicle.status,
          details: { photos: photos.length, documents: documents.length },
        },
        manager,
      );
      await manager.delete(Vehicle, { id });
    });
    for (const photo of photos) await this.photoFiles.purge(photo);
    for (const document of documents) {
      for (const key of [document.frontKey, document.backKey]) {
        if (key) await this.privateFiles.remove(key);
      }
    }
    await this.securityEvents.record({
      type: SecurityEventType.VehiclePurged,
      userId: vehicle.ownerId,
      actorId,
      client,
      metadata: { vehicleId: id },
    });
    await this.notifier.toOwner(vehicle, NotificationTemplate.VehiclePurged);
  }

  private async withdraw(
    ownerId: string,
    id: string,
    action: VehicleAction.Archive | VehicleAction.Delete,
  ): Promise<OwnerVehicleView> {
    const vehicle = await this.store.getOwned(ownerId, id);
    if (await this.bookings.hasActiveOrUpcoming(id, new Date())) throw activeBookings();
    return this.move(vehicle, action, ownerId);
  }

  private async move(
    vehicle: Vehicle,
    action: VehicleAction,
    actorId: string,
  ): Promise<OwnerVehicleView> {
    const { vehicle: moved } = await this.store.transition({ vehicle, action, actorId });
    await this.notifier.statusChanged(moved, action);
    return this.views.owner(moved);
  }
}
