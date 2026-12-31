/// API payloads of docs/api/MFC-04.md and MFC-03G.
library;

Map<String, dynamic> resultJson({
  String id = 'v1',
  String brand = 'Toyota',
  String model = 'Corolla',
  int dailyPrice = 35000,
  Map<String, dynamic>? period,
  double? distanceKm = 1.4,
  bool? favorite = false,
  List<String> badges = const ['NEW'],
  double? ratingAverage = 4.6,
  int ratingCount = 9,
  double latitude = 6.35,
  double longitude = 2.38,
  String? mainPhotoUrl,
}) =>
    {
      'id': id,
      'brand': brand,
      'model': model,
      'year': 2019,
      'category': 'SEDAN',
      'transmission': 'AUTOMATIC',
      'energy': 'PETROL',
      'seats': 5,
      'equipment': ['AIR_CONDITIONING', 'GPS'],
      'mainPhotoUrl': mainPhotoUrl,
      'location': {
        'countryCode': 'BJ',
        'city': 'Cotonou',
        'locationLabel': 'Fidjrossè',
        'approximate': {'latitude': latitude, 'longitude': longitude},
      },
      'distanceKm': distanceKm,
      'pricing': {'currency': 'XOF', 'dailyPrice': dailyPrice, 'period': period},
      'includedKmPerDay': 200,
      'instantBooking': false,
      'rating': {'average': ratingAverage, 'count': ratingCount},
      'badges': badges,
      'favorite': favorite,
      'publishedAt': '2026-10-01T09:00:00.000Z',
    };

Map<String, dynamic> pageJson({
  int page = 1,
  int pageSize = 20,
  int? total,
  List<Map<String, dynamic>>? results,
  Map<String, dynamic>? alternatives,
}) {
  final items = results ?? [resultJson()];
  return {
    'page': page,
    'pageSize': pageSize,
    'total': total ?? items.length,
    'radiusKm': 15,
    'results': items,
    'alternatives': alternatives,
  };
}

Map<String, dynamic> facetsJson() => {
      'categories': {'ECONOMY': 1, 'SEDAN': 1, 'SUV': 2},
      'energies': {'DIESEL': 1, 'HYBRID': 1},
      'transmissions': {'AUTOMATIC': 1, 'MANUAL': 1},
      'instantBooking': {'true': 1, 'false': 1},
    };

Map<String, dynamic> publicVehicleJson({
  String id = 'v1',
  List<Map<String, dynamic>>? options,
  Map<String, dynamic>? approximate = const {'latitude': 6.35, 'longitude': 2.38},
  bool instantBooking = true,
  Map<String, dynamic>? delivery,
  int? halfDayPrice,
}) => {
      'id': id,
      'brand': 'Toyota',
      'model': 'RAV4',
      'version': 'GX',
      'year': 2020,
      'mileageKm': 54000,
      'energy': 'HYBRID',
      'transmission': 'AUTOMATIC',
      'seats': 5,
      'doors': 5,
      'color': 'Blanc',
      'category': 'SUV',
      'powerHp': 218,
      'trunkLitres': 580,
      'evRangeKm': null,
      'evPlugType': null,
      'evChargingKw': null,
      'description': 'SUV hybride récent, idéal pour les trajets en famille.',
      'equipment': ['AIR_CONDITIONING', 'BLUETOOTH', 'ABS'],
      'options': options ??
          [
            {'code': 'CHILD_SEAT', 'price': 2000, 'unit': 'PER_DAY'},
          ],
      'location': {
        'countryCode': 'BJ',
        'city': 'Cotonou',
        'locationLabel': 'Fidjrossè',
        'timezone': 'Africa/Porto-Novo',
        'approximate': approximate,
      },
      'handoverStartTime': '08:00',
      'handoverEndTime': '19:00',
      'instantBooking': instantBooking,
      'rentalRules': 'Non-fumeur.',
      'pricing': {
        'currency': 'XOF',
        'dailyPrice': 45000,
        'halfDayPrice': halfDayPrice,
        'delivery': delivery,
        'weeklyDiscountPercent': 10,
        'monthlyDiscountPercent': 20,
        'minRentalDays': 1,
        'maxRentalDays': 30,
        'includedKmPerDay': 200,
        'extraKmPrice': 150,
        'depositAmount': 100000,
      },
      'cancellation': {
        'policy': 'FLEXIBLE',
        'tiers': [
          {'minHoursBeforeStart': 24, 'refundPercent': 100},
        ],
      },
      'mainPhotoUrl': null,
      'photos': [
        {'id': 'p1', 'url': 'http://files.test/p1.jpg', 'angle': 'FRONT'},
        {'id': 'p2', 'url': 'http://files.test/p2.jpg', 'angle': 'REAR'},
      ],
      'owner': {'firstName': 'Awa'},
      'rating': {'average': 4.8, 'count': 12},
      'publishedAt': '2026-09-01T09:00:00.000Z',
    };

Map<String, dynamic> quoteJson({bool available = true, List<String> reasons = const []}) => {
      'vehicleId': 'v1',
      'startAt': '2026-11-02T08:00:00.000Z',
      'endAt': '2026-11-05T08:00:00.000Z',
      'currency': 'XOF',
      'days': 3,
      'dayLines': [
        {'date': '2026-11-02', 'price': 45000, 'promotionPercent': 0},
      ],
      'baseAmount': 135000,
      'promotionDiscount': 5000,
      'longDurationDiscountPercent': 0,
      'longDurationDiscount': 0,
      'options': <Map<String, dynamic>>[],
      'optionsAmount': 0,
      'totalAmount': 130000,
      'includedKm': 600,
      'available': available,
      'unavailableReasons': reasons,
    };

Map<String, dynamic> availabilityJson({List<Map<String, String>> unavailable = const []}) => {
      'vehicleId': 'v1',
      'from': '2026-11-01T00:00:00.000Z',
      'to': '2026-12-01T00:00:00.000Z',
      'bookable': true,
      'unavailable': unavailable,
    };

Map<String, dynamic> favoriteJson({String id = 'v1', String status = 'AVAILABLE'}) => {
      'vehicleId': id,
      'addedAt': '2026-10-19T10:00:00.000Z',
      'status': status,
      'vehicle': {
        'id': id,
        'brand': 'Toyota',
        'model': 'Corolla',
        'year': 2019,
        'mainPhotoUrl': null,
        'location': {'countryCode': 'BJ', 'city': 'Cotonou', 'locationLabel': 'Fidjrossè'},
        'pricing': {'currency': 'XOF', 'dailyPrice': 35000},
        'rating': {'average': null, 'count': 0},
      },
    };

Map<String, dynamic> comparisonJson() => {
      'period': {'startAt': '2026-11-02T08:00:00.000Z', 'endAt': '2026-11-05T08:00:00.000Z', 'days': 3},
      'items': [
        {
          'id': 'v1',
          'listed': true,
          'bookable': true,
          'unavailableReasons': <String>[],
          'quote': quoteJson(),
          'distanceKm': 0,
          'vehicle': publicVehicleJson(),
        },
        {
          'id': 'v2',
          'listed': true,
          'bookable': false,
          'unavailableReasons': ['BLOCKED'],
          'quote': null,
          'distanceKm': 3.1,
          'vehicle': {...publicVehicleJson(id: 'v2'), 'model': 'Hilux', 'category': 'PICKUP'},
        },
        {'id': 'v3', 'listed': false, 'bookable': false, 'vehicle': null},
      ],
      'differences': ['model', 'category', 'distanceKm'],
    };
