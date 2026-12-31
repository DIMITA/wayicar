import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import 'dispute_models.dart';

/// Bounds checked by the API (docs/api/MFC-11.md, D-081); repeated here to guide the typing.
const disputeMessageMaxLength = 2000;
const disputeReasonMinLength = 10;

typedef DecisionLine = ({String label, String amount});

/// What the decision does to the deposit and the rental (MFC-11D §3).
List<DecisionLine> decisionLines(DisputeDecision decision, {required int depositAmount}) => [
  if (decision.retainedDepositAmount > 0) ...[
    (label: 'Retenue sur la caution', amount: formatFcfa(decision.retainedDepositAmount)),
    (label: 'Caution rendue au locataire', amount: formatFcfa(depositAmount - decision.retainedDepositAmount)),
  ],
  if (decision.outstandingAmount > 0)
    (label: 'Reste dû par le locataire', amount: formatFcfa(decision.outstandingAmount)),
  if (decision.renterRefundAmount > 0)
    (label: 'Remboursement au locataire', amount: formatFcfa(decision.renterRefundAmount)),
];

String authorLabel(DisputeMessage message) {
  if (message.mine) return 'Vous';
  if (message.fromTeam) return 'Équipe Wayicar';
  return message.authorRole == 'RENTER' ? 'Locataire' : 'Propriétaire';
}

const _timelineLabels = {
  'OPENED': 'Litige ouvert',
  'QUALIFIED': 'Dossier qualifié',
  'ASSIGNED': 'Pris en charge par Wayicar',
  'REJECTED': 'Litige rejeté',
  'INFO_REQUESTED': 'Complément demandé',
  'INFO_PROVIDED': 'Complément envoyé',
  'INFO_EXPIRED': 'Complément non reçu à temps',
  'MEDIATION_STARTED': 'Médiation ouverte',
  'SUSPENDED': 'Instruction suspendue',
  'RESUMED': 'Instruction reprise',
  'DECISION_VALIDATED': 'Décision rendue',
  'DECISION_CANCELLED': 'Décision annulée',
  'DECISION_ACCEPTED': 'Décision acceptée',
  'APPEALED': 'Recours déposé',
  'APPEAL_DECIDED': 'Recours examiné',
  'AGREEMENT_LAPSED': 'Accord non confirmé',
  'INSURER_NOTIFIED': 'Dossier transmis à l’assureur',
  'INSURER_ANSWERED': 'Réponse de l’assureur reçue',
  'EXECUTED': 'Décision appliquée',
  'CLOSED': 'Dossier clos',
};

String timelineLabel(String type) => _timelineLabels[type] ?? 'Étape du dossier';

String statusExplanation(Dispute dispute) => switch (dispute.status) {
  DisputeStatus.open || DisputeStatus.toQualify => switch (dispute.slaDueAt) {
    final due? => 'Votre dossier est enregistré. Wayicar le traite avant le ${formatDateTime(due.toLocal())}.',
    null => 'Votre dossier est enregistré. L’équipe Wayicar l’analyse.',
  },
  DisputeStatus.investigating => 'L’équipe Wayicar examine les pièces du dossier.',
  DisputeStatus.awaitingInfo =>
    dispute.infoRequest?.expectedFromMe ?? false
        ? 'L’équipe Wayicar attend un complément de votre part.'
        : 'L’équipe Wayicar attend un complément de l’autre partie.',
  DisputeStatus.mediation => 'Échangez avec l’autre partie dans ce dossier pour trouver un accord.',
  DisputeStatus.suspended =>
    'L’instruction est suspendue : ${dispute.suspensionReason ?? 'Wayicar vous tient informé.'}',
  DisputeStatus.recommended => 'L’équipe Wayicar prépare sa décision.',
  DisputeStatus.decided || DisputeStatus.rejected => switch (dispute.decision?.appealDeadline) {
    final deadline? when !(dispute.decision?.isFinal ?? false) =>
      'Acceptez ou contestez la décision avant le ${formatDateTime(deadline.toLocal())}. Sans réponse, elle s’appliquera.',
    _ => 'La décision va s’appliquer.',
  },
  DisputeStatus.appealed => 'Le recours est examiné par l’administration Wayicar.',
  DisputeStatus.paying => 'La décision est appliquée : les paiements sont en cours.',
  DisputeStatus.closed => 'Le dossier est clos et archivé.',
  DisputeStatus.unknown => 'Le dossier est en cours de traitement.',
};
