import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { isPubliclyVisible } from '../vehicles/domain/vehicle-status';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehicleCalendarService } from '../vehicles/vehicle-calendar.service';
import { VehiclePricingService } from '../vehicles/vehicle-pricing.service';
import { VehicleViews } from '../vehicles/vehicle-views';
import { comparisonDifferences, validateComparison } from './domain/catalog-rules';
import { parsePeriod, SearchPeriod } from './domain/search-criteria';
import { roundDistanceKm } from './domain/search-ranking';
import { CompareQueryDto } from './search.dto';
import { applySearchRule } from './search.errors';
import { SearchService } from './search.service';
import { VehicleSearchQuery } from './vehicle-search.query';

type PublicVehicle = Awaited<ReturnType<VehicleViews['public']>>;
type Quote = Awaited<ReturnType<VehiclePricingService['publicQuote']>>;

interface Offer {
  quote: Quote | null;
  bookable: boolean;
  unavailableReasons: string[];
}

/**
 * Comparaison côte à côte (MFC-04E). Les données viennent de la fiche publique et du devis de
 * MFC-03 : elles sont donc identiques à celles de la fiche véhicule. Un véhicule qui n'est plus en
 * ligne reste dans la liste, sans données, marqué non réservable.
 */
@Injectable()
export class CompareService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly views: VehicleViews,
    private readonly pricing: VehiclePricingService,
    private readonly calendar: VehicleCalendarService,
    private readonly query: VehicleSearchQuery,
    private readonly search: SearchService,
    private readonly settings: SettingsService,
  ) {}

  async compare(dto: CompareQueryDto) {
    const ids = applySearchRule(() =>
      validateComparison(dto.ids, this.settings.get('search.maxCompared')),
    );
    const period = applySearchRule(() => parsePeriod(dto, this.search.policy(), new Date()));
    const found = await this.vehicles.findBy({ id: In(ids) });
    const listed = found.filter((vehicle) => isPubliclyVisible(vehicle.status));
    const point =
      dto.latitude !== undefined && dto.longitude !== undefined
        ? { latitude: dto.latitude, longitude: dto.longitude }
        : null;
    const distances =
      point && listed.length
        ? await this.query.distances(
            listed.map((v) => v.id),
            point,
          )
        : null;
    const items = await Promise.all(
      ids.map(async (id) => {
        const vehicle = listed.find((candidate) => candidate.id === id);
        if (!vehicle) return { id, listed: false as const, bookable: false, vehicle: null };
        const offer = await this.offer(vehicle, period);
        return {
          id,
          listed: true as const,
          ...offer,
          distanceKm: roundDistanceKm(distances?.get(id) ?? null),
          vehicle: await this.views.public(vehicle),
        };
      }),
    );
    const comparable = items.flatMap((item) =>
      item.vehicle && 'quote' in item
        ? [criteriaOf(item.vehicle, item.quote, item.distanceKm)]
        : [],
    );
    return {
      period: period && { startAt: period.startAt, endAt: period.endAt, days: period.days },
      items,
      differences: comparable.length > 1 ? comparisonDifferences(comparable) : [],
    };
  }

  private async offer(vehicle: Vehicle, period: SearchPeriod | null): Promise<Offer> {
    if (!period) {
      const reasons = await this.calendar.vehicleReasons(vehicle);
      return { quote: null, bookable: reasons.length === 0, unavailableReasons: reasons };
    }
    try {
      const quote = await this.pricing.publicQuote(vehicle.id, {
        startAt: period.startAt.toISOString(),
        endAt: period.endAt.toISOString(),
      });
      return { quote, bookable: quote.available, unavailableReasons: quote.unavailableReasons };
    } catch (error) {
      if (error instanceof DomainError) {
        return { quote: null, bookable: false, unavailableReasons: [error.code] };
      }
      throw error;
    }
  }
}

/** Critères comparés (MFC-04E §4). Caution (D-001) et annulation (MFC-05) viendront plus tard. */
function criteriaOf(vehicle: PublicVehicle, quote: Quote | null, distanceKm: number | null) {
  return {
    dailyPrice: vehicle.pricing.dailyPrice,
    totalAmount: quote?.totalAmount ?? null,
    brand: vehicle.brand,
    model: vehicle.model,
    year: vehicle.year,
    category: vehicle.category,
    transmission: vehicle.transmission,
    energy: vehicle.energy,
    evRangeKm: vehicle.evRangeKm,
    seats: vehicle.seats,
    trunkLitres: vehicle.trunkLitres,
    includedKmPerDay: vehicle.pricing.includedKmPerDay,
    equipment: vehicle.equipment,
    options: vehicle.options.map((option) => option.code),
    city: vehicle.location.city,
    distanceKm,
    ratingAverage: vehicle.rating.average,
    ratingCount: vehicle.rating.count,
    instantBooking: vehicle.instantBooking,
  };
}
