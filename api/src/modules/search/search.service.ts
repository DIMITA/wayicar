import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { SettingsService } from '../../settings/settings.service';
import { timezoneOf } from '../vehicles/domain/vehicle-details';
import { localDate, leadDaysBetween, rentalDates } from '../vehicles/domain/vehicle-pricing';
import { VehiclePriceRule } from '../vehicles/entities/vehicle-price-rule.entity';
import { VehiclePricingService } from '../vehicles/vehicle-pricing.service';
import { BookedVehicles } from './booked-vehicles.port';
import { parseCriteria, SearchCriteria, SearchInput, SearchPolicy } from './domain/search-criteria';
import { periodPrice, promotionActive } from './domain/search-pricing';
import { listingBadges } from './domain/search-ranking';
import { FavoritesService } from './favorites.service';
import { SearchHistoryService } from './search-history.service';
import { applySearchRule } from './search.errors';
import { ResultView, toResultView } from './search.view';
import { SearchContext, SearchRow, VehicleSearchQuery } from './vehicle-search.query';

/** Recherche, catalogue, carte et compteurs de filtres (MFC-04A à MFC-04D). */
@Injectable()
export class SearchService {
  constructor(
    @InjectRepository(VehiclePriceRule) private readonly rules: Repository<VehiclePriceRule>,
    private readonly query: VehicleSearchQuery,
    private readonly booked: BookedVehicles,
    private readonly pricing: VehiclePricingService,
    private readonly favorites: FavoritesService,
    private readonly history: SearchHistoryService,
    private readonly settings: SettingsService,
  ) {}

  policy(): SearchPolicy {
    const get = this.settings.get.bind(this.settings);
    return {
      defaultRadiusKm: get('search.defaultRadiusKm'),
      maxRadiusKm: get('search.maxRadiusKm'),
      defaultPageSize: get('search.defaultPageSize'),
      maxPageSize: get('search.maxPageSize'),
      maxResultWindow: get('search.maxResultWindow'),
      pastStartToleranceMinutes: get('search.pastStartToleranceMinutes'),
      horizonDays: get('vehicles.calendarHorizonDays'),
      mapMaxSpanDegrees: get('search.mapMaxSpanDegrees'),
      categories: get('vehicles.categories'),
      equipment: Object.values(get('vehicles.equipmentCatalog')).flat(),
    };
  }

  criteria(input: SearchInput, now = new Date()): SearchCriteria {
    return applySearchRule(() => parseCriteria(input, this.policy(), now));
  }

  async search(input: SearchInput, user: AuthUser | null) {
    const now = new Date();
    const criteria = this.criteria(input, now);
    const ctx = await this.context(criteria, now);
    const rows = await this.query.search(criteria, ctx);
    const total = rows[0]?.total ?? (criteria.page > 1 ? await this.query.count(criteria, ctx) : 0);
    const results = await this.present(rows, criteria, now, user);
    if (user && criteria.page === 1) await this.history.record(user.id, input);
    return {
      page: criteria.page,
      pageSize: criteria.pageSize,
      total,
      radiusKm: criteria.radiusKm,
      results,
      alternatives: total === 0 ? await this.alternatives(criteria, ctx, now, user) : null,
    };
  }

  /** Résultats seuls, sans historique ni comptage : recommandations (MFC-15). */
  async find(input: SearchInput, user: AuthUser): Promise<ResultView[]> {
    const now = new Date();
    const criteria = this.criteria(input, now);
    const rows = await this.query.search(criteria, await this.context(criteria, now));
    return this.present(rows, criteria, now, user);
  }

  /** Points légers pour la carte ; le regroupement des marqueurs est fait par l'app. */
  async map(input: SearchInput) {
    const now = new Date();
    const criteria = this.criteria(input, now);
    const limit = this.settings.get('search.mapMaxPoints');
    const points = await this.query.mapPoints(criteria, await this.context(criteria, now), limit);
    const total = points[0]?.total ?? 0;
    return {
      total,
      truncated: total > points.length,
      points: points.map((point) => ({
        id: point.id,
        latitude: point.approxLatitude,
        longitude: point.approxLongitude,
        dailyPrice: point.dailyPrice,
      })),
    };
  }

  async facets(input: SearchInput) {
    const now = new Date();
    const criteria = this.criteria(input, now);
    return this.query.facets(criteria, await this.context(criteria, now));
  }

  private async context(criteria: SearchCriteria, now: Date): Promise<SearchContext> {
    const period = criteria.period ?? { startAt: now, endAt: new Date(now.getTime() + 1) };
    return { now, bookedIds: await this.booked.overlapping(period.startAt, period.endAt) };
  }

  /** « Une recherche sans résultat propose des alternatives proches » (MFC-04A §6) : rayon élargi. */
  private async alternatives(
    criteria: SearchCriteria,
    ctx: SearchContext,
    now: Date,
    user: AuthUser | null,
  ) {
    const maxRadiusKm = this.settings.get('search.maxRadiusKm');
    if (criteria.page !== 1 || criteria.radiusKm === null || criteria.radiusKm >= maxRadiusKm) {
      return null;
    }
    const wider = {
      ...criteria,
      radiusKm: maxRadiusKm,
      pageSize: this.settings.get('search.alternativesCount'),
    };
    const rows = await this.query.search(wider, ctx);
    if (!rows.length) return null;
    return {
      reason: 'WIDER_AREA' as const,
      radiusKm: maxRadiusKm,
      results: await this.present(rows, wider, now, user),
    };
  }

  private async present(
    rows: SearchRow[],
    criteria: SearchCriteria,
    now: Date,
    user: AuthUser | null,
  ): Promise<ResultView[]> {
    if (!rows.length) return [];
    const ids = rows.map((row) => row.id);
    const rules = await this.rules.findBy({ vehicleId: In(ids) });
    const favorites = user ? await this.favorites.idsAmong(user.id, ids) : null;
    const policy = this.pricing.policy();
    const newListingDays = this.settings.get('search.newListingDays');
    const { period } = criteria;
    const halfDay = period !== null && this.pricing.isHalfDay(period.startAt, period.endAt);
    const leadDays = period ? leadDaysBetween(now, period.startAt) : undefined;
    return rows.map((row) => {
      const timezone = timezoneOf(row.countryCode);
      const ownRules = rules.filter((rule) => rule.vehicleId === row.id);
      const dates = criteria.period
        ? rentalDates(criteria.period.startAt, criteria.period.days, timezone)
        : [localDate(now, timezone)];
      return toResultView(row, {
        periodPrice: criteria.period
          ? periodPrice({ terms: row, rules: ownRules, dates, policy, halfDay, leadDays })
          : null,
        badges: listingBadges(
          { ...row, promotionActive: promotionActive(ownRules, dates) },
          now,
          newListingDays,
        ),
        favorite: favorites ? favorites.has(row.id) : null,
      });
    });
  }
}
