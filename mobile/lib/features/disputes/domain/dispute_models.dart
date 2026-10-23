import 'package:flutter/foundation.dart';

import '../../../shared/models/status_tone.dart';
import '../../bookings/domain/booking_codes.dart';

/// Statuses of a dispute case (docs/api/MFC-11.md, D-077).
enum DisputeStatus {
  open('OPEN', 'Ouvert', StatusTone.info),
  toQualify('TO_QUALIFY', 'En analyse', StatusTone.info),
  rejected('REJECTED', 'Rejeté', StatusTone.neutral),
  investigating('INVESTIGATING', 'En instruction', StatusTone.info),
  awaitingInfo('AWAITING_INFO', 'Complément demandé', StatusTone.warning),
  mediation('MEDIATION', 'En médiation', StatusTone.info),
  suspended('SUSPENDED', 'Suspendu', StatusTone.neutral),
  recommended('RECOMMENDED', 'Décision en préparation', StatusTone.info),
  decided('DECISION_VALIDATED', 'Décision rendue', StatusTone.warning),
  appealed('APPEALED', 'Recours en examen', StatusTone.warning),
  paying('PAYMENT_IN_PROGRESS', 'Paiement en cours', StatusTone.info),
  closed('CLOSED', 'Clôturé', StatusTone.success),
  unknown('', 'Statut inconnu', StatusTone.neutral);

  const DisputeStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static DisputeStatus fromApi(Object? value) =>
      values.firstWhere((status) => status.apiName == value, orElse: () => unknown);
}

enum DisputeRole {
  renter('RENTER'),
  owner('OWNER');

  const DisputeRole(this.apiName);

  final String apiName;

  static DisputeRole? fromApi(Object? value) => values.where((role) => role.apiName == value).firstOrNull;
}

/// What the viewer may do on the case, as the API computes it.
enum DisputeUserAction {
  addEvidence('ADD_EVIDENCE'),
  message('MESSAGE'),
  answerInfo('ANSWER_INFO'),
  acceptDecision('ACCEPT_DECISION'),
  appeal('APPEAL');

  const DisputeUserAction(this.apiName);

  final String apiName;
}

/// Types of evidence of MFC-11B §4.
enum EvidenceKind {
  photo('PHOTO', 'Photo'),
  video('VIDEO', 'Vidéo'),
  document('DOCUMENT', 'Document'),
  invoice('INVOICE', 'Facture ou devis'),
  receipt('RECEIPT', 'Reçu'),
  conversation('CONVERSATION', 'Capture de conversation'),
  expertReport('EXPERT_REPORT', 'Rapport d’expertise'),
  insurance('INSURANCE', 'Document d’assurance'),
  contract('CONTRACT', 'Contrat de location'),
  inspection('INSPECTION', 'État des lieux'),
  payment('PAYMENT', 'Paiement'),
  unknown('', 'Pièce');

  const EvidenceKind(this.apiName, this.label);

  final String apiName;
  final String label;

  /// What the phone sends: photos of the vehicle, of a quote or of a conversation.
  static const uploadable = [photo, invoice, conversation, document];

  static EvidenceKind fromApi(Object? value) =>
      values.firstWhere((kind) => kind.apiName.isNotEmpty && kind.apiName == value, orElse: () => unknown);
}

enum EvidenceStatus {
  pending('PENDING', 'En attente de vérification', StatusTone.neutral),
  validated('VALIDATED', 'Validée', StatusTone.success),
  rejected('REJECTED', 'Rejetée', StatusTone.danger),
  archived('ARCHIVED', 'Archivée', StatusTone.neutral),
  deleted('DELETED', 'Retirée', StatusTone.neutral);

  const EvidenceStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static EvidenceStatus fromApi(Object? value) =>
      values.firstWhere((status) => status.apiName == value, orElse: () => pending);
}

/// Types of decision of MFC-11D §4.
enum DecisionType {
  rejected('REJECTED', 'Litige rejeté'),
  amicable('AMICABLE', 'Accord amiable'),
  partialRetention('PARTIAL_RETENTION', 'Retenue partielle de la caution'),
  fullRetention('FULL_RETENTION', 'Retenue totale de la caution'),
  refund('REFUND', 'Remboursement au locataire'),
  compensation('COMPENSATION', 'Indemnisation du propriétaire');

  const DecisionType(this.apiName, this.label);

  final String apiName;
  final String label;

  static DecisionType fromApi(Object? value) =>
      values.firstWhere((type) => type.apiName == value, orElse: () => rejected);
}

Map<String, dynamic> _map(Object? value) => value is Map<String, dynamic> ? value : const {};
List<Map<String, dynamic>> _list(Object? value) =>
    value is List ? value.whereType<Map<String, dynamic>>().toList() : const [];
DateTime? _instant(Object? value) => value is String ? DateTime.tryParse(value) : null;
int _int(Object? value) => value is num ? value.toInt() : 0;
int? _intOrNull(Object? value) => value is num ? value.toInt() : null;
String? _string(Object? value) => value is String && value.isNotEmpty ? value : null;

String disputeCategoryLabel(String code) =>
    DisputeReason.values.where((reason) => reason.apiName == code).firstOrNull?.label ?? 'Autre problème';

@immutable
class DisputeSummary {
  const DisputeSummary({
    required this.id,
    required this.reference,
    required this.bookingId,
    required this.status,
    required this.category,
    required this.createdAt,
    this.bookingReference,
    this.claimedAmount,
    this.slaDueAt,
    this.myRole,
    this.actions = const {},
    this.closedAt,
  });

  factory DisputeSummary.fromJson(Map<String, dynamic> json) => DisputeSummary(
    id: json['id'].toString(),
    reference: json['reference'].toString(),
    bookingId: json['bookingId'].toString(),
    bookingReference: _string(json['bookingReference']),
    status: DisputeStatus.fromApi(json['status']),
    category: json['category']?.toString() ?? 'OTHER',
    claimedAmount: _intOrNull(json['claimedAmount']),
    slaDueAt: _instant(json['slaDueAt']),
    myRole: DisputeRole.fromApi(json['myRole']),
    actions: {
      for (final action in DisputeUserAction.values)
        if ((json['actions'] as List?)?.contains(action.apiName) ?? false) action,
    },
    createdAt: _instant(json['createdAt']) ?? DateTime.fromMillisecondsSinceEpoch(0),
    closedAt: _instant(json['closedAt']),
  );

  final String id;
  final String reference;
  final String bookingId;
  final String? bookingReference;
  final DisputeStatus status;
  final String category;
  final int? claimedAmount;
  final DateTime? slaDueAt;
  final DisputeRole? myRole;
  final Set<DisputeUserAction> actions;
  final DateTime createdAt;
  final DateTime? closedAt;

  String get categoryLabel => disputeCategoryLabel(category);

  bool can(DisputeUserAction action) => actions.contains(action);
}

@immutable
class DisputeEvidence {
  const DisputeEvidence({
    required this.id,
    required this.kind,
    required this.status,
    required this.linked,
    required this.mine,
    required this.uploadedAt,
    this.label,
    this.mime,
    this.url,
    this.rejectionReason,
  });

  factory DisputeEvidence.fromJson(Map<String, dynamic> json) => DisputeEvidence(
    id: json['id'].toString(),
    kind: EvidenceKind.fromApi(json['kind']),
    status: EvidenceStatus.fromApi(json['status']),
    linked: json['source'] == 'LINKED',
    mine: json['mine'] == true,
    uploadedAt: _instant(json['uploadedAt']) ?? DateTime.fromMillisecondsSinceEpoch(0),
    label: _string(json['label']),
    mime: _string(json['mime']),
    url: _string(json['url']),
    rejectionReason: _string(json['rejectionReason']),
  );

  final String id;
  final EvidenceKind kind;
  final EvidenceStatus status;

  /// Contract, inspection or payment joined by the platform.
  final bool linked;
  final bool mine;
  final DateTime uploadedAt;
  final String? label;
  final String? mime;
  final String? url;
  final String? rejectionReason;

  bool get isImage => mime?.startsWith('image/') ?? false;

  String get title => label ?? kind.label;
}

@immutable
class DisputeMessage {
  const DisputeMessage({
    required this.id,
    required this.authorRole,
    required this.mine,
    required this.body,
    required this.sentAt,
    this.answersInfo = false,
  });

  factory DisputeMessage.fromJson(Map<String, dynamic> json) => DisputeMessage(
    id: json['id'].toString(),
    authorRole: json['authorRole']?.toString() ?? '',
    mine: json['mine'] == true,
    body: json['body']?.toString() ?? '',
    sentAt: _instant(json['sentAt']) ?? DateTime.fromMillisecondsSinceEpoch(0),
    answersInfo: json['answersInfo'] == true,
  );

  final String id;
  final String authorRole;
  final bool mine;
  final String body;
  final DateTime sentAt;
  final bool answersInfo;

  bool get fromTeam => authorRole == 'SUPPORT' || authorRole == 'ADMIN';
}

@immutable
class DisputeDecision {
  const DisputeDecision({
    required this.type,
    required this.retainedDepositAmount,
    required this.outstandingAmount,
    required this.renterRefundAmount,
    required this.reason,
    required this.isFinal,
    required this.acceptedByRenter,
    required this.acceptedByOwner,
    this.appealDeadline,
    this.executedAt,
  });

  factory DisputeDecision.fromJson(Map<String, dynamic> json) => DisputeDecision(
    type: DecisionType.fromApi(json['type']),
    retainedDepositAmount: _int(json['retainedDepositAmount']),
    outstandingAmount: _int(json['outstandingAmount']),
    renterRefundAmount: _int(json['renterRefundAmount']),
    reason: json['reason']?.toString() ?? '',
    isFinal: json['final'] == true,
    acceptedByRenter: json['acceptedByRenter'] == true,
    acceptedByOwner: json['acceptedByOwner'] == true,
    appealDeadline: _instant(json['appealDeadline']),
    executedAt: _instant(json['executedAt']),
  );

  final DecisionType type;
  final int retainedDepositAmount;
  final int outstandingAmount;
  final int renterRefundAmount;
  final String reason;
  final bool isFinal;
  final bool acceptedByRenter;
  final bool acceptedByOwner;
  final DateTime? appealDeadline;
  final DateTime? executedAt;

  String get typeLabel => type.label;
}

@immutable
class DisputeInfoRequest {
  const DisputeInfoRequest({required this.message, required this.expectedFromMe, this.dueAt});

  factory DisputeInfoRequest.fromJson(Map<String, dynamic> json) => DisputeInfoRequest(
    message: json['message']?.toString() ?? '',
    expectedFromMe: json['expectedFromMe'] == true,
    dueAt: _instant(json['dueAt']),
  );

  final String message;
  final bool expectedFromMe;
  final DateTime? dueAt;
}

@immutable
class DisputeEvent {
  const DisputeEvent({required this.type, required this.actorRole, required this.at});

  factory DisputeEvent.fromJson(Map<String, dynamic> json) => DisputeEvent(
    type: json['type']?.toString() ?? '',
    actorRole: json['actorRole']?.toString() ?? '',
    at: _instant(json['at']) ?? DateTime.fromMillisecondsSinceEpoch(0),
  );

  final String type;
  final String actorRole;
  final DateTime at;
}

/// The case as a party sees it (ECR-16 « Sinistres & litiges »).
@immutable
class Dispute extends DisputeSummary {
  const Dispute({
    required super.id,
    required super.reference,
    required super.bookingId,
    required super.status,
    required super.category,
    required super.createdAt,
    super.bookingReference,
    super.claimedAmount,
    super.slaDueAt,
    super.myRole,
    super.actions,
    super.closedAt,
    required this.description,
    required this.depositAmount,
    this.openedByMe = false,
    this.overdue = false,
    this.infoRequest,
    this.suspensionReason,
    this.decision,
    this.evidence = const [],
    this.messages = const [],
    this.timeline = const [],
  });

  factory Dispute.fromJson(Map<String, dynamic> json) {
    final summary = DisputeSummary.fromJson(json);
    return Dispute(
      id: summary.id,
      reference: summary.reference,
      bookingId: summary.bookingId,
      status: summary.status,
      category: summary.category,
      createdAt: summary.createdAt,
      bookingReference: summary.bookingReference,
      claimedAmount: summary.claimedAmount,
      slaDueAt: summary.slaDueAt,
      myRole: summary.myRole,
      actions: summary.actions,
      closedAt: summary.closedAt,
      description: json['description']?.toString() ?? '',
      depositAmount: _int(json['depositAmount']),
      openedByMe: json['openedByMe'] == true,
      overdue: json['overdue'] == true,
      infoRequest: json['infoRequest'] == null ? null : DisputeInfoRequest.fromJson(_map(json['infoRequest'])),
      suspensionReason: _string(_map(json['suspension'])['reason']),
      decision: json['decision'] == null ? null : DisputeDecision.fromJson(_map(json['decision'])),
      evidence: _list(json['evidence']).map(DisputeEvidence.fromJson).toList(),
      messages: _list(json['messages']).map(DisputeMessage.fromJson).toList(),
      timeline: _list(json['timeline']).map(DisputeEvent.fromJson).toList(),
    );
  }

  final String description;
  final int depositAmount;
  final bool openedByMe;
  final bool overdue;
  final DisputeInfoRequest? infoRequest;
  final String? suspensionReason;
  final DisputeDecision? decision;
  final List<DisputeEvidence> evidence;
  final List<DisputeMessage> messages;
  final List<DisputeEvent> timeline;
}
