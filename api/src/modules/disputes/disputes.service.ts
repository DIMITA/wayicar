import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { MoreThan } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { BookingDisputeService } from '../bookings/booking-dispute.service';
import { assertAppeal, assertReason } from './domain/dispute-decision';
import { assertMessage } from './domain/dispute-messages';
import { slaDueAt } from './domain/dispute-qualification';
import { DisputeAction } from './domain/dispute-status';
import { actorOf, isAdminUser, isStaffUser, viewerOf } from './dispute-access';
import { DisputeJournal } from './dispute-journal';
import { DisputeNotifier } from './dispute-notifier';
import { DisputeStore } from './dispute.store';
import { applyDisputeRule, infoNotExpected, notDecisionParty } from './disputes.errors';
import { CreateDisputeDto, DisputeMessageDto, DisputeReasonDto } from './disputes.dto';
import { infoExpectedFrom } from './disputes.view';
import { DisputeMessage } from './entities/dispute-message.entity';
import { Dispute, DisputeParty } from './entities/dispute.entity';

const HOUR_MS = 3_600_000;

/** Actions des parties sur leur dossier (MFC-11A à MFC-11D) : ouverture, échanges, recours. */
@Injectable()
export class DisputesService {
  constructor(
    private readonly store: DisputeStore,
    private readonly journal: DisputeJournal,
    private readonly notifier: DisputeNotifier,
    private readonly bookingDisputes: BookingDisputeService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Ouverture par une partie, ou par l'équipe pour le compte d'une partie (MFC-11A §9). */
  async create(
    user: AuthUser,
    dto: CreateDisputeDto,
    client: ClientContext | null,
  ): Promise<Dispute> {
    const input = {
      reason: dto.category,
      description: dto.description,
      claimedAmount: dto.claimedAmount,
    };
    const { dispute } = isStaffUser(user)
      ? await this.bookingDisputes.openByStaff(
          user.id,
          isAdminUser(user) ? 'ADMIN' : 'SUPPORT',
          dto.bookingId,
          input,
          client,
        )
      : await this.bookingDisputes.open(user, dto.bookingId, input, client);
    return this.store.get(dispute.id);
  }

  async postMessage(
    user: AuthUser,
    id: string,
    dto: DisputeMessageDto,
    client: ClientContext | null,
    answersInfo = false,
  ): Promise<DisputeMessage> {
    const dispute = await this.store.get(id);
    const viewer = viewerOf(dispute, user);
    const internal = viewer.kind === 'STAFF' && dto.internal === true;
    const since = new Date(this.clock.now().getTime() - HOUR_MS);
    const [count, recentByAuthor] = await Promise.all([
      this.store.messages.countBy({ disputeId: id }),
      this.store.messages.countBy({ disputeId: id, authorId: user.id, createdAt: MoreThan(since) }),
    ]);
    applyDisputeRule(() =>
      assertMessage({
        body: dto.body,
        status: dispute.status,
        count,
        recentByAuthor,
        limits: this.messageLimits(),
      }),
    );
    const actor = actorOf(viewer, user, client);
    const body = dto.body.trim();
    const sha256 = createHash('sha256').update(body).digest('hex');
    const message = await this.store.messages.save(
      this.store.messages.create({
        disputeId: id,
        authorId: user.id,
        authorRole: actor.role,
        body,
        internal,
        answersInfo,
        sha256,
      }),
    );
    await this.journal.record(id, 'MESSAGE_POSTED', actor, {
      messageId: message.id,
      sha256,
      internal,
    });
    if (!internal)
      await this.notifier.message(dispute, user.id, body, this.recipients(dispute, user.id));
    return message;
  }

  /** Réponse à une demande de complément ; l'instruction reprend quand tous ont répondu. */
  async answerInfo(
    user: AuthUser,
    id: string,
    dto: { message: string },
    client: ClientContext | null,
  ) {
    const dispute = await this.store.get(id);
    const viewer = viewerOf(dispute, user);
    if (viewer.kind !== 'PARTY' || !infoExpectedFrom(dispute, viewer.party))
      throw infoNotExpected();
    await this.postMessage(user, id, { body: dto.message }, client, true);
    const answeredBy = [...dispute.infoAnsweredBy, viewer.party];
    const expected: DisputeParty[] =
      dispute.infoFrom === 'BOTH' ? ['RENTER', 'OWNER'] : [dispute.infoFrom as DisputeParty];
    const actor = actorOf(viewer, user, client);
    if (expected.every((party) => answeredBy.includes(party))) {
      return this.store.move({
        dispute,
        action: DisputeAction.InfoReceived,
        actor,
        event: 'INFO_PROVIDED',
        changes: { infoAnsweredBy: answeredBy, infoDueAt: null },
        details: { party: viewer.party },
      });
    }
    await this.store.disputes.update({ id }, { infoAnsweredBy: answeredBy });
    await this.journal.record(id, 'INFO_PROVIDED', actor, { party: viewer.party });
    return this.store.get(id);
  }

  /** Acceptation de la décision : à deux acceptations, elle s'exécute sans attendre l'échéance. */
  async accept(user: AuthUser, id: string, client: ClientContext | null): Promise<Dispute> {
    const dispute = await this.store.get(id);
    const party = this.partyOf(dispute, user);
    const now = this.clock.now();
    applyDisputeRule(() =>
      assertAppeal({
        status: dispute.status,
        final: dispute.final,
        deadline: dispute.appealDeadline,
        now,
        appeals: 0,
        maxAppeals: 1,
        acceptedByActor:
          (party === 'RENTER' ? dispute.renterAcceptedAt : dispute.ownerAcceptedAt) !== null,
      }),
    );
    const field = party === 'RENTER' ? 'renterAcceptedAt' : 'ownerAcceptedAt';
    await this.store.disputes.update({ id, status: dispute.status }, { [field]: now });
    await this.journal.record(
      id,
      'DECISION_ACCEPTED',
      { id: user.id, role: party, client },
      { party },
    );
    await this.bookingDisputes.executeDecision(id);
    return this.store.get(id);
  }

  /** Recours d'une partie (MFC-11D §7 « Recours ») : examiné par l'administration. */
  async appeal(
    user: AuthUser,
    id: string,
    dto: DisputeReasonDto,
    client: ClientContext | null,
  ): Promise<Dispute> {
    const dispute = await this.store.get(id);
    const party = this.partyOf(dispute, user);
    const now = this.clock.now();
    applyDisputeRule(() => {
      assertAppeal({
        status: dispute.status,
        final: dispute.final,
        deadline: dispute.appealDeadline,
        now,
        appeals: dispute.appeals,
        maxAppeals: this.settings.get('disputes.maxAppeals'),
        acceptedByActor:
          (party === 'RENTER' ? dispute.renterAcceptedAt : dispute.ownerAcceptedAt) !== null,
      });
      assertReason(dto.reason, this.settings.get('disputes.reasonMinLength'));
    });
    return this.store.move({
      dispute,
      action: DisputeAction.Appeal,
      actor: { id: user.id, role: party, client },
      event: 'APPEALED',
      details: { party, reason: dto.reason },
      changes: {
        appeals: dispute.appeals + 1,
        appealedBy: party,
        appealReason: dto.reason,
        appealedAt: now,
        appealedStatus: dispute.status,
        slaDueAt: slaDueAt(now, dispute.priority, this.settings.get('disputes.slaHours')),
      },
    });
  }

  private partyOf(dispute: Dispute, user: AuthUser): DisputeParty {
    const party = this.store.partyOf(dispute, user.id);
    if (!party) throw notDecisionParty();
    return party;
  }

  /** Les autres parties et le gestionnaire du dossier. */
  private recipients(dispute: Dispute, authorId: string): string[] {
    const ids = new Set([dispute.renterId, dispute.ownerId]);
    if (dispute.assigneeId) ids.add(dispute.assigneeId);
    ids.delete(authorId);
    return [...ids];
  }

  private messageLimits() {
    return {
      maxLength: this.settings.get('disputes.messageMaxLength'),
      maxPerDispute: this.settings.get('disputes.maxMessagesPerDispute'),
      maxPerHour: this.settings.get('disputes.maxMessagesPerHour'),
    };
  }
}
