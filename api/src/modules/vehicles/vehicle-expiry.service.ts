import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, IsNull, Repository } from 'typeorm';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { SettingsService } from '../../settings/settings.service';
import { isoDate } from '../kyc/kyc-file.store';
import { VehicleDocumentStatus } from './domain/vehicle-documents';
import { VehicleAction, VehicleStatus } from './domain/vehicle-status';
import { VehicleDocument } from './entities/vehicle-document.entity';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleCompliance } from './vehicle-compliance';
import { VehicleDecisionReason, VehicleNotifier } from './vehicle-notifier';
import { VehicleStore } from './vehicle.store';

const DAY_MS = 86_400_000;
const ACTIVE = [
  VehicleStatus.Draft,
  VehicleStatus.PendingReview,
  VehicleStatus.ChangesRequested,
  VehicleStatus.Published,
  VehicleStatus.Paused,
  VehicleStatus.Suspended,
];

/**
 * Alerte avant expiration et suspension automatique d'une annonce dont un document obligatoire a
 * expiré (MFC-03B §7). La disponibilité est de toute façon recalculée à chaque lecture ; le
 * balayage régulier prévient le propriétaire et met le statut à jour.
 */
@Injectable()
export class VehicleExpiryService implements OnModuleInit {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(VehicleDocument) private readonly documents: Repository<VehicleDocument>,
    private readonly store: VehicleStore,
    private readonly compliance: VehicleCompliance,
    private readonly notifier: VehicleNotifier,
    private readonly settings: SettingsService,
    private readonly tasks: PeriodicTasks,
  ) {}

  onModuleInit(): void {
    this.tasks.register({ name: 'Documents des véhicules', run: () => this.runMaintenance() });
  }

  async runMaintenance(now = new Date()): Promise<{ reminded: number; suspended: number }> {
    return { reminded: await this.remind(now), suspended: await this.suspendExpired(now) };
  }

  private async remind(now: Date): Promise<number> {
    const today = isoDate(now);
    const horizon = isoDate(
      new Date(now.getTime() + this.settings.get('vehicles.documentExpiryReminderDays') * DAY_MS),
    );
    const due = await this.documents.find({
      where: {
        status: VehicleDocumentStatus.Accepted,
        expiryDate: Between(today, horizon),
        expiryReminderSentAt: IsNull(),
        vehicle: { status: In(ACTIVE) },
      },
      relations: { vehicle: true },
    });
    let reminded = 0;
    for (const document of due) {
      const claimed = await this.documents.update(
        { id: document.id, expiryReminderSentAt: IsNull() },
        { expiryReminderSentAt: now },
      );
      if (claimed.affected !== 1) continue;
      await this.notifier.documentExpiring(document.vehicle!, document.type, document.expiryDate!);
      reminded += 1;
    }
    return reminded;
  }

  private async suspendExpired(now: Date): Promise<number> {
    const candidates = await this.vehicles
      .createQueryBuilder('vehicle')
      .where('vehicle.status = :published', { published: VehicleStatus.Published })
      .andWhere(
        `EXISTS (SELECT 1 FROM vehicle_documents d WHERE d."vehicleId" = vehicle.id AND d.status = :accepted AND d."expiryDate" < :today)`,
        { accepted: VehicleDocumentStatus.Accepted, today: isoDate(now) },
      )
      .getMany();
    let suspended = 0;
    for (const vehicle of candidates) {
      const { gaps } = await this.compliance.documentSituation(vehicle, now);
      if (!gaps.expired.length) continue;
      const { vehicle: moved } = await this.store.transition({
        vehicle,
        action: VehicleAction.Suspend,
        actorId: null,
        reason: VehicleDecisionReason.DocumentsExpired,
        details: { expired: gaps.expired },
      });
      await this.notifier.statusChanged(moved, VehicleAction.Suspend, {
        reason: VehicleDecisionReason.DocumentsExpired,
      });
      suspended += 1;
    }
    return suspended;
  }
}
