import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, In, Repository, SelectQueryBuilder } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { CsvValue, toCsv } from '../../common/csv/csv';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehicleViews } from '../vehicles/vehicle-views';
import { availableActions } from './domain/booking-actions';
import { checkInRequirements, checkOutRequirements } from './domain/handover-requirements';
import { OPEN_CHANGE_STATUSES } from './domain/booking-change';
import { disputeWindowEnd } from './domain/booking-deadlines';
import { BookingParty, BookingStatus } from './domain/booking-status';
import { Booking } from './entities/booking.entity';
import { BookingChangesService } from './booking-changes.service';
import { BookingExpiry } from './booking-expiry';
import { BookingLedger } from './booking-ledger';
import { BookingStore } from './booking.store';
import { AdminBookingListQueryDto, BookingListQueryDto, BookingRoleFilter } from './bookings.dto';
import { toBookingSummary, toBookingView, toEventView, BookingView } from './bookings.view';
import { BookingContracts } from './ports/booking-contracts.port';
import { BookingInspections } from './ports/booking-inspections.port';

const DEFAULT_PAGE_SIZE = 20;

const CSV_COLUMNS = [
  'reference',
  'statut',
  'role',
  'vehicule',
  'debut',
  'fin',
  'jours',
  'total_locataire',
  'revenu_proprietaire',
  'paye',
  'rembourse',
  'creee_le',
];

/** Historique, suivi et export (MFC-05G). Chaque utilisateur ne voit que ses réservations. */
@Injectable()
export class BookingQueryService {
  constructor(
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly store: BookingStore,
    private readonly expiry: BookingExpiry,
    private readonly ledger: BookingLedger,
    private readonly changes: BookingChangesService,
    private readonly vehicleViews: VehicleViews,
    private readonly contracts: BookingContracts,
    private readonly inspections: BookingInspections,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async detail(user: AuthUser, id: string): Promise<BookingView> {
    const booking = await this.expiry.refresh(await this.store.getById(id));
    const { party } = this.store.viewerOf(booking, user);
    await this.changes.sweep(booking.id);
    return this.view(booking, party);
  }

  async view(booking: Booking, party: BookingParty): Promise<BookingView> {
    const [vehicle, renter, owner, payments, changes] = await Promise.all([
      this.vehicles.findOneByOrFail({ id: booking.vehicleId }),
      this.users.findOneByOrFail({ id: booking.renterId }),
      this.users.findOneByOrFail({ id: booking.ownerId }),
      this.ledger.listFor(booking.id),
      this.changes.listFor(booking.id),
    ]);
    const [summary] = await this.vehicleViews.summaries([vehicle]);
    const hasOpenChange = changes.some((change) => OPEN_CHANGE_STATUSES.includes(change.status));
    return toBookingView(booking, {
      party,
      vehicle,
      mainPhotoUrl: summary?.mainPhotoUrl ?? null,
      renter: { id: renter.id, firstName: renter.firstName },
      owner: { id: owner.id, firstName: owner.firstName },
      payments,
      changes,
      defaultTimezone: this.settings.get('bookings.defaultTimezone'),
      ...(await this.handoverRequirements(booking)),
      actions:
        party === BookingParty.Admin
          ? []
          : availableActions({
              status: booking.status,
              party,
              hasOpenChange,
              disputeWindowOpen: this.disputeWindowOpen(booking),
            }),
    });
  }

  async events(user: AuthUser, id: string) {
    const booking = await this.store.getById(id);
    this.store.viewerOf(booking, user);
    return (await this.store.eventsOf(id)).map(toEventView);
  }

  async list(user: AuthUser, query: BookingListQueryDto) {
    await this.expiry.sweep(user.id);
    const builder = this.filtered(query);
    this.restrictTo(builder, user.id, query.role);
    return this.page(builder, query, (booking) =>
      booking.renterId === user.id ? BookingParty.Renter : BookingParty.Owner,
    );
  }

  /** « Consulter tous les historiques » : administration et support (MFC-05G §9). */
  async adminList(query: AdminBookingListQueryDto) {
    await this.expiry.sweep();
    const builder = this.filtered(query);
    if (query.userId) {
      builder.andWhere(
        new Brackets((where) =>
          where
            .where('booking.renterId = :userId', { userId: query.userId })
            .orWhere('booking.ownerId = :userId', { userId: query.userId }),
        ),
      );
    }
    return this.page(builder, query, () => BookingParty.Admin);
  }

  async adminDetail(id: string): Promise<BookingView> {
    const booking = await this.expiry.refresh(await this.store.getById(id));
    await this.changes.sweep(booking.id);
    return this.view(booking, BookingParty.Admin);
  }

  async adminEvents(id: string) {
    await this.store.getById(id);
    return (await this.store.eventsOf(id)).map(toEventView);
  }

  /** Export CSV de l'historique (MFC-05G §3), séparateur « ; » pour les tableurs en français. */
  async exportCsv(user: AuthUser, query: BookingListQueryDto): Promise<string> {
    await this.expiry.sweep(user.id);
    const builder = this.filtered(query);
    this.restrictTo(builder, user.id, query.role);
    const bookings = await builder
      .orderBy('booking.startAt', 'DESC')
      .take(this.settings.get('bookings.exportMaxRows'))
      .getMany();
    const vehicles = await this.vehicleMap(bookings);
    const money = await this.ledger.summaries(bookings.map((booking) => booking.id));
    const rows = bookings.map((booking): CsvValue[] => {
      const renter = booking.renterId === user.id;
      const vehicle = vehicles.get(booking.vehicleId);
      const summary = money.get(booking.id)!;
      return [
        booking.reference,
        booking.status,
        renter ? BookingParty.Renter : BookingParty.Owner,
        vehicle ? `${vehicle.brand} ${vehicle.model}` : '',
        booking.startAt,
        booking.endAt,
        booking.quote.days,
        booking.totalAmount,
        renter ? '' : booking.ownerPayoutAmount,
        summary.paidAmount,
        summary.refundedAmount,
        booking.createdAt,
      ];
    });
    return toCsv(CSV_COLUMNS, rows);
  }

  private filtered(query: BookingListQueryDto): SelectQueryBuilder<Booking> {
    const builder = this.bookings.createQueryBuilder('booking');
    if (query.status?.length)
      builder.andWhere('booking.status IN (:...status)', { status: query.status });
    if (query.from) builder.andWhere('booking.endAt > :from', { from: new Date(query.from) });
    if (query.to) builder.andWhere('booking.startAt < :to', { to: new Date(query.to) });
    if (query.vehicleId)
      builder.andWhere('booking.vehicleId = :vehicleId', { vehicleId: query.vehicleId });
    if (query.late) {
      builder.andWhere('booking.status = :inProgress AND booking.endAt < :now', {
        inProgress: BookingStatus.InProgress,
        now: this.clock.now(),
      });
    }
    if (query.q) {
      builder.andWhere(
        `(booking.reference ILIKE :q OR EXISTS (
            SELECT 1 FROM vehicles v WHERE v.id = booking."vehicleId"
              AND (v.brand || ' ' || v.model) ILIKE :q)
          OR EXISTS (SELECT 1 FROM users u
            WHERE u.id IN (booking."renterId", booking."ownerId") AND u."firstName" ILIKE :q))`,
        { q: `%${query.q.replace(/[\\%_]/g, '\\$&')}%` },
      );
    }
    if (query.reference) {
      builder.andWhere('booking.reference LIKE :reference', {
        reference: `${query.reference.toUpperCase().replace(/[%_]/g, '')}%`,
      });
    }
    return builder;
  }

  private restrictTo(
    builder: SelectQueryBuilder<Booking>,
    userId: string,
    role?: BookingRoleFilter,
  ) {
    if (role === BookingRoleFilter.Renter)
      builder.andWhere('booking.renterId = :userId', { userId });
    else if (role === BookingRoleFilter.Owner)
      builder.andWhere('booking.ownerId = :userId', { userId });
    else {
      builder.andWhere(
        new Brackets((where) =>
          where
            .where('booking.renterId = :userId', { userId })
            .orWhere('booking.ownerId = :userId', { userId }),
        ),
      );
    }
  }

  private async page(
    builder: SelectQueryBuilder<Booking>,
    query: BookingListQueryDto,
    partyOf: (booking: Booking) => BookingParty,
  ) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const [bookings, total] = await builder
      .orderBy('booking.startAt', 'DESC')
      .addOrderBy('booking.id', 'ASC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    const vehicles = await this.vehicleMap(bookings);
    const photos = new Map(
      (await this.vehicleViews.summaries([...vehicles.values()])).map((v) => [
        v.id,
        v.mainPhotoUrl,
      ]),
    );
    const people = await this.people(bookings);
    const money = await this.ledger.summaries(bookings.map((booking) => booking.id));
    const items = bookings.map((booking) => {
      const party = partyOf(booking);
      const counterpartId = party === BookingParty.Renter ? booking.ownerId : booking.renterId;
      return toBookingSummary(booking, {
        party,
        vehicle: vehicles.get(booking.vehicleId)!,
        mainPhotoUrl: photos.get(booking.vehicleId) ?? null,
        counterpart: { id: counterpartId, firstName: people.get(counterpartId) ?? '' },
        money: money.get(booking.id)!,
        disputeWindowHours: this.settings.get('bookings.disputeWindowHours'),
        defaultTimezone: this.settings.get('bookings.defaultTimezone'),
      });
    });
    return { items, total, page, pageSize };
  }

  private async vehicleMap(bookings: Booking[]): Promise<Map<string, Vehicle>> {
    const ids = [...new Set(bookings.map((booking) => booking.vehicleId))];
    const vehicles = ids.length ? await this.vehicles.findBy({ id: In(ids) }) : [];
    return new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  }

  private async people(bookings: Booking[]): Promise<Map<string, string>> {
    const ids = [...new Set(bookings.flatMap((booking) => [booking.renterId, booking.ownerId]))];
    const users = ids.length ? await this.users.findBy({ id: In(ids) }) : [];
    return new Map(users.map((user) => [user.id, user.firstName]));
  }

  /** Mêmes contrôles que le check-in et le check-out, lus seulement quand ils s'appliquent. */
  private async handoverRequirements(booking: Booking) {
    const checkIn =
      booking.status === BookingStatus.Confirmed
        ? checkInRequirements({
            status: booking.status,
            startAt: booking.startAt,
            now: this.clock.now(),
            opensHoursBefore: this.settings.get('bookings.checkInOpensHoursBefore'),
            contractSigned: await this.contracts.isSignedByBothParties(booking),
            missingInspectionItems: await this.inspections.missingItems(booking.id, 'CHECK_IN'),
          })
        : null;
    const checkOut =
      booking.status === BookingStatus.InProgress
        ? checkOutRequirements({
            status: booking.status,
            missingInspectionItems: await this.inspections.missingItems(booking.id, 'CHECK_OUT'),
          })
        : null;
    return { checkInRequirements: checkIn, checkOutRequirements: checkOut };
  }

  private disputeWindowOpen(booking: Booking): boolean {
    return (
      booking.status === BookingStatus.Completed &&
      booking.checkedOutAt !== null &&
      this.clock.now() <
        disputeWindowEnd(booking.checkedOutAt, this.settings.get('bookings.disputeWindowHours'))
    );
  }
}
