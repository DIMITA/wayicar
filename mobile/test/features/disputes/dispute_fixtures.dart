/// API views of MFC-11 (docs/api/MFC-11.md), as the renter sees them.
Map<String, dynamic> disputeSummaryJson({
  String id = 'd1',
  String status = 'INVESTIGATING',
  List<String> actions = const ['ADD_EVIDENCE', 'MESSAGE'],
}) => {
  'id': id,
  'reference': 'LIT-7KQ2MX',
  'bookingId': 'b1',
  'bookingReference': 'WAY-4821',
  'status': status,
  'category': 'DAMAGE',
  'priority': 'NORMAL',
  'claimedAmount': 60000,
  'slaDueAt': '2026-10-26T10:00:00Z',
  'archiveStatus': 'ACTIVE',
  'myRole': 'RENTER',
  'actions': actions,
  'createdAt': '2026-10-23T10:00:00Z',
  'closedAt': null,
};

Map<String, dynamic> decisionJson({bool acceptedByRenter = false, int outstanding = 0}) => {
  'type': 'PARTIAL_RETENTION',
  'ownerCompensation': 40000 + outstanding,
  'retainedDepositAmount': 40000,
  'outstandingAmount': outstanding,
  'renterRefundAmount': 0,
  'reason': 'Photos du départ et du retour comparées, devis du carrossier joint.',
  'decidedAt': '2026-10-24T10:00:00Z',
  'final': false,
  'appealDeadline': '2026-10-27T10:00:00Z',
  'acceptedByRenter': acceptedByRenter,
  'acceptedByOwner': false,
  'executedAt': null,
};

Map<String, dynamic> disputeJson({
  String status = 'INVESTIGATING',
  List<String> actions = const ['ADD_EVIDENCE', 'MESSAGE'],
  Map<String, dynamic>? decision,
  Map<String, dynamic>? infoRequest,
  List<Map<String, dynamic>> messages = const [],
  List<Map<String, dynamic>>? evidence,
}) => {
  ...disputeSummaryJson(status: status, actions: actions),
  'severity': 'MEDIUM',
  'source': 'MANUAL',
  'description': 'Jante avant gauche rayée au retour.',
  'depositAmount': 100000,
  'openedByRole': 'OWNER',
  'openedByMe': false,
  'autoQualified': true,
  'overdue': false,
  'assigned': true,
  'infoRequest': infoRequest,
  'suspension': null,
  'decision': decision,
  'appeal': null,
  'evidence':
      evidence ??
      [
        {
          'id': 'e1',
          'kind': 'CONTRACT',
          'source': 'LINKED',
          'status': 'VALIDATED',
          'label': 'Contrat de location',
          'mime': null,
          'url': null,
          'mine': false,
          'uploadedAt': '2026-10-23T10:00:00Z',
        },
        {
          'id': 'e2',
          'kind': 'INVOICE',
          'source': 'UPLOAD',
          'status': 'PENDING',
          'label': null,
          'mime': 'application/pdf',
          'url': '/disputes/d1/evidence/e2/file',
          'mine': false,
          'uploadedAt': '2026-10-23T11:00:00Z',
        },
      ],
  'messages': messages,
  'timeline': [
    {'type': 'OPENED', 'actorRole': 'OWNER', 'at': '2026-10-23T10:00:00Z'},
    {'type': 'ASSIGNED', 'actorRole': 'SUPPORT', 'at': '2026-10-23T12:00:00Z'},
  ],
};

Map<String, dynamic> messageJson({String id = 'm1', String role = 'OWNER', bool mine = false, String? body}) => {
  'id': id,
  'authorRole': role,
  'mine': mine,
  'body': body ?? 'La jante était intacte au départ.',
  'internal': false,
  'answersInfo': false,
  'sentAt': '2026-10-23T13:00:00Z',
};
