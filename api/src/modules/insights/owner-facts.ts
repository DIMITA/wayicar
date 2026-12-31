import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { Booking } from '../bookings/entities/booking.entity';
import { LedgerAccount, LedgerMovement } from '../payments/domain/ledger';
import { localDate } from '../vehicles/domain/vehicle-pricing';
import { VehicleStatus } from '../vehicles/domain/vehicle-status';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { BookingFact, EarningFact, FleetVehicle } from './domain/owner-stats';

export const vehicleLabel = (vehicle: Pick<Vehicle, 'brand' | 'model'>) =>
  `${vehicle.brand} ${vehicle.model}`;

export interface VehicleScope {
  vehicleId?: string;
  category?: string;
}

/** Données validées d'un propriétaire, d'où sortent tous les chiffres (MFC-12G §5). */
@Injectable()
export class OwnerFacts {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  today(): string {
    return localDate(this.clock.now(), this.timezone());
  }

  timezone(): string {
    return this.settings.get('bookings.defaultTimezone');
  }

  /** Véhicules archivés compris : leur historique reste consultable. */
  vehicles(ownerId: string, scope: VehicleScope = {}): Promise<Vehicle[]> {
    return this.db.getRepository(Vehicle).find({
      where: {
        ownerId,
        ...(scope.vehicleId && { id: scope.vehicleId }),
        ...(scope.category && { category: scope.category }),
      },
      order: { createdAt: 'ASC' },
    });
  }

  /** Présence au catalogue, base du taux d'occupation. */
  fleet(vehicles: Vehicle[]): FleetVehicle[] {
    return vehicles
      .filter((vehicle) => vehicle.publishedAt)
      .map((vehicle) => {
        const left = vehicle.archivedAt ?? vehicle.deletedAt;
        const gone = [VehicleStatus.Archived, VehicleStatus.Deleted].includes(vehicle.status);
        return {
          id: vehicle.id,
          since: localDate(vehicle.publishedAt!, this.timezone()),
          until: gone && left ? localDate(left, this.timezone()) : null,
        };
      });
  }

  bookings(ownerId: string, vehicles: Vehicle[]): Promise<BookingFact[]> {
    if (!vehicles.length) return Promise.resolve([]);
    return this.db.getRepository(Booking).find({
      where: { ownerId, vehicleId: In(vehicles.map((vehicle) => vehicle.id)) },
      select: {
        id: true,
        vehicleId: true,
        status: true,
        instantBooking: true,
        createdAt: true,
        acceptedAt: true,
        refusedAt: true,
        confirmedAt: true,
        cancelledAt: true,
        cancelledBy: true,
        startAt: true,
        endAt: true,
      },
    });
  }

  /**
   * Part du propriétaire, lue dans le grand livre au jour du mouvement : un remboursement vient en
   * déduction le jour où il a lieu. Les retenues de caution ne sont pas un revenu.
   */
  async earnings(ownerId: string, vehicles: Vehicle[]): Promise<EarningFact[]> {
    if (!vehicles.length) return [];
    return this.db.query<EarningFact[]>(
      `SELECT to_char(e."createdAt" AT TIME ZONE $2, 'YYYY-MM-DD') AS date,
              b."vehicleId" AS "vehicleId",
              COALESCE(-SUM(e.amount) FILTER (
                WHERE e.account = $3 AND e.movement IN ($5, $6)), 0)::float8 AS net,
              COALESCE(-SUM(e.amount) FILTER (WHERE e.account = $4), 0)::float8 AS commission,
              COALESCE(SUM(e.amount) FILTER (
                WHERE e.account = $3 AND e.movement = $6), 0)::float8 AS fees
         FROM ledger_entries e
         JOIN bookings b ON b.id = e."bookingId"
        WHERE b."ownerId" = $1 AND b."vehicleId" = ANY($7)
          AND (e.account = $4 OR (e.account = $3 AND e.movement IN ($5, $6)))
        GROUP BY 1, 2`,
      [
        ownerId,
        this.timezone(),
        LedgerAccount.OwnerPayable,
        LedgerAccount.PlatformCommission,
        LedgerMovement.OwnerEarning,
        LedgerMovement.ProviderFee,
        vehicles.map((vehicle) => vehicle.id),
      ],
    );
  }
}
