import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { Repository } from 'typeorm';
import { notFound } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { CalendarEntryType } from './domain/vehicle-calendar';
import { timezoneOf } from './domain/vehicle-details';
import { parseIcal, toIcal } from './domain/vehicle-ical';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleCalendarService } from './vehicle-calendar.service';
import { VehicleStore } from './vehicle.store';
import { applyRule } from './vehicles.errors';

const DAY_MS = 86_400_000;
const FEED_DAYS = 365;
const MAX_IMPORTED_EVENTS = 500;

const TITLES: Record<CalendarEntryType, string> = {
  [CalendarEntryType.Reserved]: 'Réservé',
  [CalendarEntryType.Blocked]: 'Bloqué',
  [CalendarEntryType.Maintenance]: 'Entretien',
};

/**
 * Échanges iCal (MFC-12C). L'import se fait par fichier : le serveur ne va jamais lire une adresse
 * fournie par un utilisateur. L'export ne dit rien du locataire.
 */
@Injectable()
export class VehicleCalendarSyncService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly store: VehicleStore,
    private readonly calendar: VehicleCalendarService,
    private readonly settings: SettingsService,
    private readonly config: ConfigService,
  ) {}

  async importFile(ownerId: string, vehicleId: string, file: Buffer | undefined) {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const now = Date.now();
    const horizon = now + this.settings.get('vehicles.calendarHorizonDays') * DAY_MS;
    const events = applyRule(() =>
      parseIcal(file?.toString('utf8') ?? '', timezoneOf(vehicle.countryCode)),
    );
    const upcoming = events
      .filter((event) => event.endAt.getTime() > now && event.startAt.getTime() < horizon)
      .slice(0, MAX_IMPORTED_EVENTS);
    const result = await this.calendar.replaceImported(ownerId, vehicleId, upcoming);
    return { ...result, ignored: events.length - upcoming.length };
  }

  async exportFile(ownerId: string, vehicleId: string): Promise<string> {
    return this.render(await this.store.getOwned(ownerId, vehicleId));
  }

  /** Nouveau lien : le précédent cesse de fonctionner. */
  async openFeed(ownerId: string, vehicleId: string): Promise<{ url: string }> {
    await this.store.getOwned(ownerId, vehicleId);
    const calendarToken = randomBytes(24).toString('hex');
    await this.vehicles.update({ id: vehicleId }, { calendarToken });
    return { url: this.urlOf(calendarToken) };
  }

  async feed(ownerId: string, vehicleId: string): Promise<{ url: string | null }> {
    const { calendarToken } = await this.store.getOwned(ownerId, vehicleId);
    return { url: calendarToken && this.urlOf(calendarToken) };
  }

  async closeFeed(ownerId: string, vehicleId: string): Promise<void> {
    await this.store.getOwned(ownerId, vehicleId);
    await this.vehicles.update({ id: vehicleId }, { calendarToken: null });
  }

  async publicFeed(token: string): Promise<string> {
    const vehicle = await this.vehicles.findOneBy({ calendarToken: token });
    if (!vehicle) throw notFound('CALENDAR_NOT_FOUND', 'Calendrier introuvable.');
    return this.render(vehicle);
  }

  private urlOf(token: string): string {
    return `${this.config.getOrThrow<string>('PUBLIC_BASE_URL')}/calendars/${token}.ics`;
  }

  private async render(vehicle: Vehicle): Promise<string> {
    const now = new Date();
    const until = new Date(now.getTime() + FEED_DAYS * DAY_MS);
    const { entries } = await this.calendar.ownerCalendar(vehicle.ownerId, vehicle.id, {
      from: now.toISOString(),
      to: until.toISOString(),
    });
    return toIcal(
      `${vehicle.brand} ${vehicle.model}`,
      entries.map((entry) => ({
        id: entry.id,
        title: TITLES[entry.type],
        startAt: entry.startAt,
        endAt: entry.endAt ?? until,
      })),
      now,
    );
  }
}
