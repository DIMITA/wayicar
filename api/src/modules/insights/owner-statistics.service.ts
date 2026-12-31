import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { localDate } from '../vehicles/domain/vehicle-pricing';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { vehicleNotFound } from '../vehicles/vehicles.errors';
import { Reputation } from '../reviews/entities/reputation.entity';
import {
  acceptance,
  averageGapDays,
  BookingFact,
  cancellations,
  daysIn,
  EarningFact,
  earningsTotals,
  earningsWithin,
  evolution,
  FleetVehicle,
  isRented,
  occupancy,
  previousPeriod,
  responseMinutes,
  revenueSeries,
  StatsPeriod,
  weekdayActivity,
} from './domain/owner-stats';
import { periodInvalid } from './insights.errors';
import { OwnerFacts, vehicleLabel, VehicleScope } from './owner-facts';

const MAX_DAYS = 731;

interface Facts {
  vehicles: Vehicle[];
  fleet: FleetVehicle[];
  bookings: BookingFact[];
  earnings: EarningFact[];
}

/** Indicateurs et analyses par véhicule (MFC-12G), recalculés à chaque lecture. */
@Injectable()
export class OwnerStatisticsService {
  constructor(
    @InjectRepository(Reputation) private readonly reputations: Repository<Reputation>,
    private readonly facts: OwnerFacts,
  ) {}

  async statistics(ownerId: string, period: StatsPeriod, scope: VehicleScope = {}) {
    if (period.to < period.from || daysIn(period) > MAX_DAYS) throw periodInvalid(MAX_DAYS);
    const facts = await this.load(ownerId, scope);
    const before = previousPeriod(period);
    const current = this.indicators(facts, period);
    const previous = this.indicators(facts, before);
    const requested = this.requestedIn(facts.bookings, period);
    return {
      currency: 'XOF' as const,
      period,
      previousPeriod: before,
      revenue: {
        ...current.revenue,
        previousNet: previous.revenue.net,
        evolutionPercent: evolution(current.revenue.net, previous.revenue.net),
        dailyAverage: Math.round(current.revenue.net / daysIn(period)),
        series: revenueSeries(facts.earnings, period),
      },
      bookings: {
        requested: requested.length,
        rentals: current.rentals,
        previousRentals: previous.rentals,
        evolutionPercent: evolution(current.rentals, previous.rentals),
        byStatus: countBy(requested.map((booking) => booking.status)),
      },
      occupancy: { ...current.occupancy, previousPercent: previous.occupancy.percent },
      acceptance: acceptance(requested),
      cancellations: cancellations(requested),
      responseMinutes: responseMinutes(requested),
      averageGapDays: averageGapDays(
        facts.bookings.filter((booking) => this.startsIn(booking, period)),
      ),
      weekdays: weekdayActivity(facts.bookings, period),
      vehicles: await this.perVehicle(facts, period, before),
    };
  }

  async load(ownerId: string, scope: VehicleScope = {}): Promise<Facts> {
    const vehicles = await this.facts.vehicles(ownerId, scope);
    if (scope.vehicleId && !vehicles.length) throw vehicleNotFound();
    const [bookings, earnings] = await Promise.all([
      this.facts.bookings(ownerId, vehicles),
      this.facts.earnings(ownerId, vehicles),
    ]);
    return { vehicles, fleet: this.facts.fleet(vehicles), bookings, earnings };
  }

  private indicators(facts: Omit<Facts, 'vehicles'>, period: StatsPeriod) {
    return {
      revenue: earningsTotals(earningsWithin(facts.earnings, period)),
      rentals: facts.bookings.filter(
        (booking) => isRented(booking) && this.startsIn(booking, period),
      ).length,
      occupancy: occupancy(facts.bookings, facts.fleet, period),
    };
  }

  private async perVehicle(facts: Facts, period: StatsPeriod, before: StatsPeriod) {
    const ratings = await this.ratingsOf(facts.vehicles);
    const rows = facts.vehicles.map((vehicle) => {
      const own = {
        fleet: facts.fleet.filter((entry) => entry.id === vehicle.id),
        bookings: facts.bookings.filter((booking) => booking.vehicleId === vehicle.id),
        earnings: facts.earnings.filter((earning) => earning.vehicleId === vehicle.id),
      };
      const current = this.indicators(own, period);
      const previousNet = this.indicators(own, before).revenue.net;
      const rating = ratings.get(vehicle.id);
      return {
        vehicleId: vehicle.id,
        label: vehicleLabel(vehicle),
        plateNumber: vehicle.plateNumber,
        status: vehicle.status,
        category: vehicle.category,
        ...current.revenue,
        rentals: current.rentals,
        occupancyPercent: current.occupancy.percent,
        rentedDays: current.occupancy.rentedDays,
        previousNet,
        evolutionPercent: evolution(current.revenue.net, previousNet),
        rating: rating?.average ?? null,
        reviewCount: rating?.count ?? 0,
      };
    });
    return rows.sort((a, b) => b.net - a.net);
  }

  private async ratingsOf(vehicles: Vehicle[]): Promise<Map<string, Reputation>> {
    const rows = await this.reputations.findBy({
      subjectType: 'VEHICLE',
      subjectId: In(vehicles.map((vehicle) => vehicle.id)),
    });
    return new Map(rows.map((row) => [row.subjectId, row]));
  }

  private requestedIn(bookings: BookingFact[], period: StatsPeriod) {
    return bookings.filter((booking) => this.within(booking.createdAt, period));
  }

  private startsIn(booking: BookingFact, period: StatsPeriod) {
    return this.within(booking.startAt, period);
  }

  private within(instant: Date, period: StatsPeriod): boolean {
    const date = localDate(instant, this.facts.timezone());
    return period.from <= date && date <= period.to;
  }
}

function countBy(values: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of values) counts[value] = (counts[value] ?? 0) + 1;
  return counts;
}
