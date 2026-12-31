import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, MoreThan, Not, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { BookingStatus } from '../bookings/domain/booking-status';
import { Booking } from '../bookings/entities/booking.entity';
import { COUNTED_PHOTO_STATUSES } from '../vehicles/domain/vehicle-photos';
import { PriceRuleKind } from '../vehicles/domain/vehicle-pricing';
import { VehicleStatus } from '../vehicles/domain/vehicle-status';
import { VehiclePhoto } from '../vehicles/entities/vehicle-photo.entity';
import { VehiclePriceRule } from '../vehicles/entities/vehicle-price-rule.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehiclePricingService } from '../vehicles/vehicle-pricing.service';
import { VehicleStore } from '../vehicles/vehicle.store';
import { VehiclePricingDto } from '../vehicles/vehicles.dto';
import {
  Advice,
  AdviceAction,
  adviceFor,
  forecast,
  simulate,
  VehicleSituation,
} from './domain/owner-advice';
import {
  acceptance,
  addDays,
  BookingFact,
  earningsTotals,
  earningsWithin,
  FleetVehicle,
  medianOf,
  occupancy,
  responseMinutes,
} from './domain/owner-stats';
import { OwnerAdviceDecision } from './entities/owner-insights.entity';
import { SimulationDto } from './insights.dto';
import { adviceOutdated, adviceWithoutAction, priceNotSet } from './insights.errors';
import { OwnerFacts, vehicleLabel } from './owner-facts';
import { OwnerStatisticsService } from './owner-statistics.service';

const DAY_MS = 86_400_000;
const PAST_DAYS = 90;
const NEXT_DAYS = 30;
const HISTORY_LIMIT = 50;

/** Conseils, prévisions et simulations (MFC-12O). Rien ne change sans l'accord du propriétaire. */
@Injectable()
export class OwnerAdviceService {
  constructor(
    @InjectRepository(OwnerAdviceDecision)
    private readonly decisions: Repository<OwnerAdviceDecision>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(VehiclePhoto) private readonly photos: Repository<VehiclePhoto>,
    @InjectRepository(VehiclePriceRule) private readonly rules: Repository<VehiclePriceRule>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    private readonly facts: OwnerFacts,
    private readonly stats: OwnerStatisticsService,
    private readonly pricing: VehiclePricingService,
    private readonly store: VehicleStore,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async advice(ownerId: string) {
    const snoozeMs = this.settings.get('insights.adviceSnoozeDays') * DAY_MS;
    const decided = await this.decisions.findBy({
      ownerId,
      decidedAt: MoreThan(new Date(this.clock.now().getTime() - snoozeMs)),
    });
    const hidden = new Set(decided.map((decision) => decision.key));
    const items = (await this.compute(ownerId)).filter((item) => !hidden.has(item.key));
    return { items };
  }

  history(ownerId: string): Promise<OwnerAdviceDecision[]> {
    return this.decisions.find({
      where: { ownerId },
      order: { decidedAt: 'DESC' },
      take: HISTORY_LIMIT,
    });
  }

  /** Le conseil est recalculé : une situation qui a changé n'applique plus l'ancien réglage. */
  async decide(ownerId: string, key: string, apply: boolean): Promise<OwnerAdviceDecision> {
    const { items } = await this.advice(ownerId);
    const advice = items.find((item) => item.key === key);
    if (!advice) throw adviceOutdated();
    if (apply) {
      if (!advice.action || !advice.vehicleId) throw adviceWithoutAction();
      await this.applyTo(ownerId, advice.vehicleId, advice.action);
    }
    return this.decisions.save(
      this.decisions.create({ ...advice, ownerId, applied: apply, decidedAt: this.clock.now() }),
    );
  }

  async forecast(ownerId: string, days: number, vehicleId?: string) {
    const data = await this.stats.load(ownerId, { vehicleId });
    const today = this.facts.today();
    const past = { from: addDays(today, -PAST_DAYS), to: addDays(today, -1) };
    const next = { from: addDays(today, 1), to: addDays(today, days) };
    const listed = data.vehicles.filter((vehicle) => vehicle.status === VehicleStatus.Published);
    const pastUse = occupancy(data.bookings, data.fleet, past);
    const secured = await this.bookings.find({
      where: {
        ownerId,
        vehicleId: In(data.vehicles.map((vehicle) => vehicle.id)),
        status: BookingStatus.Confirmed,
      },
      select: { id: true, startAt: true, ownerPayoutAmount: true },
    });
    const horizon = this.clock.now().getTime() + days * DAY_MS;
    return {
      currency: 'XOF' as const,
      ...forecast({
        days,
        vehicles: listed.length,
        securedNet: secured
          .filter((booking) => booking.startAt.getTime() <= horizon)
          .reduce((sum, booking) => sum + booking.ownerPayoutAmount, 0),
        securedDays: occupancy(data.bookings, data.fleet, next).rentedDays,
        pastNet: earningsTotals(earningsWithin(data.earnings, past)).net,
        pastRentedDays: pastUse.rentedDays,
        pastAvailableDays: pastUse.availableDays,
      }),
      method:
        'Réservations déjà payées, plus les jours libres au rythme et au revenu moyen des 90 derniers jours.',
    };
  }

  async simulate(ownerId: string, dto: SimulationDto) {
    const vehicle = await this.store.getOwned(ownerId, dto.vehicleId);
    if (vehicle.dailyPrice === null) throw priceNotSet();
    const { bookings, fleet } = await this.stats.load(ownerId, { vehicleId: vehicle.id });
    const today = this.facts.today();
    const past = { from: addDays(today, -PAST_DAYS), to: addDays(today, -1) };
    const usual = occupancy(bookings, fleet, past).percent ?? 0;
    const median = await this.marketMedian(vehicle);
    return {
      currency: 'XOF' as const,
      vehicleId: vehicle.id,
      marketMedian: median,
      ...simulate({
        days: NEXT_DAYS,
        commissionPercent: this.settings.get('payments.commissionPercent'),
        current: { dailyPrice: vehicle.dailyPrice, occupancyPercent: usual },
        scenario: {
          dailyPrice: dto.dailyPrice,
          occupancyPercent: dto.occupancyPercent ?? usual,
        },
      }),
    };
  }

  /**
   * Prix médian des annonces comparables (même ville, même catégorie) d'autres propriétaires. null
   * sous un nombre minimum d'annonces : un prix individuel n'est jamais révélé.
   */
  async marketMedian(vehicle: Vehicle): Promise<number | null> {
    if (!vehicle.city || !vehicle.category) return null;
    const similar = await this.vehicles.find({
      where: {
        city: vehicle.city,
        category: vehicle.category,
        status: VehicleStatus.Published,
        ownerId: Not(vehicle.ownerId),
      },
      select: { id: true, ownerId: true, dailyPrice: true },
    });
    const minimum = this.settings.get('insights.benchmarkMinVehicles');
    if (new Set(similar.map((item) => item.ownerId)).size < minimum) return null;
    return medianOf(similar.flatMap((item) => item.dailyPrice ?? []));
  }

  private async compute(ownerId: string): Promise<Advice[]> {
    const { vehicles, fleet, bookings } = await this.stats.load(ownerId);
    const today = this.facts.today();
    const since = new Date(this.clock.now().getTime() - PAST_DAYS * DAY_MS);
    const recent = bookings.filter((booking) => booking.createdAt > since);
    const situations = await Promise.all(
      vehicles
        .filter((vehicle) => vehicle.status === VehicleStatus.Published)
        .map((vehicle) => this.situation(vehicle, fleet, bookings, today)),
    );
    const answers = acceptance(recent);
    return adviceFor(
      situations,
      {
        unanswered: answers.unanswered,
        acceptancePercent: answers.percent,
        responseMinutes: responseMinutes(recent),
      },
      {
        promotionPercent: this.settings.get('insights.promotionPercent'),
        weeklyDiscountPercent: this.settings.get('insights.weeklyDiscountPercent'),
        priceGapPercent: this.settings.get('insights.priceGapPercent'),
        minPhotos: this.settings.get('insights.recommendedPhotos'),
        idleDays: this.settings.get('insights.idleDays'),
      },
      today,
    );
  }

  private async situation(
    vehicle: Vehicle,
    fleet: FleetVehicle[],
    bookings: BookingFact[],
    today: string,
  ): Promise<VehicleSituation> {
    const own = bookings.filter((booking) => booking.vehicleId === vehicle.id);
    const presence = fleet.filter((entry) => entry.id === vehicle.id);
    const past = { from: addDays(today, -PAST_DAYS), to: addDays(today, -1) };
    const next = { from: addDays(today, 1), to: addDays(today, NEXT_DAYS) };
    const [photoCount, rules, marketMedian] = await Promise.all([
      this.photos.countBy({ vehicleId: vehicle.id, status: In(COUNTED_PHOTO_STATUSES) }),
      this.rules.findBy({ vehicleId: vehicle.id, kind: PriceRuleKind.Promotion }),
      this.marketMedian(vehicle),
    ]);
    return {
      id: vehicle.id,
      label: vehicleLabel(vehicle),
      published: true,
      dailyPrice: vehicle.dailyPrice,
      weeklyDiscountPercent: vehicle.weeklyDiscountPercent,
      marketMedian,
      occupancyPercent: occupancy(own, presence, past).percent,
      freeDaysNext30: Math.floor(NEXT_DAYS - occupancy(own, presence, next).rentedDays),
      hasPromotion: rules.some((rule) => rule.endDate >= today && rule.startDate <= next.to),
      photoCount,
    };
  }

  private async applyTo(ownerId: string, vehicleId: string, action: AdviceAction): Promise<void> {
    if (action.kind === 'PROMOTION') {
      const { discountPercent, startDate, endDate } = action;
      await this.pricing.createRule(ownerId, vehicleId, {
        kind: PriceRuleKind.Promotion,
        label: 'Promotion conseillée',
        discountPercent,
        startDate,
        endDate,
      });
      return;
    }
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const { kind: _, ...change } = action;
    await this.pricing.updatePricing(ownerId, vehicleId, { ...currentPricing(vehicle), ...change });
  }
}

/** Tarif en vigueur, à renvoyer en entier pour n'en changer qu'un champ. */
function currentPricing(vehicle: Vehicle): VehiclePricingDto {
  if (vehicle.dailyPrice === null) throw priceNotSet();
  return {
    dailyPrice: vehicle.dailyPrice,
    weeklyDiscountPercent: vehicle.weeklyDiscountPercent,
    monthlyDiscountPercent: vehicle.monthlyDiscountPercent,
    minRentalDays: vehicle.minRentalDays,
    maxRentalDays: vehicle.maxRentalDays ?? undefined,
    includedKmPerDay: vehicle.includedKmPerDay ?? undefined,
    extraKmPrice: vehicle.extraKmPrice ?? undefined,
  };
}
