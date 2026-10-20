import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { VehiclePhotoStatus } from '../vehicles/domain/vehicle-photos';
import { isPubliclyVisible, VehicleStatus } from '../vehicles/domain/vehicle-status';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehicleStore } from '../vehicles/vehicle.store';
import { vehicleNotFound } from '../vehicles/vehicles.errors';
import { BookedVehicles } from './booked-vehicles.port';
import { assertBelowLimit, favoriteStatus } from './domain/catalog-rules';
import { Favorite } from './entities/favorite.entity';
import { applySearchRule } from './search.errors';
import { VehicleSearchQuery } from './vehicle-search.query';

const GONE = [VehicleStatus.Archived, VehicleStatus.Deleted];

interface FavoriteRow {
  id: string;
  status: VehicleStatus;
  brand: string;
  model: string;
  year: number;
  countryCode: string | null;
  city: string | null;
  locationLabel: string | null;
  dailyPrice: number | null;
  ratingAverage: string | null;
  ratingCount: number;
  mainPhotoUrl: string | null;
  bookable: boolean;
  addedAt: Date;
}

/**
 * Favoris (MFC-04F), associés au compte et donc synchronisés entre appareils. Ajout et retrait
 * idempotents : l'app peut rejouer une action mise en file d'attente hors ligne.
 */
@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(Favorite) private readonly favorites: Repository<Favorite>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly store: VehicleStore,
    private readonly query: VehicleSearchQuery,
    private readonly booked: BookedVehicles,
    private readonly settings: SettingsService,
  ) {}

  async add(userId: string, vehicleId: string) {
    const vehicle = await this.store.getById(vehicleId);
    if (!isPubliclyVisible(vehicle.status)) throw vehicleNotFound();
    const existing = await this.favorites.findOneBy({ userId, vehicleId });
    if (existing) return { vehicleId, addedAt: existing.createdAt };
    const count = await this.favorites.countBy({ userId });
    applySearchRule(() =>
      assertBelowLimit('FAVORITES_LIMIT_REACHED', count, this.settings.get('search.maxFavorites')),
    );
    await this.favorites.insert({ userId, vehicleId });
    const created = await this.favorites.findOneByOrFail({ userId, vehicleId });
    return { vehicleId, addedAt: created.createdAt };
  }

  async remove(userId: string, vehicleId: string): Promise<void> {
    await this.favorites.delete({ userId, vehicleId });
  }

  /** Favoris parmi une page de résultats, pour afficher le cœur dans le catalogue. */
  async idsAmong(userId: string, vehicleIds: string[]): Promise<Set<string>> {
    const rows = await this.favorites.findBy({ userId, vehicleId: In(vehicleIds) });
    return new Set(rows.map((row) => row.vehicleId));
  }

  async ids(userId: string): Promise<string[]> {
    const rows = await this.favorites
      .createQueryBuilder('f')
      .innerJoin(Vehicle, 'v', 'v.id = f."vehicleId"')
      .select('f."vehicleId"', 'vehicleId')
      .where('f."userId" = :userId', { userId })
      .andWhere('v.status NOT IN (:...gone)', { gone: GONE })
      .orderBy('f."createdAt"', 'DESC')
      .getRawMany<{ vehicleId: string }>();
    return rows.map((row) => row.vehicleId);
  }

  /** Liste avec l'état réel de chaque véhicule ; archivés et supprimés en sont retirés. */
  async list(userId: string) {
    const now = new Date();
    const bookable = this.query.bookableNowExpression(now);
    const rows = await this.vehicles
      .createQueryBuilder('v')
      .innerJoin(Favorite, 'f', 'f."vehicleId" = v.id AND f."userId" = :userId', { userId })
      .select([
        'v.id AS "id"',
        'v.status AS "status"',
        'v.brand AS "brand"',
        'v.model AS "model"',
        'v.year AS "year"',
        'v."countryCode" AS "countryCode"',
        'v.city AS "city"',
        'v."locationLabel" AS "locationLabel"',
        'v."dailyPrice" AS "dailyPrice"',
        'v."ratingAverage" AS "ratingAverage"',
        'v."ratingCount" AS "ratingCount"',
        `(SELECT p.url FROM vehicle_photos p WHERE p."vehicleId" = v.id
          AND p.status = '${VehiclePhotoStatus.Approved}'
          ORDER BY p.position ASC, p."createdAt" ASC LIMIT 1) AS "mainPhotoUrl"`,
        'f."createdAt" AS "addedAt"',
      ])
      .addSelect(`(${bookable.sql})`, 'bookable')
      .setParameters(bookable.parameters)
      .where('v.status NOT IN (:...gone)', { gone: GONE })
      .orderBy('f."createdAt"', 'DESC')
      .getRawMany<FavoriteRow>();
    const bookedNow = new Set(await this.booked.overlapping(now, new Date(now.getTime() + 1)));
    return rows.map((row) => ({
      vehicleId: row.id,
      addedAt: row.addedAt,
      status: favoriteStatus({
        vehicleStatus: row.status,
        bookable: row.bookable,
        bookedNow: bookedNow.has(row.id),
      }),
      vehicle: {
        id: row.id,
        brand: row.brand,
        model: row.model,
        year: Number(row.year),
        mainPhotoUrl: row.mainPhotoUrl,
        location: {
          countryCode: row.countryCode,
          city: row.city,
          locationLabel: row.locationLabel,
        },
        pricing: { currency: 'XOF' as const, dailyPrice: row.dailyPrice },
        rating: {
          average: row.ratingAverage === null ? null : Number(row.ratingAverage),
          count: Number(row.ratingCount),
        },
      },
    }));
  }
}
