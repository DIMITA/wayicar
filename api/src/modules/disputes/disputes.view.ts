import { Booking } from '../bookings/entities/booking.entity';
import { DECIDED_STATUSES, DisputeStatus } from './domain/dispute-status';
import { EvidenceStatus } from './domain/dispute-evidence';
import { isOverdue } from './domain/dispute-sla';
import { PUBLIC_EVENTS } from './dispute-journal';
import { DisputeEvent } from './entities/dispute-event.entity';
import { DisputeEvidence } from './entities/dispute-evidence.entity';
import { DisputeMessage } from './entities/dispute-message.entity';
import { Dispute, DisputeParty } from './entities/dispute.entity';

/** Qui regarde le dossier : une partie, ou l'équipe (support, administration). */
export type DisputeViewer =
  { kind: 'PARTY'; party: DisputeParty; userId: string } | { kind: 'STAFF'; userId: string };

export type DisputeUserAction =
  'ADD_EVIDENCE' | 'MESSAGE' | 'ANSWER_INFO' | 'ACCEPT_DECISION' | 'APPEAL';

const EVIDENCE_STATUSES: readonly DisputeStatus[] = [
  DisputeStatus.Open,
  DisputeStatus.ToQualify,
  DisputeStatus.Investigating,
  DisputeStatus.AwaitingInfo,
  DisputeStatus.Mediation,
  DisputeStatus.Appealed,
];

const acceptedBy = (dispute: Dispute, party: DisputeParty) =>
  (party === 'RENTER' ? dispute.renterAcceptedAt : dispute.ownerAcceptedAt) !== null;

export function infoExpectedFrom(dispute: Dispute, party: DisputeParty): boolean {
  if (dispute.status !== DisputeStatus.AwaitingInfo || !dispute.infoFrom) return false;
  const targeted = dispute.infoFrom === 'BOTH' || dispute.infoFrom === party;
  return targeted && !dispute.infoAnsweredBy.includes(party);
}

export function actionsFor(
  dispute: Dispute,
  viewer: DisputeViewer,
  now: Date,
): DisputeUserAction[] {
  const actions: DisputeUserAction[] = [];
  if (EVIDENCE_STATUSES.includes(dispute.status)) actions.push('ADD_EVIDENCE');
  if (
    dispute.status !== DisputeStatus.PaymentInProgress &&
    dispute.status !== DisputeStatus.Closed
  ) {
    actions.push('MESSAGE');
  }
  if (viewer.kind !== 'PARTY') return actions;
  if (infoExpectedFrom(dispute, viewer.party)) actions.push('ANSWER_INFO');
  const open =
    DECIDED_STATUSES.includes(dispute.status) &&
    !dispute.final &&
    dispute.appealDeadline !== null &&
    now < dispute.appealDeadline &&
    !acceptedBy(dispute, viewer.party);
  if (open) actions.push('ACCEPT_DECISION');
  if (open && dispute.appeals === 0) actions.push('APPEAL');
  return actions;
}

function decisionOf(dispute: Dispute) {
  if (!dispute.decisionType || !dispute.decidedAt) return null;
  return {
    type: dispute.decisionType,
    ownerCompensation: dispute.ownerCompensation,
    retainedDepositAmount: dispute.retainedDepositAmount,
    outstandingAmount: dispute.outstandingAmount,
    renterRefundAmount: dispute.renterRefundAmount,
    reason: dispute.decisionReason,
    decidedAt: dispute.decidedAt,
    final: dispute.final,
    appealDeadline: dispute.appealDeadline,
    acceptedByRenter: dispute.renterAcceptedAt !== null,
    acceptedByOwner: dispute.ownerAcceptedAt !== null,
    executedAt: dispute.executedAt,
  };
}

export function toEvidenceView(evidence: DisputeEvidence, viewerId: string) {
  const available = evidence.storageKey !== null && evidence.purgedAt === null;
  return {
    id: evidence.id,
    kind: evidence.kind,
    source: evidence.source,
    status: evidence.status,
    label: evidence.label,
    description: evidence.description,
    mime: evidence.mime,
    bytes: evidence.bytes,
    sha256: evidence.sha256,
    linkedId: evidence.linkedId,
    capturedAt: evidence.capturedAt,
    uploadedAt: evidence.createdAt,
    uploaderRole: evidence.uploaderRole,
    mine: evidence.uploadedById === viewerId,
    rejectionReason: evidence.rejectionReason,
    replacesId: evidence.replacesId,
    url: available ? `/disputes/${evidence.disputeId}/evidence/${evidence.id}/file` : null,
  };
}

export function toMessageView(message: DisputeMessage, viewerId: string) {
  return {
    id: message.id,
    authorRole: message.authorRole,
    mine: message.authorId === viewerId,
    body: message.body,
    internal: message.internal,
    answersInfo: message.answersInfo,
    sentAt: message.createdAt,
  };
}

export function toDisputeSummary(
  dispute: Dispute,
  booking: Booking | null,
  viewer: DisputeViewer,
  now: Date,
) {
  return {
    id: dispute.id,
    reference: dispute.reference,
    bookingId: dispute.bookingId,
    bookingReference: booking?.reference ?? null,
    status: dispute.status,
    category: dispute.category,
    priority: dispute.priority,
    claimedAmount: dispute.claimedAmount,
    slaDueAt: dispute.slaDueAt,
    archiveStatus: dispute.archiveStatus,
    myRole: viewer.kind === 'PARTY' ? viewer.party : null,
    actions: actionsFor(dispute, viewer, now),
    createdAt: dispute.createdAt,
    closedAt: dispute.closedAt,
  };
}

export interface DisputeDetailContext {
  booking: Booking | null;
  evidence: DisputeEvidence[];
  messages: DisputeMessage[];
  events: DisputeEvent[];
  now: Date;
}

export function toDisputeView(
  dispute: Dispute,
  viewer: DisputeViewer,
  context: DisputeDetailContext,
) {
  const staff = viewer.kind === 'STAFF';
  const visibleEvidence = context.evidence.filter(
    (evidence) => staff || evidence.status !== EvidenceStatus.Deleted,
  );
  return {
    ...toDisputeSummary(dispute, context.booking, viewer, context.now),
    severity: dispute.severity,
    source: dispute.source,
    description: dispute.description,
    depositAmount: dispute.depositAmount,
    openedByRole: dispute.openedByRole,
    openedByMe: dispute.openedById === viewer.userId,
    autoQualified: dispute.autoQualified,
    qualifiedAt: dispute.qualifiedAt,
    overdue: isOverdue(dispute.slaDueAt, context.now),
    assigned: dispute.assigneeId !== null,
    infoRequest:
      dispute.status === DisputeStatus.AwaitingInfo
        ? {
            message: dispute.infoRequest,
            from: dispute.infoFrom,
            dueAt: dispute.infoDueAt,
            answeredBy: dispute.infoAnsweredBy,
            expectedFromMe: viewer.kind === 'PARTY' && infoExpectedFrom(dispute, viewer.party),
          }
        : null,
    suspension:
      dispute.status === DisputeStatus.Suspended ? { reason: dispute.suspensionReason } : null,
    decision: decisionOf(dispute),
    appeal: dispute.appealedAt
      ? { by: dispute.appealedBy, reason: dispute.appealReason, at: dispute.appealedAt }
      : null,
    evidence: visibleEvidence.map((evidence) => toEvidenceView(evidence, viewer.userId)),
    messages: context.messages
      .filter((message) => staff || !message.internal)
      .map((message) => toMessageView(message, viewer.userId)),
    timeline: context.events
      .filter((event) => staff || PUBLIC_EVENTS.includes(event.type))
      .map((event) => ({
        type: event.type,
        actorRole: event.actorRole,
        at: event.occurredAt,
        ...(staff && { actorId: event.actorId, details: event.details }),
      })),
    ...(staff && {
      assigneeId: dispute.assigneeId,
      escalationLevel: dispute.escalationLevel,
      recommendation: dispute.recommendedType
        ? {
            type: dispute.recommendedType,
            ownerCompensation: dispute.recommendedCompensation,
            renterRefund: dispute.recommendedRefund,
            reason: dispute.recommendationReason,
            recommendedById: dispute.recommendedById,
            recommendedAt: dispute.recommendedAt,
          }
        : null,
      executionError: dispute.executionError,
      paymentIds: dispute.paymentIds,
      renterId: dispute.renterId,
      ownerId: dispute.ownerId,
    }),
  };
}
