import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  Brackets,
  DataSource,
  In,
  IsNull,
  LessThanOrEqual,
  MoreThan,
  Not,
  Repository,
} from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { BookingStatus } from '../bookings/domain/booking-status';
import { Booking } from '../bookings/entities/booking.entity';
import { DisputeStatus } from '../disputes/domain/dispute-status';
import { Dispute } from '../disputes/entities/dispute.entity';
import { KycStatus } from '../kyc/domain/kyc-status';
import { PayoutAccount } from '../payments/entities/payout-account.entity';
import { Reputation } from '../reviews/entities/reputation.entity';
import { User } from '../users/entities/user.entity';
import {
  currentDocumentOf,
  DocumentValidity,
  documentValidity,
} from '../vehicles/domain/vehicle-documents';
import { MaintenanceState } from '../vehicles/domain/vehicle-maintenance';
import { localDate } from '../vehicles/domain/vehicle-pricing';
import { VehicleStatus } from '../vehicles/domain/vehicle-status';
import { VehicleMaintenance } from '../vehicles/entities/vehicle-maintenance.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehicleCalendarService } from '../vehicles/vehicle-calendar.service';
import { VehicleCompliance } from '../vehicles/vehicle-compliance';
import { defaultViews, normalizeViews } from './domain/dashboard-layout';
import {
  acceptance,
  addDays,
  cancellations,
  daysIn,
  earningsTotals,
  earningsWithin,
  monthEnd,
  monthStart,
  occupancy,
  responseMinutes,
  StatsPeriod,
} from './domain/owner-stats';
import { OwnerDashboardPreferences } from './entities/owner-insights.entity';
import { DashboardPreferencesDto } from './insights.dto';
import { periodInvalid } from './insights.errors';
import { OwnerFacts, vehicleLabel } from './owner-facts';
import { OwnerStatisticsService } from './owner-statistics.service';

const RATE_WINDOW_DAYS = 90;
const MAX_CALENDAR_DAYS = 62;
const SEARCH_LIMIT = 10;
const IN_FLEET = Not(In([VehicleStatus.Archived, VehicleStatus.Deleted]));
const ALERTING = [
  DocumentValidity.Absent,
  DocumentValidity.ToRenew,
  DocumentValidity.Expired,
  DocumentValidity.Rejected,
];

export interface OwnerAlert {
  type: 'DOCUMENT' | 'KYC' | 'DISPUTE' | 'PAYOUT_ACCOUNT_MISSING' | 'REQUEST_PENDING';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  message: string;
  vehicleId: string | null;
  bookingId: string | null;
  dueAt: string | null;
}

const alert = (
  fields: Pick<OwnerAlert, 'type' | 'severity' | 'message'> & Partial<OwnerAlert>,
) => ({
  vehicleId: null,
  bookingId: null,
  dueAt: null,
  ...fields,
});

/** Page d'accueil du propriétaire (MFC-12A). */
@Injectable()
export class OwnerDashboardService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    @InjectRepository(OwnerDashboardPreferences)
    private readonly preferences: Repository<OwnerDashboardPreferences>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    private readonly facts: OwnerFacts,
    private readonly stats: OwnerStatisticsService,
    private readonly compliance: VehicleCompliance,
    private readonly calendars: VehicleCalendarService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async dashboard(ownerId: string) {
    const data = await this.stats.load(ownerId);
    const today = this.facts.today();
    const month = { from: monthStart(today), to: monthEnd(today) };
    const recent = data.bookings.filter(
      (booking) =>
        localDate(booking.createdAt, this.facts.timezone()) > addDays(today, -RATE_WINDOW_DAYS),
    );
    const revenueOf = (period: StatsPeriod) =>
      earningsTotals(earningsWithin(data.earnings, period));
    const occupancyOf = (from: string) =>
      occupancy(data.bookings, data.fleet, { from, to: today }).percent;
    const count = (status: BookingStatus) =>
      data.bookings.filter((booking) => booking.status === status).length;
    const revenue = {
      day: revenueOf({ from: today, to: today }),
      week: revenueOf({ from: addDays(today, -6), to: today }),
      month: revenueOf(month),
      year: revenueOf({ from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` }),
      total: earningsTotals(data.earnings),
    };
    const { monthlyRevenueGoal } = await this.preferencesOf(ownerId);
    return {
      currency: 'XOF' as const,
      today,
      revenue,
      goal: monthlyRevenueGoal && {
        amount: monthlyRevenueGoal,
        reached: revenue.month.net,
        percent: Math.round((revenue.month.net / monthlyRevenueGoal) * 100),
      },
      bookings: {
        pending: count(BookingStatus.PendingOwner),
        awaitingPayment: count(BookingStatus.PendingPayment),
        confirmed: count(BookingStatus.Confirmed),
        inProgress: count(BookingStatus.InProgress),
      },
      ...(await this.handovers(ownerId, today)),
      fleet: await this.fleetState(ownerId),
      occupancy: {
        day: occupancyOf(today),
        week: occupancyOf(addDays(today, -6)),
        month: occupancyOf(month.from),
        year: occupancyOf(`${today.slice(0, 4)}-01-01`),
      },
      acceptance: acceptance(recent),
      cancellations: cancellations(recent),
      responseMinutes: responseMinutes(recent),
      rating: await this.rating(ownerId),
      openDisputes: await this.db.getRepository(Dispute).countBy({ ownerId, ...OPEN_DISPUTE }),
      alerts: await this.alerts(ownerId),
    };
  }

  async calendar(ownerId: string, period: StatsPeriod) {
    const days = daysIn(period);
    if (days < 1 || days > MAX_CALENDAR_DAYS) throw periodInvalid(MAX_CALENDAR_DAYS);
    const vehicles = await this.db
      .getRepository(Vehicle)
      .find({ where: { ownerId, status: IN_FLEET }, order: { createdAt: 'ASC' } });
    const range = { from: `${period.from}T00:00:00Z`, to: `${addDays(period.to, 1)}T00:00:00Z` };
    const calendars = await Promise.all(
      vehicles.map((vehicle) => this.calendars.ownerCalendar(ownerId, vehicle.id, range)),
    );
    return vehicles.map((vehicle, index) => ({
      vehicleId: vehicle.id,
      label: vehicleLabel(vehicle),
      plateNumber: vehicle.plateNumber,
      status: vehicle.status,
      entries: calendars[index].entries,
    }));
  }

  async preferencesOf(ownerId: string) {
    const saved = await this.preferences.findOneBy({ ownerId });
    return {
      views: normalizeViews(saved?.views ?? defaultViews()),
      monthlyRevenueGoal: saved?.monthlyRevenueGoal ?? null,
    };
  }

  async savePreferences(ownerId: string, dto: DashboardPreferencesDto) {
    await this.preferences.save({
      ownerId,
      views: normalizeViews(dto.views),
      monthlyRevenueGoal: dto.monthlyRevenueGoal ?? null,
    });
    return this.preferencesOf(ownerId);
  }

  /** Recherche globale (MFC-12A §9) : véhicule, réservation ou prénom du locataire. */
  async search(ownerId: string, text: string) {
    const like = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
    const vehicles = await this.db
      .getRepository(Vehicle)
      .createQueryBuilder('v')
      .where('v."ownerId" = :ownerId AND v.status != :deleted', {
        ownerId,
        deleted: VehicleStatus.Deleted,
      })
      .andWhere(`(v.brand || ' ' || v.model || ' ' || v."plateNumber") ILIKE :like`, { like })
      .orderBy('v.createdAt', 'DESC')
      .take(SEARCH_LIMIT)
      .getMany();
    const bookings = await this.bookings
      .createQueryBuilder('b')
      .innerJoinAndSelect('b.vehicle', 'v')
      .innerJoinAndSelect('b.renter', 'r')
      .where('b."ownerId" = :ownerId', { ownerId })
      .andWhere(
        new Brackets((where) =>
          where
            .where('b.reference ILIKE :like')
            .orWhere('r."firstName" ILIKE :like')
            .orWhere(`(v.brand || ' ' || v.model) ILIKE :like`),
        ),
        { like },
      )
      .orderBy('b.startAt', 'DESC')
      .take(SEARCH_LIMIT)
      .getMany();
    return {
      vehicles: vehicles.map((vehicle) => ({
        id: vehicle.id,
        label: vehicleLabel(vehicle),
        plateNumber: vehicle.plateNumber,
        status: vehicle.status,
      })),
      bookings: bookings.map((booking) => ({
        id: booking.id,
        reference: booking.reference,
        status: booking.status,
        vehicleLabel: vehicleLabel(booking.vehicle!),
        renterFirstName: booking.renter!.firstName,
        startAt: booking.startAt,
        endAt: booking.endAt,
      })),
    };
  }

  private async handovers(ownerId: string, today: string) {
    const now = this.clock.now();
    const relations = { vehicle: true, renter: true };
    const [upcoming, returning] = await Promise.all([
      this.bookings.find({
        where: { ownerId, status: BookingStatus.Confirmed },
        relations,
        order: { startAt: 'ASC' },
      }),
      this.bookings.find({
        where: { ownerId, status: BookingStatus.InProgress },
        relations,
        order: { endAt: 'ASC' },
      }),
    ]);
    const isToday = (date: Date) => localDate(date, this.facts.timezone()) === today;
    const next = upcoming.find((booking) => booking.endAt > now);
    return {
      departuresToday: upcoming
        .filter((booking) => isToday(booking.startAt))
        .map((booking) => handover(booking)),
      returnsToday: returning
        .filter((booking) => isToday(booking.endAt))
        .map((booking) => handover(booking)),
      lateReturns: returning.filter((booking) => booking.endAt < now).length,
      nextDeparture: next ? handover(next) : null,
      nextReturn: returning[0] ? handover(returning[0]) : null,
    };
  }

  private async fleetState(ownerId: string) {
    const vehicles = await this.db.getRepository(Vehicle).findBy({ ownerId, status: IN_FLEET });
    const ids = vehicles.map((vehicle) => vehicle.id);
    const now = this.clock.now();
    const period = { vehicleId: In(ids), startAt: LessThanOrEqual(now) };
    const [rented, repaired] = await Promise.all([
      this.bookings.find({
        where: { vehicleId: In(ids), status: BookingStatus.InProgress },
        select: { id: true, vehicleId: true },
      }),
      this.db.getRepository(VehicleMaintenance).find({
        where: [
          { ...period, state: Not(MaintenanceState.Closed), endAt: IsNull() },
          { ...period, state: Not(MaintenanceState.Closed), endAt: MoreThan(now) },
        ],
        select: { id: true, vehicleId: true },
      }),
    ]);
    const rentedIds = new Set(rented.map((booking) => booking.vehicleId));
    const repairedIds = new Set(
      repaired.map((item) => item.vehicleId).filter((id) => !rentedIds.has(id)),
    );
    const idle = vehicles.filter(({ id }) => !rentedIds.has(id) && !repairedIds.has(id));
    const inStatus = (...statuses: VehicleStatus[]) =>
      idle.filter((vehicle) => statuses.includes(vehicle.status)).length;
    return {
      total: vehicles.length,
      available: inStatus(VehicleStatus.Published),
      rented: rentedIds.size,
      maintenance: repairedIds.size,
      suspended: inStatus(VehicleStatus.Suspended),
      paused: inStatus(VehicleStatus.Paused),
      notPublished: inStatus(
        VehicleStatus.Draft,
        VehicleStatus.PendingReview,
        VehicleStatus.ChangesRequested,
        VehicleStatus.Rejected,
      ),
    };
  }

  private async rating(ownerId: string) {
    const reputation = await this.db
      .getRepository(Reputation)
      .findOneBy({ subjectType: 'OWNER', subjectId: ownerId });
    return { average: reputation?.average ?? null, count: reputation?.count ?? 0 };
  }

  private async alerts(ownerId: string): Promise<OwnerAlert[]> {
    const [owner, account, disputes, pending, vehicles] = await Promise.all([
      this.db.getRepository(User).findOneByOrFail({ id: ownerId }),
      this.db.getRepository(PayoutAccount).findOneBy({ ownerId }),
      this.db.getRepository(Dispute).findBy({ ownerId, ...OPEN_DISPUTE }),
      this.bookings.find({
        where: { ownerId, status: BookingStatus.PendingOwner },
        order: { responseDeadline: 'ASC' },
      }),
      this.db.getRepository(Vehicle).findBy({ ownerId, status: IN_FLEET }),
    ]);
    return [
      ...pending.map((booking) =>
        alert({
          type: 'REQUEST_PENDING',
          severity: 'CRITICAL',
          message: `Répondez à la demande ${booking.reference}`,
          bookingId: booking.id,
          dueAt: booking.responseDeadline?.toISOString() ?? null,
        }),
      ),
      ...disputes.map((dispute) =>
        alert({
          type: 'DISPUTE',
          severity: 'WARNING',
          message: `Litige ${dispute.reference} en cours`,
          bookingId: dispute.bookingId,
        }),
      ),
      ...(owner.kycStatus === KycStatus.Verified
        ? []
        : [
            alert({
              type: 'KYC',
              severity: 'CRITICAL',
              message: 'Votre identité n’est pas validée',
            }),
          ]),
      ...(account
        ? []
        : [
            alert({
              type: 'PAYOUT_ACCOUNT_MISSING',
              severity: 'WARNING',
              message: 'Ajoutez un compte Mobile Money pour recevoir vos revenus',
            }),
          ]),
      ...(await Promise.all(vehicles.map((vehicle) => this.documentAlerts(vehicle)))).flat(),
    ];
  }

  private async documentAlerts(vehicle: Vehicle): Promise<OwnerAlert[]> {
    const now = this.clock.now();
    const { documents, required } = await this.compliance.documentSituation(vehicle, now);
    const reminderDays = this.settings.get('vehicles.documentExpiryReminderDays');
    return required.flatMap((type) => {
      const document = currentDocumentOf(documents, type);
      const validity = documentValidity(document, this.facts.today(), reminderDays);
      if (!ALERTING.includes(validity)) return [];
      const expiring = validity === DocumentValidity.ToRenew;
      return alert({
        type: 'DOCUMENT',
        severity: expiring ? 'WARNING' : 'CRITICAL',
        message: `${DOCUMENT_LABELS[type]} de ${vehicleLabel(vehicle)} : ${VALIDITY_LABELS[validity]}`,
        vehicleId: vehicle.id,
        dueAt: document?.expiryDate ?? null,
      });
    });
  }
}

const OPEN_DISPUTE = { status: Not(In([DisputeStatus.Closed, DisputeStatus.Rejected])) };

export const DOCUMENT_LABELS: Record<string, string> = {
  REGISTRATION: 'Carte grise',
  INSURANCE: 'Assurance',
  TECHNICAL_INSPECTION: 'Contrôle technique',
  RENTAL_AUTHORISATION: 'Autorisation de location',
  MANDATE: 'Mandat',
};

export const VALIDITY_LABELS: Record<DocumentValidity, string> = {
  [DocumentValidity.Absent]: 'manquant',
  [DocumentValidity.InReview]: 'en vérification',
  [DocumentValidity.Valid]: 'valide',
  [DocumentValidity.ToRenew]: 'à renouveler',
  [DocumentValidity.Expired]: 'expiré',
  [DocumentValidity.Rejected]: 'refusé',
};

const handover = (booking: Booking) => ({
  bookingId: booking.id,
  reference: booking.reference,
  vehicle: { id: booking.vehicleId, label: vehicleLabel(booking.vehicle!) },
  renterFirstName: booking.renter!.firstName,
  startAt: booking.startAt,
  endAt: booking.endAt,
  /** Relevés attendus au retour (MFC-12A §5). */
  expectedMileageKm:
    booking.checkIn && booking.quote.includedKm !== null
      ? booking.checkIn.mileageKm + booking.quote.includedKm
      : null,
  expectedFuelPercent: booking.checkIn?.fuelLevelPercent ?? null,
});
