/// Payloads shaped like docs/api/MFC-03.md.
Map<String, dynamic> vehicleJson({
  int depositAmount = 100000,
  String id = 'v1',
  String status = 'DRAFT',
  Map<String, dynamic>? decision,
  String brand = 'Toyota',
  String model = 'Corolla',
  int year = 2019,
  String plateNumber = 'AB1234RB',
  String? energy = 'PETROL',
  String? description = 'Berline confortable, entretenue chez le concessionnaire.',
  List<String> equipment = const ['AIR_CONDITIONING'],
  List<Map<String, dynamic>> options = const [
    {'code': 'CHILD_SEAT', 'price': 2000, 'unit': 'PER_DAY'},
  ],
  int? dailyPrice = 35000,
  List<Map<String, dynamic>>? photos,
  List<Map<String, dynamic>>? requiredDocuments,
  Map<String, dynamic>? readiness,
  double? latitude = 6.35,
}) =>
    {
      'id': id,
      'status': status,
      'decision': decision,
      'plateNumber': plateNumber,
      'vin': null,
      'brand': brand,
      'model': model,
      'version': null,
      'year': year,
      'mileageKm': 85000,
      'energy': energy,
      'transmission': 'AUTOMATIC',
      'seats': 5,
      'doors': 4,
      'color': 'Gris',
      'category': 'SEDAN',
      'powerHp': 132,
      'trunkLitres': 470,
      'evRangeKm': null,
      'evPlugType': null,
      'evChargingKw': null,
      'description': description,
      'equipment': equipment,
      'options': options,
      'location': {
        'countryCode': 'BJ',
        'city': 'Cotonou',
        'locationLabel': 'Fidjrossè',
        'address': 'Rue 12.345, maison bleue',
        'latitude': latitude,
        'longitude': latitude == null ? null : 2.38,
        'timezone': 'Africa/Porto-Novo',
      },
      'handoverStartTime': '08:00',
      'handoverEndTime': '19:00',
      'instantBooking': false,
      'rentalRules': 'Non-fumeur.',
      'pricing': {
        'currency': 'XOF',
        'dailyPrice': dailyPrice,
        'weeklyDiscountPercent': 10,
        'monthlyDiscountPercent': 20,
        'minRentalDays': 1,
        'maxRentalDays': null,
        'includedKmPerDay': 200,
        'extraKmPrice': 150,
        'depositAmount': depositAmount,
      },
      'mainPhotoUrl': 'https://cdn.test/p1.jpg',
      'photos': photos ?? [photoJson()],
      'requiredDocuments': requiredDocuments ??
          [
            {'type': 'REGISTRATION', 'validity': 'VALID', 'documentId': 'd1', 'expiryDate': null},
            {'type': 'INSURANCE', 'validity': 'ABSENT', 'documentId': null, 'expiryDate': null},
          ],
      'readiness': readiness ??
          {
            'ready': false,
            'missingFields': ['dailyPrice'],
            'technicalIssues': [],
            'documents': {'missing': ['INSURANCE'], 'expired': [], 'rejected': [], 'inReview': []},
            'photos': {'count': 1, 'min': 5},
          },
      'submittedAt': null,
      'publishedAt': null,
      'archivedAt': null,
      'deletedAt': null,
      'createdAt': '2026-10-19T10:00:00.000Z',
      'updatedAt': '2026-10-20T09:00:00.000Z',
    };

Map<String, dynamic> readyReadiness() => {
      'ready': true,
      'missingFields': [],
      'technicalIssues': [],
      'documents': {'missing': [], 'expired': [], 'rejected': [], 'inReview': []},
      'photos': {'count': 5, 'min': 5},
    };

Map<String, dynamic> photoJson({
  String id = 'p1',
  int position = 0,
  String? angle = 'FRONT',
  String status = 'PENDING',
  String? rejectionReason,
}) =>
    {
      'id': id,
      'url': status == 'REJECTED' ? null : 'https://cdn.test/$id.jpg',
      'position': position,
      'angle': angle,
      'status': status,
      'rejectionReason': rejectionReason,
      'createdAt': '2026-10-19T10:00:00.000Z',
    };

Map<String, dynamic> summaryJson({
  String id = 'v1',
  String status = 'DRAFT',
  String brand = 'Toyota',
  String model = 'Corolla',
  int? dailyPrice = 35000,
}) =>
    {
      'id': id,
      'status': status,
      'brand': brand,
      'model': model,
      'year': 2019,
      'plateNumber': 'AB1234RB',
      'city': 'Cotonou',
      'dailyPrice': dailyPrice,
      'mainPhotoUrl': null,
      'updatedAt': '2026-10-20T09:00:00.000Z',
    };

Map<String, dynamic> catalogJson() => {
      'categories': ['ECONOMY', 'SEDAN', 'SUV', 'PICKUP', 'MINIVAN', 'VAN', 'PREMIUM'],
      'energies': ['PETROL', 'DIESEL', 'HYBRID', 'ELECTRIC', 'LPG'],
      'transmissions': ['MANUAL', 'AUTOMATIC'],
      'countries': ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG'],
      'equipment': {
        'COMFORT': ['AIR_CONDITIONING', 'GPS', 'BLUETOOTH'],
        'SAFETY': ['ABS', 'ESP'],
      },
      'options': {
        'ACCESSORY': ['CHILD_SEAT', 'ROOF_RACK'],
        'SERVICE': ['ADDITIONAL_DRIVER', 'FULL_TANK'],
      },
      'optionUnits': ['PER_DAY', 'PER_RENTAL'],
      'photoAngles': ['FRONT', 'REAR', 'LEFT', 'RIGHT', 'INTERIOR_FRONT', 'INTERIOR_REAR', 'TRUNK', 'DASHBOARD', 'WHEELS', 'DAMAGE', 'OTHER'],
      'documentTypes': ['REGISTRATION', 'INSURANCE', 'TECHNICAL_INSPECTION', 'RENTAL_AUTHORISATION', 'MANDATE'],
      'requiredDocuments': ['REGISTRATION', 'INSURANCE'],
      'documentsRequiringExpiry': ['INSURANCE', 'TECHNICAL_INSPECTION'],
      'maintenanceTypes': [
        'PREVENTIVE_MAINTENANCE',
        'CORRECTIVE_MAINTENANCE',
        'BREAKDOWN',
        'ACCIDENT',
        'EXCEPTIONAL_CLEANING',
        'MANUFACTURER_RECALL',
      ],
      'limits': {
        'minPhotos': 5,
        'maxPhotos': 20,
        'photoMaxBytes': 8388608,
        'documentMaxBytes': 8388608,
        'minDailyPrice': 5000,
        'maxDailyPrice': 500000,
        'maxDiscountPercent': 50,
        'weeklyDiscountMinDays': 7,
        'monthlyDiscountMinDays': 30,
        'descriptionMinLength': 30,
        'calendarHorizonDays': 365,
      },
    };

Map<String, dynamic> documentJson({
  String id = 'd1',
  String type = 'INSURANCE',
  String status = 'IN_REVIEW',
  String validity = 'IN_REVIEW',
  String? expiryDate = '2027-10-20',
  String? rejectionReason,
  String? reviewMessage,
  String? replacementRequestedAt,
}) =>
    {
      'id': id,
      'type': type,
      'status': status,
      'validity': validity,
      'documentNumber': 'POL-123',
      'holderName': null,
      'issueDate': null,
      'expiryDate': expiryDate,
      'issuingAuthority': 'NSIA',
      'sides': ['FRONT'],
      'rejectionReason': rejectionReason,
      'reviewMessage': reviewMessage,
      'replacementRequestedAt': replacementRequestedAt,
      'createdAt': '2026-10-19T10:00:00.000Z',
      'reviewedAt': null,
    };

Map<String, dynamic> calendarJson({List<Map<String, dynamic>> entries = const [], List<String> reasons = const []}) => {
      'vehicleId': 'v1',
      'from': '2026-10-31T23:00:00.000Z',
      'to': '2026-11-30T23:00:00.000Z',
      'unavailableReasons': reasons,
      'entries': entries,
    };

Map<String, dynamic> entryJson({
  String id = 'b1',
  String type = 'BLOCKED',
  String startAt = '2026-11-02T23:00:00.000Z',
  String? endAt = '2026-11-04T23:00:00.000Z',
  String? note,
  String? maintenanceType,
}) =>
    {
      'id': id,
      'type': type,
      'startAt': startAt,
      'endAt': endAt,
      'note': ?note,
      'maintenanceType': ?maintenanceType,
    };

Map<String, dynamic> priceRuleJson({
  String id = 'r1',
  String kind = 'SEASONAL',
  String status = 'PLANNED',
  int? dailyPrice = 45000,
  int? discountPercent,
}) =>
    {
      'id': id,
      'kind': kind,
      'label': kind == 'SEASONAL' ? 'Fêtes de fin d’année' : 'Promo Tabaski',
      'startDate': '2026-12-20',
      'endDate': '2027-01-05',
      'dailyPrice': dailyPrice,
      'discountPercent': discountPercent,
      'status': status,
      'createdAt': '2026-10-19T10:00:00.000Z',
    };

Map<String, dynamic> maintenanceJson({
  String id = 'm1',
  String type = 'PREVENTIVE_MAINTENANCE',
  String status = 'PLANNED',
  bool critical = false,
  String? endAt = '2026-11-12T23:00:00.000Z',
  String? resolution,
}) =>
    {
      'id': id,
      'vehicleId': 'v1',
      'type': type,
      'status': status,
      'startAt': '2026-11-10T23:00:00.000Z',
      'endAt': endAt,
      'description': 'Vidange',
      'resolution': resolution,
      'critical': critical,
      'resolvedAt': null,
      'closedAt': null,
      'createdAt': '2026-10-19T10:00:00.000Z',
    };

Map<String, dynamic> quoteJson() => {
      'vehicleId': 'v1',
      'startAt': '2026-11-02T08:00:00.000Z',
      'endAt': '2026-11-09T08:00:00.000Z',
      'currency': 'XOF',
      'days': 7,
      'dayLines': [
        {'date': '2026-11-02', 'price': 45000, 'promotionPercent': 0},
      ],
      'baseAmount': 265000,
      'promotionDiscount': 10500,
      'longDurationDiscountPercent': 10,
      'longDurationDiscount': 25450,
      'options': [
        {'code': 'CHILD_SEAT', 'unit': 'PER_DAY', 'unitPrice': 2000, 'quantity': 7, 'amount': 14000},
      ],
      'optionsAmount': 14000,
      'totalAmount': 243050,
      'includedKm': 1400,
      'available': true,
      'unavailableReasons': [],
    };

Map<String, dynamic> historyJson({
  String action = 'UPDATED',
  String? fromStatus,
  String? toStatus,
  Map<String, dynamic>? details,
  String? comment,
}) =>
    {
      'id': 'h-$action',
      'action': action,
      'actorId': 'u1',
      'fromStatus': fromStatus,
      'toStatus': toStatus,
      'details': details,
      'reason': null,
      'comment': comment,
      'occurredAt': '2026-10-20T09:00:00.000Z',
    };
