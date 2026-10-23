import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { toCsv } from '../../common/csv/csv';
import { SettingsService } from '../../settings/settings.service';
import { BookingParty, BookingStatus } from '../bookings/domain/booking-status';
import { Booking } from '../bookings/entities/booking.entity';
import { User } from '../users/entities/user.entity';
import { ModerationDecision } from './domain/moderation';
import { CRITERIA_BY_ROLE } from './domain/review-content';
import {
  isClosed,
  reviewDeadline,
  ReviewerRole,
  reviewerRoleOf,
} from './domain/review-eligibility';
import { isVisible, ReviewStatus } from './domain/review-lifecycle';
import { ReviewCase } from './entities/review-case.entity';
import { ReviewReport } from './entities/review-report.entity';
import { ReviewSanction } from './entities/review-sanction.entity';
import { Review } from './entities/review.entity';
import { ReputationService } from './reputation.service';
import { ReviewJournal } from './review-journal';
import { adminReview, isStaff, moderatorRole } from './review-moderation.service';
import { bookingNotFound, reviewNotFound } from './reviews.errors';
import { displayName } from './reviews.view';
import { Clock } from '../../common/clock/clock';
import { Vehicle } from '../vehicles/entities/vehicle.entity';

/** Consultation des avis : parties, profils publics, historique et statistiques (MFC-10E). */
@Injectable()
export class ReviewQueryService {
  constructor(
    @InjectRepository(Review) private readonly reviews: Repository<Review>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(ReviewCase) private readonly cases: Repository<ReviewCase>,
    @InjectRepository(ReviewReport) private readonly reports: Repository<ReviewReport>,
    @InjectRepository(ReviewSanction) private readonly sanctions: Repository<ReviewSanction>,
    private readonly reputation: ReputationService,
    private readonly journal: ReviewJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /**
   * Avis d'une réservation vus par l'une des parties (double aveugle, WF-27) : le sien toujours,
   * celui de l'autre seulement une fois publié. Le support voit les deux.
   */
  async ofBooking(user: AuthUser, booking: Booking, reviews: Review[]) {
    const role = reviewerRoleOf(booking, user.id);
    if (!role && !isStaff(user)) throw bookingNotFound();
    const names = await this.names(
      reviews.flatMap((review) => [review.authorId, review.subjectId]),
    );
    const now = this.clock.now();
    const view = (review: Review) => this.partyView(review, names, user.id, now);
    const mine = role ? reviews.find((review) => review.authorRole === role) : undefined;
    const theirs = role ? reviews.find((review) => review.authorRole !== role) : undefined;
    const deadline =
      booking.checkedOutAt && isClosed(booking)
        ? reviewDeadline(booking.checkedOutAt, this.settings.get('reviews.windowDays'))
        : null;
    if (!role)
      return { role: null, deadline, reviews: reviews.map((review) => adminReview(review)) };
    return {
      role,
      deadline,
      criteria: CRITERIA_BY_ROLE[role],
      canWrite:
        isClosed(booking) &&
        deadline !== null &&
        now < deadline &&
        (!mine || mine.status === ReviewStatus.Draft),
      mine: mine ? view(mine) : null,
      theirs: theirs && isVisible(theirs.status) ? view(theirs) : null,
      /** L'autre partie a envoyé son avis, encore masqué (MFC-10A §6). */
      theirsWaiting: theirs?.status === ReviewStatus.Pending,
    };
  }

  /** Avis publiés sur une personne, selon son rôle (fiche propriétaire, profil conducteur). */
  async ofUser(userId: string, as: 'OWNER' | 'RENTER', page = 1, pageSize = 20) {
    const authorRole = as === 'OWNER' ? ReviewerRole.Renter : ReviewerRole.Owner;
    const where = {
      subjectId: userId,
      authorRole,
      status: In([ReviewStatus.Published, ReviewStatus.Flagged]),
    };
    return {
      reputation: await this.publicReputation(as, userId),
      ...(await this.page(where, page, pageSize)),
    };
  }

  /** Avis publiés sur un véhicule (fiche véhicule, ECR-08). */
  async ofVehicle(vehicleId: string, page = 1, pageSize = 20) {
    const where = {
      vehicleId,
      authorRole: ReviewerRole.Renter,
      status: In([ReviewStatus.Published, ReviewStatus.Flagged]),
    };
    return {
      reputation: await this.publicReputation('VEHICLE', vehicleId),
      ...(await this.page(where, page, pageSize)),
    };
  }

  /** Avis donnés et reçus, réputation et son historique (MFC-10E). */
  async mine(user: AuthUser) {
    const given = await this.reviews.find({
      where: { authorId: user.id },
      order: { createdAt: 'DESC' },
    });
    const received = await this.reviews.find({
      where: { subjectId: user.id, status: In([ReviewStatus.Published, ReviewStatus.Flagged]) },
      order: { publishedAt: 'DESC' },
    });
    const names = await this.names(
      [...given, ...received].flatMap((r) => [r.authorId, r.subjectId]),
    );
    const now = this.clock.now();
    const asOwner = await this.reputation.get('OWNER', user.id);
    const asRenter = await this.reputation.get('RENTER', user.id);
    return {
      pending: given
        .filter((review) => review.status === ReviewStatus.Draft && review.deadline > now)
        .map((review) => this.partyView(review, names, user.id, now)),
      given: given
        .filter((review) => review.status !== ReviewStatus.Draft)
        .map((review) => this.partyView(review, names, user.id, now)),
      received: received.map((review) => this.partyView(review, names, user.id, now)),
      reputation: {
        owner: publicReputationView(asOwner),
        renter: publicReputationView(asRenter),
      },
      history: {
        owner: await this.reputation.history('OWNER', user.id),
        renter: await this.reputation.history('RENTER', user.id),
      },
      stats: await this.profileStats(user.id),
    };
  }

  /** Chiffres du profil (écran 14) : locations terminées et annulations de son fait. */
  private async profileStats(userId: string) {
    const closed = In([BookingStatus.Completed, BookingStatus.Disputed]);
    return {
      rentals: await this.bookings.count({
        where: [
          { renterId: userId, status: closed },
          { ownerId: userId, status: closed },
        ],
      }),
      cancellations: await this.bookings.count({
        where: [
          { renterId: userId, cancelledBy: BookingParty.Renter },
          { ownerId: userId, cancelledBy: BookingParty.Owner },
        ],
      }),
    };
  }

  /** Recherche du support (MFC-10E §9). */
  async search(query: {
    status?: string;
    userId?: string;
    vehicleId?: string;
    bookingId?: string;
    page?: number;
    pageSize?: number;
  }) {
    const page = query.page ?? 1;
    const pageSize = Math.min(query.pageSize ?? 20, this.settings.get('reviews.pageMaxSize'));
    const where = [
      ...(query.userId ? [{ authorId: query.userId }, { subjectId: query.userId }] : [{}]),
    ].map((condition) => ({
      ...condition,
      ...(query.status ? { status: query.status as ReviewStatus } : {}),
      ...(query.vehicleId ? { vehicleId: query.vehicleId } : {}),
      ...(query.bookingId ? { bookingId: query.bookingId } : {}),
    }));
    const [items, total] = await this.reviews.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items: items.map((review) => adminReview(review)), total, page, pageSize };
  }

  async detail(reviewId: string) {
    const review = await this.reviews.findOneBy({ id: reviewId });
    if (!review) throw reviewNotFound();
    const cases = await this.cases.find({ where: { reviewId }, order: { createdAt: 'ASC' } });
    const history = await this.journal.ofReview(reviewId);
    return {
      review: adminReview(review),
      cases: cases.map((item) => ({
        id: item.id,
        reference: item.reference,
        target: item.target,
        status: item.status,
        decision: item.decision,
      })),
      history: history.map((event) => ({
        type: event.type,
        actorId: event.actorId,
        actorRole: event.actorRole,
        details: event.details,
        occurredAt: event.occurredAt,
      })),
    };
  }

  /** KPI des avis (MFC-10 §10, MFC-10E §12) sur une période. */
  async stats(from?: string, to?: string) {
    const range = periodOf(from, to, this.clock.now());
    const all = await this.reviews.find({ where: { createdAt: Between(range.from, range.to) } });
    const visible = all.filter((review) => isVisible(review.status));
    const submitted = all.filter((review) => review.status !== ReviewStatus.Draft);
    const average = (rows: Review[]) =>
      rows.length ? round2(rows.reduce((sum, row) => sum + row.rating!, 0) / rows.length) : null;
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<number, number>;
    for (const review of visible) distribution[review.rating!] += 1;
    const cases = await this.cases.find({ where: { createdAt: Between(range.from, range.to) } });
    const decided = cases.filter((item) => item.decidedAt);
    const delays = decided.map((item) => item.decidedAt!.getTime() - item.createdAt.getTime());
    const reports = await this.reports.count({
      where: { createdAt: Between(range.from, range.to) },
    });
    return {
      period: { from: range.from, to: range.to },
      invited: all.length,
      submitted: submitted.length,
      depositRate: all.length ? round2(submitted.length / all.length) : null,
      published: visible.length,
      averageRating: average(visible),
      averageOwnerRating: average(visible.filter((r) => r.authorRole === ReviewerRole.Renter)),
      averageRenterRating: average(visible.filter((r) => r.authorRole === ReviewerRole.Owner)),
      distribution,
      responseRate: visible.length
        ? round2(visible.filter((review) => review.responseAt).length / visible.length)
        : null,
      reports,
      reportRate: visible.length ? round2(reports / visible.length) : null,
      cases: cases.length,
      averageModerationHours: delays.length
        ? round2(delays.reduce((sum, delay) => sum + delay, 0) / delays.length / 3_600_000)
        : null,
      hidden: all.filter((review) => review.status === ReviewStatus.Hidden).length,
      deleted: all.filter((review) => review.status === ReviewStatus.Deleted).length,
      restored: cases.filter((item) => item.decision === ModerationDecision.Restore).length,
      sanctions: await this.sanctions.count({
        where: { createdAt: Between(range.from, range.to) },
      }),
    };
  }

  /** Export des avis d'une période (MFC-10E §6) : tracé, noms réduits au prénom et à l'initiale. */
  async exportCsv(staff: AuthUser, client: ClientContext, from?: string, to?: string) {
    const range = periodOf(from, to, this.clock.now());
    const rows = await this.reviews.find({
      where: { createdAt: Between(range.from, range.to) },
      order: { createdAt: 'ASC' },
    });
    const bookings = await this.bookings.findBy({ id: In(rows.map((row) => row.bookingId)) });
    const references = new Map(bookings.map((booking) => [booking.id, booking.reference]));
    const names = await this.names(rows.flatMap((row) => [row.authorId, row.subjectId]));
    await this.journal.record({
      type: 'EXPORTED',
      actor: { id: staff.id, role: moderatorRole(staff), client },
      details: { from: range.from, to: range.to, rows: rows.length },
    });
    return toCsv(
      [
        'reference',
        'auteur',
        'role',
        'personne_notee',
        'note',
        'statut',
        'publie_le',
        'reponse',
        'commentaire',
      ],
      rows.map((row) => [
        references.get(row.bookingId) ?? '',
        names.get(row.authorId) ?? '',
        row.authorRole,
        names.get(row.subjectId) ?? '',
        row.rating ?? '',
        row.status,
        row.publishedAt,
        row.responseAt ? 'oui' : 'non',
        row.comment ?? '',
      ]),
    );
  }

  async recompute(type: 'OWNER' | 'RENTER' | 'VEHICLE', id: string) {
    return publicReputationView(await this.reputation.recompute(type, id, 'MANUAL'));
  }

  /** Réputation publique d'une personne, comme propriétaire et comme conducteur. */
  async reputationOf(userId: string) {
    return {
      owner: await this.publicReputation('OWNER', userId),
      renter: await this.publicReputation('RENTER', userId),
    };
  }

  private async publicReputation(type: 'OWNER' | 'RENTER' | 'VEHICLE', id: string) {
    return publicReputationView(await this.reputation.get(type, id));
  }

  private async page(where: object, page: number, pageSize: number) {
    const size = Math.min(pageSize, this.settings.get('reviews.pageMaxSize'));
    const [items, total] = await this.reviews.findAndCount({
      where,
      order: { publishedAt: 'DESC' },
      skip: (page - 1) * size,
      take: size,
    });
    const names = await this.names(items.map((item) => item.authorId));
    return {
      items: items.map((review) => publicReview(review, names)),
      total,
      page,
      pageSize: size,
    };
  }

  private partyView(review: Review, names: Map<string, string>, viewerId: string, now: Date) {
    const editWindow = this.settings.get('reviews.editWindowHours') * 3_600_000;
    const mine = review.authorId === viewerId;
    return {
      ...publicReview(review, names),
      bookingId: review.bookingId,
      status: review.status,
      mine,
      subjectName: names.get(review.subjectId) ?? '',
      deadline: review.deadline,
      editableUntil:
        mine && review.submittedAt && review.editCount < this.settings.get('reviews.maxEdits')
          ? new Date(Math.min(review.submittedAt.getTime() + editWindow, Number.MAX_SAFE_INTEGER))
          : null,
      canEdit:
        mine &&
        review.submittedAt !== null &&
        review.editCount < this.settings.get('reviews.maxEdits') &&
        (review.status === ReviewStatus.Pending || review.status === ReviewStatus.Published) &&
        now.getTime() < review.submittedAt.getTime() + editWindow,
      canRespond: review.subjectId === viewerId && isVisible(review.status) && !review.responseAt,
    };
  }

  private async names(ids: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(ids)];
    if (!unique.length) return new Map();
    const users = await this.users.findBy({ id: In(unique) });
    return new Map(users.map((user) => [user.id, displayName(user.firstName, user.lastName)]));
  }
}

/** Vue publique d'un avis : prénom et initiale, note, critères, commentaire, réponse. */
function publicReview(review: Review, names: Map<string, string>) {
  return {
    id: review.id,
    authorName: names.get(review.authorId) ?? 'Utilisateur',
    authorRole: review.authorRole,
    rating: review.rating,
    criteria: review.criteria,
    comment: review.comment,
    publishedAt: review.publishedAt,
    edited: review.editCount > 0,
    response:
      review.response && review.responseStatus && isVisible(review.responseStatus)
        ? { text: review.response, at: review.responseAt }
        : null,
  };
}

/** Le statut (surveillance, anomalies) reste interne : seuls la note, le nombre et les badges sont publics. */
function publicReputationView(reputation: {
  count: number;
  average: number | null;
  distribution: Record<number, number>;
  criteria: object;
  badges: string[];
}) {
  return {
    count: reputation.count,
    average: reputation.average,
    distribution: reputation.distribution,
    criteria: reputation.criteria,
    badges: reputation.badges,
  };
}

const round2 = (value: number) => Math.round(value * 100) / 100;

function periodOf(from: string | undefined, to: string | undefined, now: Date) {
  const end = to ? new Date(to) : now;
  const start = from ? new Date(from) : new Date(end.getTime() - 30 * 86_400_000);
  return { from: start, to: end };
}
