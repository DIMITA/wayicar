const zones = ['FRONT', 'REAR', 'LEFT', 'RIGHT', 'FRONT_RIGHT', 'REAR_LEFT', 'INTERIOR', 'DASHBOARD'];

Map<String, dynamic> mediaJson({String id = 'm1', String zone = 'FRONT', bool mine = true}) => {
      'id': id,
      'zone': zone,
      'kind': 'PHOTO',
      'url': '/bookings/b1/inspections/check-in/media/$id/file',
      'mine': mine,
      'uploadedBy': 'OWNER',
      'receivedAt': '2026-10-24T08:04:00.000Z',
    };

Map<String, dynamic> damageJson({
  String id = 'd1',
  String type = 'SCRATCH_DENT',
  String zone = 'REAR',
  int? estimatedAmount,
  List<String> mediaIds = const ['m2'],
  bool mine = false,
}) =>
    {
      'id': id,
      'type': type,
      'severity': 'MINOR',
      'zone': zone,
      'description': 'Rayure de 15 cm sur le pare-chocs arrière',
      'mediaIds': mediaIds,
      'status': 'DECLARED',
      'declaredBy': 'OWNER',
      'estimatedAmount': estimatedAmount,
      'mine': mine,
    };

Map<String, dynamic> inspectionJson({
  String phase = 'CHECK_IN',
  String status = 'DRAFT',
  int version = 3,
  int? mileageKm = 48210,
  String? fuelLevel = 'FULL',
  List<String> missing = const [],
  List<String> photographed = zones,
  List<Map<String, dynamic>> damages = const [],
  List<String> signedBy = const [],
  bool canSign = false,
  bool signedByMe = false,
  bool? canEdit,
  Map<String, dynamic>? refusal,
}) {
  final locked = const ['VALIDATED', 'DISPUTED', 'ARCHIVED'].contains(status);
  return {
    'id': 'i-$phase',
    'bookingId': 'b1',
    'phase': phase,
    'status': status,
    'version': version,
    'mileageKm': mileageKm,
    'fuelLevel': fuelLevel,
    'accessories': ['KEYS', 'REGISTRATION'],
    'notes': <String, String>{},
    'signatures': [for (final party in signedBy) {'party': party, 'signedAt': '2026-10-24T08:10:00.000Z', 'version': version}],
    'refusal': refusal,
    'missing': missing,
    'media': [
      for (var i = 0; i < photographed.length; i++) mediaJson(id: 'm${i + 1}', zone: photographed[i]),
    ],
    'damages': damages,
    'canEdit': canEdit ?? !locked,
    'canSign': canSign,
    'signedByMe': signedByMe,
    'firstSignedAt': signedBy.isEmpty ? null : '2026-10-24T08:10:00.000Z',
    'validatedAt': locked ? '2026-10-24T08:12:00.000Z' : null,
  };
}

Map<String, dynamic> reportJson({bool withFees = false, String claimStatus = 'PENDING_RESPONSE', bool canRespond = true}) => {
      'status': withFees ? 'DISCREPANCY_DETECTED' : 'NO_DISCREPANCY',
      'items': [
        {
          'element': 'MILEAGE',
          'checkIn': 48210,
          'checkOut': withFees ? 49120 : 48790,
          'delta': withFees ? 910 : 580,
          'significant': withFees,
        },
        {
          'element': 'FUEL',
          'checkIn': 'FULL',
          'checkOut': withFees ? 'HALF' : 'FULL',
          'delta': withFees ? 2 : 0,
          'significant': withFees,
        },
        {'element': 'PHOTOS', 'checkIn': 8, 'checkOut': 8, 'delta': 0, 'significant': false},
        {'element': 'ACCESSORIES', 'checkIn': 2, 'checkOut': 2, 'delta': 0, 'significant': false, 'missing': <String>[]},
        {'element': 'DAMAGES', 'checkIn': 0, 'checkOut': 0, 'delta': 0, 'significant': false},
        {'element': 'RETURN_TIME', 'checkIn': null, 'checkOut': null, 'delta': 0, 'significant': false},
      ],
      'lines': withFees
          ? [
              {'kind': 'EXTRA_MILEAGE', 'quantity': 160, 'unitAmount': 150, 'amount': 24000, 'drivenKm': 910},
              {'kind': 'FUEL', 'quantity': 2, 'unitAmount': 6000, 'amount': 12000},
            ]
          : <Map<String, dynamic>>[],
      'totalAmount': withFees ? 36000 : 0,
      'depositAmount': 100000,
      'retainedAmount': withFees ? 36000 : 0,
      'refundedAmount': withFees ? 64000 : 100000,
      'outstandingAmount': 0,
      'claim': withFees
          ? {
              'status': claimStatus,
              'deadline': '2026-10-29T16:40:00.000Z',
              'respondedAt': null,
              'contestReason': null,
              'canRespond': canRespond,
            }
          : null,
      'sha256': 'a' * 64,
      'generatedAt': '2026-10-27T16:40:00.000Z',
    };

Map<String, dynamic> overviewJson({
  Map<String, dynamic>? checkIn,
  Map<String, dynamic>? checkOut,
  Map<String, dynamic>? report,
}) =>
    {
      'checkIn': checkIn,
      'checkOut': checkOut,
      'report': report,
      'requiredZones': zones,
      'accessoryCatalog': ['KEYS', 'SPARE_KEY', 'REGISTRATION', 'INSURANCE', 'SPARE_WHEEL', 'JACK'],
      'fuelLevels': ['EMPTY', 'QUARTER', 'HALF', 'THREE_QUARTERS', 'FULL'],
    };
