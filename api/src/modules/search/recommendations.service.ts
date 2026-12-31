import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { SettingsService } from '../../settings/settings.service';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { vehicleNotFound } from '../vehicles/vehicles.errors';
import { interpretQuery } from './domain/query-interpreter';
import { planRecommendations, RecommendationReason, TasteFact } from './domain/recommendation';
import { RecommendationDismissal } from './entities/recommendation-dismissal.entity';
import { SearchService } from './search.service';
import { ResultView } from './search.view';

const FACTS = 50;

export interface Recommendation {
  reason: RecommendationReason;
  explanation: string;
  vehicle: ResultView;
}

/** Suggestions de véhicules et recherche en langage courant (MFC-15). */
@Injectable()
export class RecommendationsService {
  constructor(
    @InjectRepository(RecommendationDismissal)
    private readonly dismissals: Repository<RecommendationDismissal>,
    private readonly search: SearchService,
    private readonly settings: SettingsService,
  ) {}

  async forUser(user: AuthUser): Promise<{ items: Recommendation[] }> {
    if (!this.settings.get('features.recommendations')) return { items: [] };
    const wanted = this.settings.get('recommendations.count');
    const [facts, city, excluded] = await Promise.all([
      this.tastes(user.id),
      this.city(user.id),
      this.excluded(user.id),
    ]);
    const [mainCity] = this.settings.get('catalog.cities');
    const items = new Map<string, Recommendation>();
    for (const { input, reason, explanation } of planRecommendations(facts, city, mainCity)) {
      if (items.size >= wanted) break;
      const pageSize = Math.min(wanted + excluded.size, this.settings.get('search.maxPageSize'));
      for (const vehicle of await this.search.find({ ...input, pageSize }, user)) {
        if (items.size >= wanted) break;
        if (excluded.has(vehicle.id) || items.has(vehicle.id)) continue;
        items.set(vehicle.id, { reason, explanation, vehicle });
      }
    }
    return { items: [...items.values()] };
  }

  async dismiss(userId: string, vehicleId: string): Promise<void> {
    if (!(await this.dismissals.manager.existsBy(Vehicle, { id: vehicleId }))) {
      throw vehicleNotFound();
    }
    await this.dismissals.upsert({ userId, vehicleId }, ['userId', 'vehicleId']);
  }

  interpret(text: string) {
    return interpretQuery(text, {
      cities: this.settings.get('catalog.cities'),
      models: this.settings.get('catalog.models'),
      categories: this.settings.get('vehicles.categories'),
      equipment: Object.values(this.settings.get('vehicles.equipmentCatalog')).flat(),
    });
  }

  private tastes(userId: string): Promise<TasteFact[]> {
    return this.dismissals.manager.query(
      `SELECT * FROM (
         SELECT 3 AS weight, v.category, v."dailyPrice", b."createdAt"
           FROM bookings b JOIN vehicles v ON v.id = b."vehicleId" WHERE b."renterId" = $1
         UNION ALL
         SELECT 1, v.category, v."dailyPrice", f."createdAt"
           FROM favorites f JOIN vehicles v ON v.id = f."vehicleId" WHERE f."userId" = $1) facts
        WHERE category = ANY($2::text[]) ORDER BY "createdAt" DESC LIMIT ${FACTS}`,
      [userId, this.settings.get('vehicles.categories')],
    );
  }

  /** Dernière ville cherchée, sinon celle des préférences, sinon celle du profil. */
  private async city(userId: string): Promise<string | null> {
    const [row] = await this.dismissals.manager.query<{ city: string | null }[]>(
      `SELECT COALESCE(
                (SELECT criteria->>'city' FROM search_history
                  WHERE "userId" = $1 AND criteria->>'city' <> '' ORDER BY "searchedAt" DESC LIMIT 1),
                (SELECT search->>'defaultCity' FROM user_preferences WHERE "userId" = $1),
                (SELECT city FROM users WHERE id = $1)) AS city`,
      [userId],
    );
    return row.city;
  }

  /** Ses propres véhicules et ceux qu'il a ignorés. */
  private async excluded(userId: string): Promise<Set<string>> {
    const rows = await this.dismissals.manager.query<{ id: string }[]>(
      `SELECT "vehicleId" AS id FROM recommendation_dismissals WHERE "userId" = $1
       UNION SELECT id FROM vehicles WHERE "ownerId" = $1 AND status = 'PUBLISHED'`,
      [userId],
    );
    return new Set(rows.map(({ id }) => id));
  }
}
