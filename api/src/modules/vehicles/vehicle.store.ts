import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { conflict } from '../../common/errors/domain-error';
import { nextStatus, VehicleAction, VehicleStatus } from './domain/vehicle-status';
import { VehicleHistory } from './entities/vehicle-history.entity';
import { Vehicle } from './entities/vehicle.entity';
import { applyRule, vehicleNotFound } from './vehicles.errors';

export interface HistoryEntry {
  action: string;
  actorId: string | null;
  fromStatus?: VehicleStatus | null;
  toStatus?: VehicleStatus | null;
  details?: Record<string, unknown>;
  reason?: string | null;
  comment?: string | null;
}

export interface TransitionCommand {
  vehicle: Vehicle;
  action: VehicleAction;
  /** null : décision du système. */
  actorId: string | null;
  reason?: string | null;
  /** Message montré au propriétaire. */
  message?: string | null;
  details?: Record<string, unknown>;
  changes?: QueryDeepPartialEntity<Vehicle>;
  /** Écritures liées, dans la même transaction. */
  alongside?: (manager: EntityManager) => Promise<void>;
}

export interface Transition {
  vehicle: Vehicle;
  from: VehicleStatus;
  to: VehicleStatus;
}

const DECISIONS = [
  VehicleAction.RequestChanges,
  VehicleAction.Reject,
  VehicleAction.Suspend,
  VehicleAction.Unpublish,
];

function timestampsFor(action: VehicleAction, now: Date): QueryDeepPartialEntity<Vehicle> {
  switch (action) {
    case VehicleAction.Submit:
    case VehicleAction.Revalidate:
      return { submittedAt: now };
    case VehicleAction.Approve:
      return { publishedAt: now };
    case VehicleAction.Archive:
      return { archivedAt: now };
    case VehicleAction.Delete:
      return { deletedAt: now };
    case VehicleAction.Restore:
      return { archivedAt: null, deletedAt: null };
    default:
      return {};
  }
}

/** Persistance de la fiche : transitions gardées contre la concurrence et historique inviolable. */
@Injectable()
export class VehicleStore {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(VehicleHistory) private readonly history: Repository<VehicleHistory>,
  ) {}

  async getById(id: string): Promise<Vehicle> {
    const vehicle = await this.vehicles.findOneBy({ id });
    if (!vehicle) throw vehicleNotFound();
    return vehicle;
  }

  /** Le véhicule d'un tiers répond 404, comme s'il n'existait pas. */
  async getOwned(ownerId: string, id: string): Promise<Vehicle> {
    const vehicle = await this.vehicles.findOneBy({ id, ownerId });
    if (!vehicle) throw vehicleNotFound();
    return vehicle;
  }

  /** Sérialise les écritures du calendrier d'un véhicule (blocages, maintenances, réservations). */
  async lock(manager: EntityManager, id: string): Promise<Vehicle> {
    const vehicle = await manager
      .getRepository(Vehicle)
      .createQueryBuilder('vehicle')
      .setLock('pessimistic_write')
      .where('vehicle.id = :id', { id })
      .getOne();
    if (!vehicle) throw vehicleNotFound();
    return vehicle;
  }

  async transition(command: TransitionCommand): Promise<Transition> {
    const { vehicle, action } = command;
    const from = vehicle.status;
    const to = applyRule(() => nextStatus(from, action));
    const now = new Date();
    const decision = DECISIONS.includes(action);
    await this.vehicles.manager.transaction(async (manager) => {
      const result = await manager.update(
        Vehicle,
        { id: vehicle.id, status: from },
        {
          status: to,
          statusReason: decision ? (command.reason ?? null) : null,
          statusMessage: decision ? (command.message ?? null) : null,
          ...timestampsFor(action, now),
          ...command.changes,
        },
      );
      if (result.affected !== 1) {
        throw conflict(
          'VEHICLE_STATUS_CHANGED',
          'Le véhicule a été modifié entre-temps. Rechargez-le puis réessayez.',
        );
      }
      await this.record(
        vehicle,
        {
          action,
          actorId: command.actorId,
          fromStatus: from,
          toStatus: to,
          details: command.details,
          reason: command.reason,
          comment: command.message,
        },
        manager,
      );
      await command.alongside?.(manager);
    });
    return { vehicle: await this.getById(vehicle.id), from, to };
  }

  async record(vehicle: Vehicle, entry: HistoryEntry, manager?: EntityManager): Promise<void> {
    const repository = (manager ?? this.history.manager).getRepository(VehicleHistory);
    const row = repository.create({
      vehicleId: vehicle.id,
      ownerId: vehicle.ownerId,
      actorId: entry.actorId,
      action: entry.action,
      fromStatus: entry.fromStatus ?? null,
      toStatus: entry.toStatus ?? null,
      details: entry.details ?? {},
      reason: entry.reason ?? null,
      comment: entry.comment ?? null,
    });
    await repository.save(row);
  }

  historyOf(vehicleId: string): Promise<VehicleHistory[]> {
    return this.history.find({ where: { vehicleId }, order: { occurredAt: 'ASC' } });
  }
}
