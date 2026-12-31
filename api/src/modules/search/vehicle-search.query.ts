import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { isoDate } from '../kyc/kyc-file.store';
import { KycStatus, UserStatus } from '../users/entities/user.entity';
import { VehicleDocumentStatus } from '../vehicles/domain/vehicle-documents';
import { MaintenanceState } from '../vehicles/domain/vehicle-maintenance';
import { AutomaticDiscounts } from '../vehicles/domain/vehicle-pricing';
import { VehiclePhotoStatus } from '../vehicles/domain/vehicle-photos';
import { VehicleStatus } from '../vehicles/domain/vehicle-status';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { SearchCriteria, SearchFilters, SearchSort } from './domain/search-criteria';
import { MAX_RATING } from './domain/search-ranking';
import { publicCoordinate, snappedLocation } from '../vehicles/public-location';

/** Mètres par degré de latitude : marge du pré-filtre indexé autour de la position publique. */
const METERS_PER_DEGREE = 111_320;

export interface SearchContext {
  now: Date;
  /** Véhicules réservés sur la période (port MFC-05). */
  bookedIds: string[];
}

export interface SearchRow {
  id: string;
  brand: string;
  model: string;
  year: number;
  category: string | null;
  transmission: string | null;
  energy: string | null;
  seats: number | null;
  equipment: string[];
  countryCode: string | null;
  city: string | null;
  locationLabel: string | null;
  approxLatitude: number | null;
  approxLongitude: number | null;
  distanceMeters: number | null;
  dailyPrice: number;
  halfDayPrice: number | null;
  weekendPrice: number | null;
  automaticDiscounts: AutomaticDiscounts | null;
  delivery: boolean;
  weeklyDiscountPercent: number;
  monthlyDiscountPercent: number;
  minRentalDays: number;
  maxRentalDays: number | null;
  includedKmPerDay: number | null;
  instantBooking: boolean;
  publishedAt: Date | null;
  ratingAverage: number | null;
  ratingCount: number;
  mainPhotoUrl: string | null;
  total: number;
}

export interface MapRow {
  id: string;
  approxLatitude: number;
  approxLongitude: number;
  dailyPrice: number;
  total: number;
}

type FacetKey = 'categories' | 'energies' | 'transmissions' | 'instantBooking';

const FACET_COLUMNS: Record<FacetKey, string> = {
  categories: 'v.category',
  energies: 'v.energy',
  transmissions: 'v.transmission',
  instantBooking: 'v."instantBooking"',
};

export type FacetCounts = Record<FacetKey, Record<string, number>>;

const float = (value: unknown) => (value === null || value === undefined ? null : Number(value));

/**
 * Recherche du catalogue (MFC-04) en une requête : éligibilité (annonce publiée, documents valides,
 * propriétaire vérifié et actif, calendrier libre), lieu, filtres, tri et pagination.
 *
 * Confidentialité (MFC-04D §6) : la position publique est la position exacte calée sur une grille
 * (`search.publicLocationGridDegrees`). Rayon, zone de carte, distance et tri portent sur cette
 * position publique : ni la distance affichée ni le filtre ne permettent de trianguler l'adresse.
 * L'index GiST sur la position exacte sert de pré-filtre, élargi d'une marge d'une maille.
 */
@Injectable()
export class VehicleSearchQuery {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly settings: SettingsService,
  ) {}

  async search(criteria: SearchCriteria, ctx: SearchContext): Promise<SearchRow[]> {
    const qb = this.base(criteria, ctx);
    this.applyFilters(qb, criteria.filters);
    qb.select(this.cardColumns(criteria))
      .addSelect('COUNT(*) OVER ()', 'total')
      .offset((criteria.page - 1) * criteria.pageSize)
      .limit(criteria.pageSize);
    this.applySort(qb, criteria, ctx.now);
    const rows = await qb.getRawMany<Record<string, unknown>>();
    return rows.map((row) => this.toSearchRow(row));
  }

  async count(criteria: SearchCriteria, ctx: SearchContext): Promise<number> {
    const qb = this.base(criteria, ctx);
    this.applyFilters(qb, criteria.filters);
    return qb.getCount();
  }

  async mapPoints(criteria: SearchCriteria, ctx: SearchContext, limit: number): Promise<MapRow[]> {
    const qb = this.base(criteria, ctx).andWhere('v.location IS NOT NULL');
    this.applyFilters(qb, criteria.filters);
    const rows = await qb
      .select('v.id', 'id')
      .addSelect(this.publicCoordinate('Y'), 'approxLatitude')
      .addSelect(this.publicCoordinate('X'), 'approxLongitude')
      .addSelect('v."dailyPrice"', 'dailyPrice')
      .addSelect('COUNT(*) OVER ()', 'total')
      .orderBy('v."dailyPrice"', 'ASC')
      .addOrderBy('v.id', 'ASC')
      .limit(limit)
      .getRawMany<Record<string, unknown>>();
    return rows.map((row) => ({
      id: String(row.id),
      approxLatitude: Number(row.approxLatitude),
      approxLongitude: Number(row.approxLongitude),
      dailyPrice: Number(row.dailyPrice),
      total: Number(row.total),
    }));
  }

  /**
   * Nombre de résultats par valeur de filtre (MFC-04B §3). Chaque facette ignore son propre filtre
   * et applique tous les autres : le chiffre affiché est celui qu'obtiendrait l'utilisateur.
   */
  async facets(criteria: SearchCriteria, ctx: SearchContext): Promise<FacetCounts> {
    const qb = this.base(criteria, ctx);
    const keys = Object.keys(FACET_COLUMNS) as FacetKey[];
    this.applyFilters(qb, criteria.filters, keys);
    const conditions = this.facetConditions(qb, criteria.filters);
    const countPerFacet = keys.map((key) => {
      const others = keys.flatMap((other) =>
        other !== key && conditions[other] ? [conditions[other]] : [],
      );
      const filter = others.length ? others.join(' AND ') : 'TRUE';
      return `COUNT(*) FILTER (WHERE ${filter}) AS "c_${key}"`;
    });
    const rows = await qb
      .select(keys.map((key) => `${FACET_COLUMNS[key]} AS "${key}"`).join(', '))
      .addSelect(keys.map((key) => `GROUPING(${FACET_COLUMNS[key]}) AS "g_${key}"`).join(', '))
      .addSelect(countPerFacet.join(', '))
      .groupBy(`GROUPING SETS (${keys.map((key) => `(${FACET_COLUMNS[key]})`).join(', ')})`)
      .getRawMany<Record<string, unknown>>();
    const counts: FacetCounts = {
      categories: {},
      energies: {},
      transmissions: {},
      instantBooking: {},
    };
    for (const row of rows) {
      const key = keys.find((candidate) => Number(row[`g_${candidate}`]) === 0);
      const value = key ? (row[key] as string | boolean | null) : null;
      const count = key ? Number(row[`c_${key}`]) : 0;
      if (!key || value === null || !count) continue;
      counts[key][String(value)] = count;
    }
    return counts;
  }

  /** Distances publiques (en mètres) entre un point et des véhicules, pour le comparateur. */
  async distances(ids: string[], point: { latitude: number; longitude: number }) {
    const rows = await this.vehicles
      .createQueryBuilder('v')
      .select('v.id', 'id')
      .addSelect(`ST_Distance(${this.snapped()}::geography, ${this.origin()})`, 'distance')
      .where('v.id IN (:...ids)', { ids })
      .andWhere('v.location IS NOT NULL')
      .setParameters(this.originParameters(point))
      .getRawMany<{ id: string; distance: string }>();
    return new Map(rows.map((row) => [row.id, Number(row.distance)]));
  }

  /**
   * Conditions d'éligibilité réutilisées par les favoris : le véhicule est-il réservable sur
   * l'instant présent ? Sous forme d'expression SQL booléenne, avec ses paramètres.
   */
  bookableNowExpression(now: Date): { sql: string; parameters: Record<string, unknown> } {
    const qb = this.vehicles.createQueryBuilder('v');
    const conditions = this.eligibilityConditions(qb, { startAt: now, endAt: plusOneMs(now) }, now);
    return { sql: conditions.join(' AND '), parameters: qb.getParameters() };
  }

  private base(criteria: SearchCriteria, ctx: SearchContext): SelectQueryBuilder<Vehicle> {
    const qb = this.vehicles
      .createQueryBuilder('v')
      .where(`v.status = '${VehicleStatus.Published}'`)
      .andWhere('v."dailyPrice" IS NOT NULL');
    const period = criteria.period ?? { startAt: ctx.now, endAt: plusOneMs(ctx.now) };
    for (const condition of this.eligibilityConditions(qb, period, ctx.now)) qb.andWhere(condition);
    if (ctx.bookedIds.length)
      qb.andWhere('v.id NOT IN (:...bookedIds)', { bookedIds: ctx.bookedIds });
    if (criteria.period) {
      qb.andWhere(
        `CAST(:requestedStart AS timestamptz) >= CAST(:noticeFrom AS timestamptz) + v."minNoticeHours" * interval '1 hour'`,
        { requestedStart: criteria.period.startAt, noticeFrom: ctx.now },
      );
      qb.andWhere(
        'v."minRentalDays" <= :days AND (v."maxRentalDays" IS NULL OR v."maxRentalDays" >= :days)',
        { days: criteria.period.days },
      );
    }
    this.applyLocation(qb, criteria);
    return qb;
  }

  /** MFC-03 : documents obligatoires validés et en cours de validité, KYC propriétaire, calendrier. */
  private eligibilityConditions(
    qb: SelectQueryBuilder<Vehicle>,
    period: { startAt: Date; endAt: Date },
    now: Date,
  ): string[] {
    qb.setParameters({
      kycVerified: KycStatus.Verified,
      ownerActive: UserStatus.Active,
      documentAccepted: VehicleDocumentStatus.Accepted,
      maintenanceClosed: MaintenanceState.Closed,
      today: isoDate(now),
      periodStart: period.startAt,
      periodEnd: period.endAt,
    });
    const documents = this.settings.get('vehicles.requiredDocuments').map((type, index) => {
      qb.setParameter(`requiredDocument${index}`, type);
      return `EXISTS (SELECT 1 FROM vehicle_documents d WHERE d."vehicleId" = v.id
        AND d.type = :requiredDocument${index} AND d.status = :documentAccepted
        AND (d."expiryDate" IS NULL OR d."expiryDate" >= :today))`;
    });
    return [
      `EXISTS (SELECT 1 FROM users owner WHERE owner.id = v."ownerId"
        AND owner."kycStatus" = :kycVerified AND owner.status = :ownerActive)`,
      ...documents,
      `NOT EXISTS (SELECT 1 FROM vehicle_blocks b WHERE b."vehicleId" = v.id
        AND b."startAt" < :periodEnd AND b."endAt" > :periodStart)`,
      `NOT EXISTS (SELECT 1 FROM vehicle_maintenances m WHERE m."vehicleId" = v.id
        AND m.state <> :maintenanceClosed AND m."startAt" < :periodEnd
        AND (m."endAt" IS NULL OR m."endAt" > :periodStart))`,
    ];
  }

  private applyLocation(qb: SelectQueryBuilder<Vehicle>, criteria: SearchCriteria): void {
    const grid = this.grid();
    qb.setParameter('grid', grid);
    if (criteria.area) {
      const { minLatitude, minLongitude, maxLatitude, maxLongitude } = criteria.area;
      qb.andWhere(
        'v.location && ST_MakeEnvelope(:areaWest, :areaSouth, :areaEast, :areaNorth, 4326)::geography',
        {
          areaWest: minLongitude - grid,
          areaSouth: minLatitude - grid,
          areaEast: maxLongitude + grid,
          areaNorth: maxLatitude + grid,
        },
      )
        .andWhere(`ST_Y(${this.snapped()}) BETWEEN :minLatitude AND :maxLatitude`, {
          minLatitude,
          maxLatitude,
        })
        .andWhere(`ST_X(${this.snapped()}) BETWEEN :minLongitude AND :maxLongitude`, {
          minLongitude,
          maxLongitude,
        });
    }
    if (criteria.point) qb.setParameters(this.originParameters(criteria.point));
    if (criteria.point && criteria.radiusKm !== null) {
      qb.setParameters({
        radiusMeters: criteria.radiusKm * 1000,
        prefilterMeters: criteria.radiusKm * 1000 + grid * METERS_PER_DEGREE,
      });
      qb.andWhere(`ST_DWithin(v.location, ${this.origin()}, :prefilterMeters)`).andWhere(
        `ST_DWithin(${this.snapped()}::geography, ${this.origin()}, :radiusMeters)`,
      );
    }
    if (criteria.city) qb.andWhere('lower(v.city) = lower(:city)', { city: criteria.city });
    if (criteria.countryCode) {
      qb.andWhere('v."countryCode" = :countryCode', { countryCode: criteria.countryCode });
    }
  }

  private applyFilters(
    qb: SelectQueryBuilder<Vehicle>,
    filters: SearchFilters,
    skipFacets: FacetKey[] = [],
  ): void {
    const where = (condition: string, parameters: Record<string, unknown>) =>
      qb.andWhere(condition, parameters);
    if (filters.minPrice !== null)
      where('v."dailyPrice" >= :minPrice', { minPrice: filters.minPrice });
    if (filters.maxPrice !== null)
      where('v."dailyPrice" <= :maxPrice', { maxPrice: filters.maxPrice });
    if (filters.brand) where('lower(v.brand) = lower(:brand)', { brand: filters.brand });
    if (filters.model) where('lower(v.model) = lower(:model)', { model: filters.model });
    if (filters.minSeats !== null) where('v.seats >= :minSeats', { minSeats: filters.minSeats });
    if (filters.minIncludedKmPerDay !== null) {
      where('(v."includedKmPerDay" IS NULL OR v."includedKmPerDay" >= :minKm)', {
        minKm: filters.minIncludedKmPerDay,
      });
    }
    if (filters.minRating !== null) {
      where('v."ratingAverage" >= :minRating', { minRating: filters.minRating });
    }
    if (filters.minReviews !== null) {
      where('v."ratingCount" >= :minReviews', { minReviews: filters.minReviews });
    }
    if (filters.delivery !== null) {
      qb.andWhere(`v.delivery IS ${filters.delivery ? 'NOT NULL' : 'NULL'}`);
    }
    if (filters.equipment.length) {
      where('v.equipment @> ARRAY[:...equipment]::varchar[]', { equipment: filters.equipment });
    }
    const facets = this.facetConditions(qb, filters);
    for (const [key, condition] of Object.entries(facets) as [FacetKey, string | null][]) {
      if (condition && !skipFacets.includes(key)) qb.andWhere(condition);
    }
  }

  private facetConditions(
    qb: SelectQueryBuilder<Vehicle>,
    filters: SearchFilters,
  ): Record<FacetKey, string | null> {
    qb.setParameters({
      facetCategories: filters.categories,
      facetEnergies: filters.energies,
      facetTransmissions: filters.transmissions,
      facetInstantBooking: filters.instantBooking,
    });
    return {
      categories: filters.categories.length ? 'v.category IN (:...facetCategories)' : null,
      energies: filters.energies.length ? 'v.energy IN (:...facetEnergies)' : null,
      transmissions: filters.transmissions.length
        ? 'v.transmission IN (:...facetTransmissions)'
        : null,
      instantBooking:
        filters.instantBooking === null ? null : 'v."instantBooking" = :facetInstantBooking',
    };
  }

  private applySort(qb: SelectQueryBuilder<Vehicle>, criteria: SearchCriteria, now: Date): void {
    switch (criteria.sort) {
      case SearchSort.PriceAsc:
        qb.orderBy('v."dailyPrice"', 'ASC');
        break;
      case SearchSort.PriceDesc:
        qb.orderBy('v."dailyPrice"', 'DESC');
        break;
      case SearchSort.Distance:
        qb.orderBy('"distanceMeters"', 'ASC', 'NULLS LAST');
        break;
      case SearchSort.Rating:
        qb.orderBy('v."ratingAverage"', 'DESC', 'NULLS LAST').addOrderBy('v."ratingCount"', 'DESC');
        break;
      case SearchSort.Newest:
        qb.orderBy('v."publishedAt"', 'DESC', 'NULLS LAST');
        break;
      default:
        qb.addSelect(this.relevance(qb, criteria, now), 'relevance').orderBy('relevance', 'DESC');
    }
    qb.addOrderBy('v.id', 'ASC');
  }

  /** Reproduit relevanceSignals / relevanceScore (domain/search-ranking.ts). */
  private relevance(qb: SelectQueryBuilder<Vehicle>, criteria: SearchCriteria, now: Date): string {
    const weights = this.settings.get('search.relevanceWeights');
    const newListingDays = this.settings.get('search.newListingDays');
    qb.setParameters({
      wProximity: weights.proximity,
      wRating: weights.rating,
      wInstant: weights.instantBooking,
      wFreshness: weights.freshness,
      freshSince: new Date(now.getTime() - newListingDays * 86_400_000),
    });
    const proximity =
      criteria.point && criteria.radiusKm
        ? `GREATEST(0, 1 - ${this.distance()} / :radiusMeters::float8)`
        : '0';
    return `(:wProximity::float8 * ${proximity}
      + :wRating::float8 * COALESCE(v."ratingAverage", 0) / ${MAX_RATING}
      + :wInstant::float8 * (CASE WHEN v."instantBooking" THEN 1 ELSE 0 END)
      + :wFreshness::float8 * (CASE WHEN v."publishedAt" >= :freshSince THEN 1 ELSE 0 END))`;
  }

  private cardColumns(criteria: SearchCriteria): string[] {
    return [
      'v.id AS "id"',
      'v.brand AS "brand"',
      'v.model AS "model"',
      'v.year AS "year"',
      'v.category AS "category"',
      'v.transmission AS "transmission"',
      'v.energy AS "energy"',
      'v.seats AS "seats"',
      'v.equipment AS "equipment"',
      'v."countryCode" AS "countryCode"',
      'v.city AS "city"',
      'v."locationLabel" AS "locationLabel"',
      `${this.publicCoordinate('Y')} AS "approxLatitude"`,
      `${this.publicCoordinate('X')} AS "approxLongitude"`,
      `${criteria.point ? this.distance() : 'NULL'} AS "distanceMeters"`,
      'v."dailyPrice" AS "dailyPrice"',
      'v."halfDayPrice" AS "halfDayPrice"',
      'v."weekendPrice" AS "weekendPrice"',
      'v."automaticDiscounts" AS "automaticDiscounts"',
      '(v.delivery IS NOT NULL) AS "delivery"',
      'v."weeklyDiscountPercent" AS "weeklyDiscountPercent"',
      'v."monthlyDiscountPercent" AS "monthlyDiscountPercent"',
      'v."minRentalDays" AS "minRentalDays"',
      'v."maxRentalDays" AS "maxRentalDays"',
      'v."includedKmPerDay" AS "includedKmPerDay"',
      'v."instantBooking" AS "instantBooking"',
      'v."publishedAt" AS "publishedAt"',
      'v."ratingAverage" AS "ratingAverage"',
      'v."ratingCount" AS "ratingCount"',
      `(SELECT p.url FROM vehicle_photos p WHERE p."vehicleId" = v.id
        AND p.status = '${VehiclePhotoStatus.Approved}'
        ORDER BY p.position ASC, p."createdAt" ASC LIMIT 1) AS "mainPhotoUrl"`,
    ];
  }

  private toSearchRow(row: Record<string, unknown>): SearchRow {
    return {
      ...(row as unknown as SearchRow),
      year: Number(row.year),
      seats: float(row.seats),
      approxLatitude: float(row.approxLatitude),
      approxLongitude: float(row.approxLongitude),
      distanceMeters: float(row.distanceMeters),
      dailyPrice: Number(row.dailyPrice),
      halfDayPrice: float(row.halfDayPrice),
      weekendPrice: float(row.weekendPrice),
      weeklyDiscountPercent: Number(row.weeklyDiscountPercent),
      monthlyDiscountPercent: Number(row.monthlyDiscountPercent),
      minRentalDays: Number(row.minRentalDays),
      maxRentalDays: float(row.maxRentalDays),
      includedKmPerDay: float(row.includedKmPerDay),
      ratingAverage: float(row.ratingAverage),
      ratingCount: Number(row.ratingCount),
      publishedAt: row.publishedAt ? new Date(row.publishedAt as string) : null,
      total: Number(row.total),
    };
  }

  private grid(): number {
    return this.settings.get('search.publicLocationGridDegrees');
  }

  private snapped(): string {
    return snappedLocation('v');
  }

  private publicCoordinate(axis: 'X' | 'Y'): string {
    return publicCoordinate('v', axis);
  }

  private origin(): string {
    return 'ST_SetSRID(ST_MakePoint(:originLongitude, :originLatitude), 4326)::geography';
  }

  private originParameters(point: { latitude: number; longitude: number }) {
    return { originLatitude: point.latitude, originLongitude: point.longitude, grid: this.grid() };
  }

  private distance(): string {
    return `ST_Distance(${this.snapped()}::geography, ${this.origin()})`;
  }
}

const plusOneMs = (date: Date) => new Date(date.getTime() + 1);
