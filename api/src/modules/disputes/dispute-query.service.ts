import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, FindOptionsWhere, In, LessThanOrEqual, Not, Repository } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { toCsv } from '../../common/csv/csv';
import { SettingsService } from '../../settings/settings.service';
import { Booking } from '../bookings/entities/booking.entity';
import { DecisionType } from './domain/dispute-decision';
import { EvidenceStatus } from './domain/dispute-evidence';
import { DisputeStatus } from './domain/dispute-status';
import { staffActor, viewerOf } from './dispute-access';
import { DisputeJournal } from './dispute-journal';
import { DisputeStore } from './dispute.store';
import { AdminDisputesQueryDto, DisputePeriodQueryDto } from './disputes.dto';
import { DisputeViewer, toDisputeSummary, toDisputeView } from './disputes.view';
import { Dispute } from './entities/dispute.entity';

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

const ratio = (part: number, total: number) =>
  total ? Math.round((part / total) * 1000) / 1000 : null;
const average = (values: number[]) =>
  values.length
    ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
    : null;
const hoursBetween = (from: Date, to: Date) => (to.getTime() - from.getTime()) / HOUR_MS;

function periodOf(query: DisputePeriodQueryDto, now: Date) {
  const to = query.to ? new Date(query.to) : now;
  const from = query.from ? new Date(query.from) : new Date(to.getTime() - 90 * DAY_MS);
  return { from, to };
}

/** Consultation des dossiers, recherche multicritère, statistiques et export (MFC-11E). */
@Injectable()
export class DisputeQueryService {
  constructor(
    private readonly store: DisputeStore,
    private readonly journal: DisputeJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
  ) {}

  async detail(user: AuthUser, id: string) {
    const dispute = await this.store.get(id);
    return this.view(dispute, viewerOf(dispute, user));
  }

  async view(dispute: Dispute, viewer: DisputeViewer) {
    const [booking, evidence, messages, events] = await Promise.all([
      this.bookings.findOneBy({ id: dispute.bookingId }),
      this.store.evidence.find({ where: { disputeId: dispute.id }, order: { createdAt: 'ASC' } }),
      this.store.messages.find({ where: { disputeId: dispute.id }, order: { createdAt: 'ASC' } }),
      this.journal.of(dispute.id),
    ]);
    return toDisputeView(dispute, viewer, {
      booking,
      evidence,
      messages,
      events,
      now: this.clock.now(),
    });
  }

  async staffView(user: AuthUser, id: string) {
    return this.view(await this.store.get(id), { kind: 'STAFF', userId: user.id });
  }

  /** Dossiers du locataire ou du propriétaire, les plus récents d'abord. */
  async mine(user: AuthUser, bookingId?: string) {
    const scope = bookingId ? { bookingId } : {};
    const disputes = await this.store.disputes.find({
      where: [
        { renterId: user.id, ...scope },
        { ownerId: user.id, ...scope },
      ],
      order: { createdAt: 'DESC' },
      take: this.settings.get('disputes.pageMaxSize'),
    });
    const references = await this.bookingReferences(disputes);
    const now = this.clock.now();
    return {
      items: disputes.map((dispute) =>
        toDisputeSummary(
          dispute,
          references.get(dispute.bookingId) ?? null,
          viewerOf(dispute, user),
          now,
        ),
      ),
    };
  }

  async search(user: AuthUser, query: AdminDisputesQueryDto) {
    const pageSize = Math.min(query.pageSize ?? 20, this.settings.get('disputes.pageMaxSize'));
    const page = query.page ?? 1;
    const now = this.clock.now();
    const where: FindOptionsWhere<Dispute> = {
      ...(query.bookingId && { bookingId: query.bookingId }),
      ...(query.status && { status: query.status }),
      ...(query.category && { category: query.category }),
      ...(query.priority && { priority: query.priority }),
      ...(query.assigneeId && { assigneeId: query.assigneeId }),
      ...(query.overdue && {
        slaDueAt: LessThanOrEqual(now),
        status: query.status ?? Not(In([DisputeStatus.Closed, DisputeStatus.Suspended])),
      }),
    };
    if (query.from || query.to) {
      const range = periodOf(query, now);
      where.createdAt = Between(range.from, range.to);
    }
    let scoped: FindOptionsWhere<Dispute> | FindOptionsWhere<Dispute>[] = where;
    if (query.q) {
      const booking = await this.bookings.findOneBy({ reference: query.q.toUpperCase() });
      scoped = [
        { ...where, reference: query.q.toUpperCase() },
        ...(booking ? [{ ...where, bookingId: booking.id }] : []),
      ];
    }
    const [rows, total] = await this.store.disputes.findAndCount({
      where: scoped,
      order: { slaDueAt: { direction: 'ASC', nulls: 'LAST' }, createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    const references = await this.bookingReferences(rows);
    const viewer: DisputeViewer = { kind: 'STAFF', userId: user.id };
    return {
      total,
      page,
      pageSize,
      items: rows.map((dispute) => ({
        ...toDisputeSummary(dispute, references.get(dispute.bookingId) ?? null, viewer, now),
        severity: dispute.severity,
        assigneeId: dispute.assigneeId,
        escalationLevel: dispute.escalationLevel,
      })),
    };
  }

  async journalOf(id: string) {
    await this.store.get(id);
    return { items: await this.journal.of(id) };
  }

  /** Indicateurs de MFC-11 §10 et des sous-modules A à E sur la période. */
  async stats(query: DisputePeriodQueryDto) {
    const range = periodOf(query, this.clock.now());
    const disputes = await this.store.disputes.findBy({ createdAt: Between(range.from, range.to) });
    const ids = disputes.map((dispute) => dispute.id);
    const evidence = ids.length
      ? await this.store.evidence.findBy({ disputeId: In(ids), source: 'UPLOAD' })
      : [];
    const decided = disputes.filter((dispute) => dispute.decidedAt !== null);
    const closed = disputes.filter((dispute) => dispute.closedAt !== null);
    const count = (predicate: (dispute: Dispute) => boolean) => disputes.filter(predicate).length;
    const groupBy = (key: 'category' | 'status') =>
      disputes.reduce<Record<string, number>>((groups, dispute) => {
        groups[dispute[key]] = (groups[dispute[key]] ?? 0) + 1;
        return groups;
      }, {});
    const executed = disputes.filter((dispute) => dispute.executedAt !== null);
    const sum = (pick: (dispute: Dispute) => number | null) =>
      executed.reduce((total, dispute) => total + (pick(dispute) ?? 0), 0);
    return {
      from: range.from,
      to: range.to,
      created: disputes.length,
      byCategory: groupBy('category'),
      byStatus: groupBy('status'),
      autoQualificationRate: ratio(
        count((dispute) => dispute.autoQualified),
        disputes.length,
      ),
      averageQualificationHours: average(
        disputes.flatMap((dispute) =>
          dispute.qualifiedAt ? [hoursBetween(dispute.createdAt, dispute.qualifiedAt)] : [],
        ),
      ),
      rejectionRate: ratio(
        decided.filter((dispute) => dispute.decisionType === DecisionType.Rejected).length,
        decided.length,
      ),
      amicableRate: ratio(
        decided.filter((dispute) => dispute.decisionType === DecisionType.Amicable).length,
        decided.length,
      ),
      appealRate: ratio(decided.filter((dispute) => dispute.appeals > 0).length, decided.length),
      escalated: count((dispute) => dispute.escalationLevel > 0),
      slaRespectRate: ratio(
        decided.filter((dispute) => dispute.escalationLevel === 0).length,
        decided.length,
      ),
      averageResolutionHours: average(
        closed.map((dispute) => hoursBetween(dispute.createdAt, dispute.closedAt!)),
      ),
      averageDecisionToCloseHours: average(
        closed.flatMap((dispute) =>
          dispute.decidedAt ? [hoursBetween(dispute.decidedAt, dispute.closedAt!)] : [],
        ),
      ),
      compensationTotal: sum((dispute) => dispute.ownerCompensation),
      refundTotal: sum((dispute) => dispute.renterRefundAmount),
      outstandingTotal: sum((dispute) => dispute.outstandingAmount),
      averageEvidencePerDispute: disputes.length
        ? Math.round((evidence.length / disputes.length) * 10) / 10
        : null,
      evidenceValidatedRate: ratio(
        evidence.filter((item) =>
          [EvidenceStatus.Validated, EvidenceStatus.Archived].includes(item.status),
        ).length,
        evidence.length,
      ),
      storageBytes: evidence.reduce((total, item) => total + (item.bytes ?? 0), 0),
    };
  }

  /** Export CSV (MFC-11E §3), tracé au journal de chaque dossier exporté. */
  async exportCsv(user: AuthUser, client: ClientContext, query: DisputePeriodQueryDto) {
    const range = periodOf(query, this.clock.now());
    const rows = await this.store.disputes.find({
      where: { createdAt: Between(range.from, range.to) },
      order: { createdAt: 'ASC' },
    });
    const references = await this.bookingReferences(rows);
    for (const row of rows) {
      await this.journal.record(row.id, 'EXPORTED', staffActor(user, client), {
        from: range.from,
        to: range.to,
      });
    }
    return toCsv(
      [
        'dossier',
        'reservation',
        'categorie',
        'gravite',
        'priorite',
        'statut',
        'ouvert_le',
        'decision',
        'retenue_caution',
        'reste_du',
        'remboursement',
        'escalades',
        'recours',
        'cloture_le',
      ],
      rows.map((row) => [
        row.reference,
        references.get(row.bookingId)?.reference ?? '',
        row.category,
        row.severity,
        row.priority,
        row.status,
        row.createdAt,
        row.decisionType ?? '',
        row.retainedDepositAmount ?? '',
        row.outstandingAmount ?? '',
        row.renterRefundAmount ?? '',
        row.escalationLevel,
        row.appeals,
        row.closedAt,
      ]),
    );
  }

  private async bookingReferences(disputes: Dispute[]): Promise<Map<string, Booking>> {
    if (!disputes.length) return new Map();
    const bookings = await this.bookings.findBy({
      id: In(disputes.map((dispute) => dispute.bookingId)),
    });
    return new Map(bookings.map((booking) => [booking.id, booking]));
  }
}
