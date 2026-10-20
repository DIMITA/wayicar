import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { ActiveEngagementChecker } from '../users/active-engagement.checker';
import { BookedVehicles } from '../search/booked-vehicles.port';
import { VehicleBookingRef, VehicleBookings } from '../vehicles/vehicle-bookings.port';
import { OPEN_CHANGE_STATUSES } from './domain/booking-change';
import { BookingStatus, ENGAGED_STATUSES, HOLDING_STATUSES } from './domain/booking-status';

const sqlList = (values: readonly string[]) => values.map((value) => `'${value}'`).join(', ');

/** Réservation qui occupe encore le créneau : statut actif et échéance non dépassée (RG-BOOK-02). */
const LIVE_BOOKING = `b.status IN (${sqlList(HOLDING_STATUSES)})
  AND NOT (b.status = '${BookingStatus.PendingOwner}' AND b."responseDeadline" <= $now)
  AND NOT (b.status = '${BookingStatus.PendingPayment}' AND b."paymentDeadline" <= $now)`;

/** Modification en cours : la nouvelle période est réservée le temps de la décision et du paiement. */
const LIVE_CHANGE = `c.status IN (${sqlList(OPEN_CHANGE_STATUSES)})
  AND b.status IN ('${BookingStatus.Confirmed}', '${BookingStatus.InProgress}')
  AND NOT (c.status = 'PENDING_APPROVAL' AND c."responseDeadline" <= $now)
  AND NOT (c.status = 'PENDING_PAYMENT' AND c."paymentDeadline" <= $now)`;

interface OccupancyRow {
  id: string;
  vehicleId: string;
  renterId: string;
  startAt: Date;
  endAt: Date;
}

/**
 * Occupation du calendrier par les réservations, pour MFC-03 (calendrier, conflits, archivage),
 * MFC-04 (recherche) et MFC-01 (désactivation de compte). Une réservation dont l'échéance est
 * dépassée ne bloque plus rien, même si la tâche d'expiration n'est pas encore passée.
 */
@Injectable()
export class BookingOccupancy {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {}

  async overlapping(
    filter: { vehicleId?: string },
    startAt: Date,
    endAt: Date | null,
    manager?: EntityManager,
  ): Promise<OccupancyRow[]> {
    const params: unknown[] = [this.clock.now(), startAt, endAt];
    const vehicle = filter.vehicleId ? `AND b."vehicleId" = $4` : '';
    if (filter.vehicleId) params.push(filter.vehicleId);
    const sql = `
      SELECT b.id, b."vehicleId", b."renterId", b."startAt", b."endAt"
        FROM bookings b
       WHERE ${LIVE_BOOKING} ${vehicle}
         AND b."endAt" > $2 AND ($3::timestamptz IS NULL OR b."startAt" < $3)
      UNION ALL
      SELECT b.id, b."vehicleId", b."renterId", c."startAt", c."endAt"
        FROM booking_changes c JOIN bookings b ON b.id = c."bookingId"
       WHERE ${LIVE_CHANGE} ${vehicle}
         AND c."endAt" > $2 AND ($3::timestamptz IS NULL OR c."startAt" < $3)`;
    return (manager ?? this.dataSource.manager).query(sql.replaceAll('$now', '$1'), params);
  }

  async vehicleHasLiveBooking(vehicleId: string): Promise<boolean> {
    const rows: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM bookings b WHERE b."vehicleId" = $2 AND ${LIVE_BOOKING.replaceAll('$now', '$1')} LIMIT 1`,
      [this.clock.now(), vehicleId],
    );
    return rows.length > 0;
  }

  async vehicleHasRentals(vehicleId: string): Promise<boolean> {
    const rows: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM bookings WHERE "vehicleId" = $1 AND "checkedInAt" IS NOT NULL LIMIT 1`,
      [vehicleId],
    );
    return rows.length > 0;
  }

  async userIsEngaged(userId: string): Promise<boolean> {
    const rows: unknown[] = await this.dataSource.query(
      `SELECT 1 FROM bookings b
        WHERE (b."renterId" = $2 OR b."ownerId" = $2)
          AND b.status IN (${sqlList(ENGAGED_STATUSES)})
          AND NOT (b.status = '${BookingStatus.PendingOwner}' AND b."responseDeadline" <= $1)
          AND NOT (b.status = '${BookingStatus.PendingPayment}' AND b."paymentDeadline" <= $1)
        LIMIT 1`,
      [this.clock.now(), userId],
    );
    return rows.length > 0;
  }
}

/** Port de MFC-03 (calendrier, maintenance, archivage). */
@Injectable()
export class OccupancyVehicleBookings extends VehicleBookings {
  constructor(private readonly occupancy: BookingOccupancy) {
    super();
  }

  async overlapping(
    vehicleId: string,
    startAt: Date,
    endAt: Date | null,
    manager?: EntityManager,
  ): Promise<VehicleBookingRef[]> {
    const rows = await this.occupancy.overlapping({ vehicleId }, startAt, endAt, manager);
    return rows.map(({ id, renterId, startAt: start, endAt: end }) => ({
      id,
      renterId,
      startAt: start,
      endAt: end,
    }));
  }

  /** `now` est porté par l'horloge partagée : une réservation échue ne compte plus. */
  hasActiveOrUpcoming(vehicleId: string): Promise<boolean> {
    return this.occupancy.vehicleHasLiveBooking(vehicleId);
  }

  hasHistory(vehicleId: string): Promise<boolean> {
    return this.occupancy.vehicleHasRentals(vehicleId);
  }
}

/** Port de MFC-04 (recherche, favoris). */
@Injectable()
export class OccupancyBookedVehicles extends BookedVehicles {
  constructor(private readonly occupancy: BookingOccupancy) {
    super();
  }

  async overlapping(startAt: Date, endAt: Date): Promise<string[]> {
    const rows = await this.occupancy.overlapping({}, startAt, endAt);
    return [...new Set(rows.map((row) => row.vehicleId))];
  }
}

/** Port de MFC-01 (RM-PROF-006) : réservation en cours ou en litige. */
@Injectable()
export class BookingEngagementChecker extends ActiveEngagementChecker {
  constructor(private readonly occupancy: BookingOccupancy) {
    super();
  }

  hasActiveEngagement(userId: string): Promise<boolean> {
    return this.occupancy.userIsEngaged(userId);
  }
}
