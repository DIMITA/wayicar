import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { forbidden, notFound } from '../../common/errors/domain-error';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { UserRole } from '../users/entities/user.entity';
import { validatePeriod } from './domain/vehicle-calendar';
import {
  closeEvent,
  extendEvent,
  isScheduledType,
  isStaffOnlyType,
  MaintenanceState,
  MaintenanceType,
  resolveEvent,
} from './domain/vehicle-maintenance';
import { VehicleMaintenance } from './entities/vehicle-maintenance.entity';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleBookings } from './vehicle-bookings.port';
import { VehicleCalendarService } from './vehicle-calendar.service';
import { VehicleNotifier } from './vehicle-notifier';
import { VehicleStore } from './vehicle.store';
import { MaintenanceDto } from './vehicles.dto';
import { applyRule } from './vehicles.errors';
import { MaintenanceView, toMaintenanceView } from './vehicles.view';

export interface MaintenanceResult extends MaintenanceView {
  /** Réservations touchées, dont les locataires ont été prévenus (MFC-03H §6). */
  impactedBookingIds: string[];
}

const isAdmin = (actor: AuthUser) => actor.roles.includes(UserRole.Admin);
const isStaff = (actor: AuthUser) =>
  actor.roles.includes(UserRole.Admin) || actor.roles.includes(UserRole.Support);

/**
 * Maintenances, incidents et immobilisations (MFC-03H). Un événement non clos bloque le calendrier
 * (BR-02) ; le véhicule redevient réservable à la clôture.
 */
@Injectable()
export class VehicleMaintenanceService {
  constructor(
    @InjectRepository(VehicleMaintenance)
    private readonly events: Repository<VehicleMaintenance>,
    private readonly store: VehicleStore,
    private readonly calendar: VehicleCalendarService,
    private readonly bookings: VehicleBookings,
    private readonly notifier: VehicleNotifier,
    private readonly settings: SettingsService,
  ) {}

  async list(actor: AuthUser, vehicleId: string): Promise<MaintenanceView[]> {
    await this.vehicleFor(actor, vehicleId);
    const events = await this.events.find({ where: { vehicleId }, order: { startAt: 'DESC' } });
    return events.map((event) => this.view(event));
  }

  async create(
    actor: AuthUser,
    vehicleId: string,
    dto: MaintenanceDto,
  ): Promise<MaintenanceResult> {
    const vehicle = await this.vehicleFor(actor, vehicleId);
    if (isStaffOnlyType(dto.type) && !isAdmin(actor)) {
      throw forbidden(
        'MAINTENANCE_TYPE_RESERVED',
        'Seule l’administration Wayicar peut imposer une immobilisation administrative.',
      );
    }
    const period = {
      startAt: new Date(dto.startAt),
      endAt: dto.endAt ? new Date(dto.endAt) : null,
    };
    applyRule(() =>
      validatePeriod(period, new Date(), this.settings.get('vehicles.calendarHorizonDays')),
    );
    const event = await this.events.manager.transaction(async (manager) => {
      this.calendar.assertCalendarOpen(await this.store.lock(manager, vehicleId));
      if (isScheduledType(dto.type)) await this.calendar.assertFree(manager, vehicleId, period);
      return manager.save(
        manager.create(VehicleMaintenance, {
          vehicleId,
          type: dto.type,
          state: MaintenanceState.Open,
          ...period,
          description: dto.description ?? null,
          createdBy: actor.id,
        }),
      );
    });
    await this.store.record(vehicle, {
      action: 'MAINTENANCE_CREATED',
      actorId: actor.id,
      details: {
        maintenanceId: event.id,
        type: event.type,
        startAt: event.startAt,
        endAt: event.endAt,
      },
    });
    if (actor.id !== vehicle.ownerId) {
      await this.notifier.toOwner(vehicle, NotificationTemplate.VehicleIncidentDeclared);
    }
    return { ...this.view(event), impactedBookingIds: await this.impact(vehicle, event) };
  }

  /** Le propriétaire peut prolonger une immobilisation (MFC-03H §6). */
  async extend(
    actor: AuthUser,
    vehicleId: string,
    id: string,
    endAt: Date,
  ): Promise<MaintenanceResult> {
    const vehicle = await this.vehicleFor(actor, vehicleId);
    const event = await this.find(vehicleId, id);
    const change = applyRule(() => extendEvent(event, endAt));
    applyRule(() =>
      validatePeriod(
        { startAt: event.startAt, endAt },
        new Date(),
        this.settings.get('vehicles.calendarHorizonDays'),
      ),
    );
    await this.events.manager.transaction(async (manager) => {
      await this.store.lock(manager, vehicleId);
      if (isScheduledType(event.type) && event.endAt) {
        await this.calendar.assertFree(
          manager,
          vehicleId,
          { startAt: event.endAt, endAt },
          event.id,
        );
      }
      await manager.update(VehicleMaintenance, { id }, change);
    });
    await this.store.record(vehicle, {
      action: 'MAINTENANCE_EXTENDED',
      actorId: actor.id,
      details: { maintenanceId: id, from: event.endAt, to: endAt },
    });
    const updated = await this.find(vehicleId, id);
    return { ...this.view(updated), impactedBookingIds: await this.impact(vehicle, updated) };
  }

  async resolve(actor: AuthUser, vehicleId: string, id: string, resolution: string) {
    const vehicle = await this.vehicleFor(actor, vehicleId);
    const event = await this.find(vehicleId, id);
    const change = applyRule(() => resolveEvent(event));
    await this.events.update({ id }, { ...change, resolution, resolvedAt: new Date() });
    await this.store.record(vehicle, {
      action: 'MAINTENANCE_RESOLVED',
      actorId: actor.id,
      comment: resolution,
      details: { maintenanceId: id },
    });
    return this.view(await this.find(vehicleId, id));
  }

  /** Remise en disponibilité ; un événement critique exige l'administration (MFC-03H §6). */
  async close(actor: AuthUser, vehicleId: string, id: string) {
    const vehicle = await this.vehicleFor(actor, vehicleId);
    const event = await this.find(vehicleId, id);
    const change = applyRule(() =>
      closeEvent(event, { critical: this.isCritical(event.type), byAdmin: isAdmin(actor) }),
    );
    await this.events.update({ id }, { ...change, closedBy: actor.id, closedAt: new Date() });
    await this.store.record(vehicle, {
      action: 'MAINTENANCE_CLOSED',
      actorId: actor.id,
      details: { maintenanceId: id },
    });
    if (actor.id !== vehicle.ownerId) {
      await this.notifier.toOwner(vehicle, NotificationTemplate.VehicleAvailableAgain);
    }
    return this.view(await this.find(vehicleId, id));
  }

  private async impact(vehicle: Vehicle, event: VehicleMaintenance): Promise<string[]> {
    const impacted = await this.bookings.overlapping(vehicle.id, event.startAt, event.endAt);
    await this.notifier.bookingsImpacted(vehicle, impacted);
    return impacted.map((booking) => booking.id);
  }

  /** Propriétaire : ses véhicules ; support et administration : tous (MFC-03H §9). */
  private async vehicleFor(actor: AuthUser, vehicleId: string): Promise<Vehicle> {
    return isStaff(actor)
      ? this.store.getById(vehicleId)
      : this.store.getOwned(actor.id, vehicleId);
  }

  private async find(vehicleId: string, id: string): Promise<VehicleMaintenance> {
    const event = await this.events.findOneBy({ id, vehicleId });
    if (!event) throw notFound('MAINTENANCE_NOT_FOUND', 'Intervention introuvable.');
    return event;
  }

  private isCritical(type: MaintenanceType): boolean {
    return this.settings.get('vehicles.criticalIncidentTypes').includes(type);
  }

  private view(event: VehicleMaintenance): MaintenanceView {
    return toMaintenanceView(event, this.isCritical(event.type));
  }
}
