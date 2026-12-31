import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { conflict, notFound } from '../../common/errors/domain-error';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { BookingStatus } from '../bookings/domain/booking-status';
import { Booking } from '../bookings/entities/booking.entity';
import { VehicleNotifier } from '../vehicles/vehicle-notifier';
import { VehicleStore } from '../vehicles/vehicle.store';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { applyRule } from '../vehicles/vehicles.errors';
import { positionPurpose } from './domain/tracker-access';
import { TrackerAccess, TrackerStatus, VehicleTracker } from './entities/tracker.entity';
import { TrackerProvider } from './tracker-provider';

const ACCESS_LIMIT = 100;
const trackerNotFound = () => notFound('TRACKER_NOT_FOUND', 'Aucun traceur sur ce véhicule.');

interface Reader {
  actorId: string;
  staff: boolean;
  reason?: string;
}

/**
 * Traceur GPS facultatif (WF-38). Jamais de suivi secret : l'annonce signale le traceur, le
 * locataire l'accepte en réservant, chaque lecture est journalisée et il en est prévenu.
 */
@Injectable()
export class TrackersService {
  constructor(
    @InjectRepository(VehicleTracker) private readonly trackers: Repository<VehicleTracker>,
    @InjectRepository(TrackerAccess) private readonly accesses: Repository<TrackerAccess>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    private readonly vehicles: VehicleStore,
    private readonly vehicleNotifier: VehicleNotifier,
    private readonly notifications: NotificationService,
    private readonly provider: TrackerProvider,
    private readonly clock: Clock,
  ) {}

  async ownerView(ownerId: string, vehicleId: string) {
    await this.vehicles.getOwned(ownerId, vehicleId);
    const tracker = await this.trackers.findOneBy({
      vehicleId,
      status: Not(TrackerStatus.Removed),
    });
    return {
      status: tracker?.status ?? null,
      requestedAt: tracker?.createdAt ?? null,
      accesses: await this.accessesOf({ vehicleId }),
    };
  }

  async request(ownerId: string, vehicleId: string) {
    const vehicle = await this.vehicles.getOwned(ownerId, vehicleId);
    if (await this.trackers.existsBy({ vehicleId, status: Not(TrackerStatus.Removed) })) {
      throw conflict('TRACKER_EXISTS', 'Un traceur est déjà demandé ou posé sur ce véhicule.');
    }
    await this.trackers.save(
      this.trackers.create({
        vehicleId,
        status: TrackerStatus.Requested,
        ownerConsentAt: this.clock.now(),
      }),
    );
    await this.record(vehicle, 'TRACKER_REQUESTED', ownerId);
    return this.ownerView(ownerId, vehicleId);
  }

  /** L'activation vaut pour les réservations faites ensuite : les autres n'ont rien accepté. */
  async setActive(ownerId: string, vehicleId: string, active: boolean) {
    const vehicle = await this.vehicles.getOwned(ownerId, vehicleId);
    const tracker = await this.live(vehicleId);
    if (tracker.status === TrackerStatus.Requested) {
      throw conflict('TRACKER_NOT_INSTALLED', 'Le traceur n’est pas encore posé.');
    }
    await this.change(tracker, vehicle, {
      status: active ? TrackerStatus.Active : TrackerStatus.Disabled,
      actorId: ownerId,
    });
    return this.ownerView(ownerId, vehicleId);
  }

  async remove(ownerId: string, vehicleId: string): Promise<void> {
    const vehicle = await this.vehicles.getOwned(ownerId, vehicleId);
    await this.change(await this.live(vehicleId), vehicle, {
      status: TrackerStatus.Removed,
      actorId: ownerId,
    });
  }

  async adminList(status?: TrackerStatus) {
    const trackers = await this.trackers.find({
      where: { status: status ?? In([TrackerStatus.Requested, TrackerStatus.Installed]) },
      relations: { vehicle: true },
      order: { createdAt: 'ASC' },
      take: 200,
    });
    return trackers.map(({ vehicle, ...tracker }) => ({
      ...tracker,
      vehicle: {
        id: vehicle!.id,
        label: `${vehicle!.brand} ${vehicle!.model}`,
        plateNumber: vehicle!.plateNumber,
        city: vehicle!.city,
      },
    }));
  }

  async register(actorId: string, vehicleId: string, deviceId: string) {
    const vehicle = await this.vehicles.getById(vehicleId);
    const tracker = await this.live(vehicleId);
    await this.trackers.update({ id: tracker.id }, { deviceId });
    await this.change(tracker, vehicle, { status: TrackerStatus.Installed, actorId });
    await this.vehicleNotifier.toOwner(vehicle, NotificationTemplate.TrackerInstalled);
  }

  async ownerPosition(ownerId: string, vehicleId: string) {
    const vehicle = await this.vehicles.getOwned(ownerId, vehicleId);
    return this.position(vehicle, { actorId: ownerId, staff: false });
  }

  async staffPosition(actorId: string, vehicleId: string, reason: string) {
    return this.position(await this.vehicles.getById(vehicleId), { actorId, staff: true, reason });
  }

  /** Ce que le locataire sait du traceur : son accord et chaque lecture pendant sa location. */
  async forBooking(userId: string, bookingId: string) {
    const booking = await this.bookings.findOneBy({ id: bookingId });
    if (!booking || (booking.renterId !== userId && booking.ownerId !== userId)) {
      throw notFound('BOOKING_NOT_FOUND', 'Réservation introuvable.');
    }
    return {
      consentAt: booking.trackerConsentAt,
      accesses: await this.accessesOf({ bookingId }),
    };
  }

  /** La lecture est inscrite avant l'appel au fournisseur : aucune ne peut passer inaperçue. */
  private async position(vehicle: Vehicle, reader: Reader) {
    const tracker = await this.live(vehicle.id);
    if (tracker.status !== TrackerStatus.Active || !tracker.deviceId) {
      throw conflict('TRACKER_INACTIVE', 'Le traceur de ce véhicule n’est pas actif.');
    }
    const rental = await this.bookings.findOneBy({
      vehicleId: vehicle.id,
      status: BookingStatus.InProgress,
    });
    const purpose = applyRule(() =>
      positionPurpose({
        staff: reader.staff,
        rental: rental && { endAt: rental.endAt, consentAt: rental.trackerConsentAt },
        now: this.clock.now(),
      }),
    );
    await this.accesses.save(
      this.accesses.create({
        vehicleId: vehicle.id,
        bookingId: rental?.id ?? null,
        actorId: reader.actorId,
        staff: reader.staff,
        purpose,
        reason: reader.reason ?? null,
      }),
    );
    if (rental) {
      await this.notifications.notify({
        userId: rental.renterId,
        template: NotificationTemplate.TrackerConsulted,
        params: { vehicle: `${vehicle.brand} ${vehicle.model}`, reference: rental.reference },
        link: { type: 'BOOKING', id: rental.id },
      });
    }
    return { purpose, position: await this.provider.locate(tracker.deviceId) };
  }

  private async change(
    tracker: VehicleTracker,
    vehicle: Vehicle,
    { status, actorId }: { status: TrackerStatus; actorId: string },
  ): Promise<void> {
    await this.trackers.manager.transaction(async (manager) => {
      await manager.update(
        VehicleTracker,
        { id: tracker.id },
        { status, removedAt: status === TrackerStatus.Removed ? this.clock.now() : null },
      );
      await manager.update(
        Vehicle,
        { id: vehicle.id },
        { trackerActive: status === TrackerStatus.Active },
      );
    });
    await this.record(vehicle, `TRACKER_${status}`, actorId);
  }

  private async live(vehicleId: string): Promise<VehicleTracker> {
    const tracker = await this.trackers.findOneBy({
      vehicleId,
      status: Not(TrackerStatus.Removed),
    });
    if (!tracker) throw trackerNotFound();
    return tracker;
  }

  private async accessesOf(where: { vehicleId: string } | { bookingId: string }) {
    const accesses = await this.accesses.find({
      where,
      order: { occurredAt: 'DESC' },
      take: ACCESS_LIMIT,
    });
    return accesses.map(({ occurredAt, purpose, staff }) => ({ occurredAt, purpose, staff }));
  }

  private record(vehicle: Vehicle, action: string, actorId: string) {
    return this.vehicles.record(vehicle, { action, actorId });
  }
}
