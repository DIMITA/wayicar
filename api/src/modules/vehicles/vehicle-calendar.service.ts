import { HttpStatus, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, LessThan, MoreThan, Not, Or, Repository } from 'typeorm';
import { conflict, DomainError, notFound } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import {
  availability,
  Availability,
  CalendarEntry,
  CalendarEntryType,
  ClosedPeriod,
  entriesWithin,
  overlaps,
  validatePeriod,
  vehicleUnavailability,
} from './domain/vehicle-calendar';
import { MaintenanceState } from './domain/vehicle-maintenance';
import { isPubliclyVisible, VehicleStatus } from './domain/vehicle-status';
import { Recurrence, occurrences } from './domain/vehicle-planning';
import { BlockSource, VehicleBlock } from './entities/vehicle-block.entity';
import { VehicleMaintenance } from './entities/vehicle-maintenance.entity';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleBookings } from './vehicle-bookings.port';
import { VehicleCompliance } from './vehicle-compliance';
import { VehicleStore } from './vehicle.store';
import { BlockDto, VehiclePeriodQueryDto } from './vehicles.dto';
import { applyRule, vehicleLocked, vehicleNotFound } from './vehicles.errors';
import { toBlockView } from './vehicles.view';

const NOTE_MAX_LENGTH = 255;
const MAX_RANGE_DAYS = 366;
const DAY_MS = 86_400_000;

export interface CalendarEntryView extends CalendarEntry {
  note?: string | null;
  maintenanceType?: string;
}

/**
 * Calendrier et disponibilités (MFC-03D). Les écritures verrouillent la ligne du véhicule :
 * deux blocages, ou un blocage et une réservation, ne peuvent pas se croiser.
 */
@Injectable()
export class VehicleCalendarService {
  constructor(
    @InjectRepository(VehicleBlock) private readonly blocks: Repository<VehicleBlock>,
    @InjectRepository(VehicleMaintenance)
    private readonly maintenances: Repository<VehicleMaintenance>,
    private readonly store: VehicleStore,
    private readonly compliance: VehicleCompliance,
    private readonly bookings: VehicleBookings,
    private readonly settings: SettingsService,
  ) {}

  async ownerCalendar(ownerId: string, vehicleId: string, query: VehiclePeriodQueryDto) {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const range = this.range(query);
    return {
      vehicleId,
      from: range.startAt,
      to: range.endAt,
      unavailableReasons: await this.vehicleReasons(vehicle),
      entries: entriesWithin(range, await this.entries(vehicle.id, range)),
    };
  }

  /** Créneaux indisponibles d'une annonce publiée, sans leur motif. */
  async publicAvailability(vehicleId: string, query: VehiclePeriodQueryDto) {
    const vehicle = await this.store.getById(vehicleId);
    if (!isPubliclyVisible(vehicle.status)) throw vehicleNotFound();
    const range = this.range(query);
    const reasons = await this.vehicleReasons(vehicle);
    return {
      vehicleId,
      from: range.startAt,
      to: range.endAt,
      bookable: reasons.length === 0,
      unavailable: entriesWithin(range, await this.entries(vehicle.id, range)).map(
        ({ startAt, endAt }) => ({ startAt, endAt }),
      ),
    };
  }

  /** Point d'entrée de MFC-05 : le véhicule est-il réservable sur [startAt, endAt[ ? */
  async checkAvailability(vehicleId: string, startAt: Date, endAt: Date): Promise<Availability> {
    const vehicle = await this.store.getById(vehicleId);
    const range = { startAt, endAt };
    return availability(
      range,
      await this.vehicleReasons(vehicle),
      await this.entries(vehicleId, range),
    );
  }

  /**
   * Conflits de calendrier (réservations, blocages, maintenances) lus dans la transaction qui
   * verrouille le véhicule : point d'entrée de la réservation (MFC-05) sous verrou.
   */
  async conflicts(
    manager: EntityManager,
    vehicleId: string,
    period: ClosedPeriod,
  ): Promise<CalendarEntryView[]> {
    return entriesWithin(period, await this.entries(vehicleId, period, manager));
  }

  async createBlock(ownerId: string, vehicleId: string, dto: BlockDto) {
    const period = { startAt: new Date(dto.startAt), endAt: new Date(dto.endAt) };
    applyRule(() =>
      validatePeriod(period, new Date(), this.settings.get('vehicles.calendarHorizonDays')),
    );
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const block = await this.blocks.manager.transaction(async (manager) => {
      const locked = await this.store.lock(manager, vehicleId);
      this.assertCalendarOpen(locked);
      await this.assertFree(manager, vehicleId, period);
      return manager.save(
        manager.create(VehicleBlock, {
          vehicleId,
          ...period,
          note: dto.note ?? null,
          createdBy: ownerId,
        }),
      );
    });
    await this.store.record(vehicle, {
      action: 'BLOCK_CREATED',
      actorId: ownerId,
      details: { blockId: block.id, startAt: block.startAt, endAt: block.endAt },
    });
    return toBlockView(block);
  }

  /** Répétition (MFC-12C) : une semaine déjà prise est sautée et signalée. */
  async createSeries(ownerId: string, vehicleId: string, dto: BlockDto, repeat: Recurrence) {
    const first = { startAt: new Date(dto.startAt), endAt: new Date(dto.endAt) };
    const horizon = this.settings.get('vehicles.calendarHorizonDays');
    const periods = applyRule(() => {
      const dates = occurrences(first, repeat);
      for (const period of dates) validatePeriod(period, new Date(), horizon);
      return dates;
    });
    return this.addBlocks(ownerId, vehicleId, periods, {
      note: dto.note ?? null,
      source: BlockSource.Manual,
      seriesId: randomUUID(),
    });
  }

  /** Blocages importés : ils remplacent ceux de l'import précédent. */
  async replaceImported(
    ownerId: string,
    vehicleId: string,
    events: (ClosedPeriod & { title: string | null })[],
  ) {
    return this.addBlocks(ownerId, vehicleId, events, {
      note: null,
      source: BlockSource.Ical,
      seriesId: null,
    });
  }

  private async addBlocks(
    ownerId: string,
    vehicleId: string,
    periods: (ClosedPeriod & { title?: string | null })[],
    common: Pick<VehicleBlock, 'note' | 'source' | 'seriesId'>,
  ) {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const created: VehicleBlock[] = [];
    const skipped: ClosedPeriod[] = [];
    await this.blocks.manager.transaction(async (manager) => {
      this.assertCalendarOpen(await this.store.lock(manager, vehicleId));
      if (common.source === BlockSource.Ical) {
        await manager.delete(VehicleBlock, { vehicleId, source: BlockSource.Ical });
      }
      for (const { startAt, endAt, title } of periods) {
        const taken = await this.entries(vehicleId, { startAt, endAt }, manager);
        if (taken.length) {
          skipped.push({ startAt, endAt });
          continue;
        }
        const note = title?.slice(0, NOTE_MAX_LENGTH) ?? common.note;
        const block = { ...common, note, vehicleId, startAt, endAt, createdBy: ownerId };
        created.push(await manager.save(manager.create(VehicleBlock, block)));
      }
    });
    await this.store.record(vehicle, {
      action: 'BLOCKS_CREATED',
      actorId: ownerId,
      details: { source: common.source, created: created.length, skipped: skipped.length },
    });
    return { created: created.map(toBlockView), skipped };
  }

  /** Retire les dates à venir d'une répétition. */
  async removeSeries(ownerId: string, vehicleId: string, blockId: string): Promise<void> {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const block = await this.blocks.findOneBy({ id: blockId, vehicleId });
    if (!block?.seriesId) throw notFound('BLOCK_NOT_FOUND', 'Blocage introuvable.');
    const { seriesId } = block;
    await this.blocks.delete({ vehicleId, seriesId, endAt: MoreThan(new Date()) });
    await this.store.record(vehicle, {
      action: 'BLOCK_SERIES_REMOVED',
      actorId: ownerId,
      details: { seriesId },
    });
  }

  async removeBlock(ownerId: string, vehicleId: string, blockId: string): Promise<void> {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const block = await this.blocks.findOneBy({ id: blockId, vehicleId });
    if (!block) throw notFound('BLOCK_NOT_FOUND', 'Blocage introuvable.');
    await this.blocks.delete({ id: blockId });
    await this.store.record(vehicle, {
      action: 'BLOCK_REMOVED',
      actorId: ownerId,
      details: { blockId, startAt: block.startAt, endAt: block.endAt },
    });
  }

  /**
   * Refuse un chevauchement avec une réservation (MFC-03D §12) ou un autre blocage / maintenance.
   * `except` : événement modifié, exclu de la comparaison.
   */
  async assertFree(
    manager: EntityManager,
    vehicleId: string,
    period: { startAt: Date; endAt: Date | null },
    except?: string,
  ): Promise<void> {
    const booked = await this.bookings.overlapping(
      vehicleId,
      period.startAt,
      period.endAt,
      manager,
    );
    if (booked.length) {
      throw new DomainError(
        'CALENDAR_BOOKING_CONFLICT',
        'Cette période chevauche une réservation. Une réservation ne peut être modifiée que par annulation ou par le support.',
        HttpStatus.CONFLICT,
        { bookingIds: booked.map((booking) => booking.id) },
      );
    }
    const others = (await this.entries(vehicleId, period, manager)).filter(
      (entry) => entry.id !== except && overlaps(period, entry),
    );
    if (others.length) {
      throw conflict(
        'CALENDAR_CONFLICT',
        'Cette période chevauche un blocage ou une maintenance déjà enregistré.',
      );
    }
  }

  assertCalendarOpen(vehicle: Vehicle): void {
    if ([VehicleStatus.Archived, VehicleStatus.Deleted].includes(vehicle.status)) {
      throw vehicleLocked();
    }
  }

  async vehicleReasons(vehicle: Vehicle) {
    return vehicleUnavailability({
      status: vehicle.status,
      documentsValid: await this.compliance.documentsValid(vehicle),
      ownerVerified: await this.compliance.ownerVerified(vehicle),
    });
  }

  private async entries(
    vehicleId: string,
    range: { startAt: Date; endAt: Date | null },
    manager?: EntityManager,
  ): Promise<CalendarEntryView[]> {
    const db = manager ?? this.blocks.manager;
    const endsAfterStart = MoreThan(range.startAt);
    const startsBeforeEnd = range.endAt ? LessThan(range.endAt) : undefined;
    const blocks = await db.find(VehicleBlock, {
      where: {
        vehicleId,
        endAt: endsAfterStart,
        ...(startsBeforeEnd && { startAt: startsBeforeEnd }),
      },
    });
    const maintenances = await db.find(VehicleMaintenance, {
      where: {
        vehicleId,
        state: Not(MaintenanceState.Closed),
        endAt: Or(IsNull(), endsAfterStart),
        ...(startsBeforeEnd && { startAt: startsBeforeEnd }),
      },
    });
    const bookings = await this.bookings.overlapping(
      vehicleId,
      range.startAt,
      range.endAt,
      manager,
    );
    return [
      ...bookings.map((b) => ({
        id: b.id,
        type: CalendarEntryType.Reserved,
        startAt: b.startAt,
        endAt: b.endAt,
      })),
      ...blocks.map((b) => ({
        id: b.id,
        type: CalendarEntryType.Blocked,
        startAt: b.startAt,
        endAt: b.endAt,
        note: b.note,
      })),
      ...maintenances.map((m) => ({
        id: m.id,
        type: CalendarEntryType.Maintenance,
        startAt: m.startAt,
        endAt: m.endAt,
        maintenanceType: m.type,
      })),
    ];
  }

  private range(query: VehiclePeriodQueryDto): ClosedPeriod {
    const range = { startAt: new Date(query.from), endAt: new Date(query.to) };
    if (range.endAt <= range.startAt) applyRule(() => validatePeriod(range, range.startAt, 0));
    if (range.endAt.getTime() - range.startAt.getTime() > MAX_RANGE_DAYS * DAY_MS) {
      throw new DomainError(
        'CALENDAR_RANGE_TOO_LONG',
        `Consultez le calendrier par tranches de ${MAX_RANGE_DAYS} jours au plus.`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    return range;
  }
}
