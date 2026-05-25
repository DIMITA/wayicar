class SearchPhoto {
  final String slot;
  final String url;
  final int orderIdx;

  const SearchPhoto({
    required this.slot,
    required this.url,
    required this.orderIdx,
  });

  factory SearchPhoto.fromJson(Map<String, dynamic> j) => SearchPhoto(
    slot: j['slot'] as String,
    url: j['url'] as String,
    orderIdx: (j['orderIdx'] as int?) ?? 0,
  );
}

class SearchHost {
  final String id;
  final String firstName;
  final String? photoUrl;

  const SearchHost({
    required this.id,
    required this.firstName,
    this.photoUrl,
  });

  factory SearchHost.fromJson(Map<String, dynamic> j) => SearchHost(
    id: j['id'] as String,
    firstName: j['firstName'] as String,
    photoUrl: j['photoUrl'] as String?,
  );
}

class SearchResultItem {
  final String id;
  final String make;
  final String model;
  final int year;
  final int dailyPriceFcfa;
  final String pickupAddress;
  final int seats;
  final String transmission;
  final String fuelType;
  final bool withDriverAvailable;
  final int? driverDailyPriceFcfa;
  /// Delivery radius in km. 0 means no delivery option.
  final int deliveryRadiusKm;
  final List<SearchPhoto> photos;
  final SearchHost host;

  String? get thumbnailUrl =>
      photos.where((p) => p.slot == 'front').map((p) => p.url).firstOrNull;

  const SearchResultItem({
    required this.id,
    required this.make,
    required this.model,
    required this.year,
    required this.dailyPriceFcfa,
    required this.pickupAddress,
    required this.seats,
    required this.transmission,
    required this.fuelType,
    required this.withDriverAvailable,
    this.driverDailyPriceFcfa,
    this.deliveryRadiusKm = 0,
    required this.photos,
    required this.host,
  });

  factory SearchResultItem.fromJson(Map<String, dynamic> j) => SearchResultItem(
    id: j['id'] as String,
    make: j['make'] as String,
    model: j['model'] as String,
    year: j['year'] as int,
    dailyPriceFcfa: j['dailyPriceFcfa'] as int,
    pickupAddress: j['pickupAddress'] as String,
    seats: j['seats'] as int,
    transmission: j['transmission'] as String,
    fuelType: j['fuelType'] as String,
    withDriverAvailable: j['withDriverAvailable'] as bool,
    driverDailyPriceFcfa: j['driverDailyPriceFcfa'] as int?,
    deliveryRadiusKm: (j['deliveryRadiusKm'] as int?) ?? 0,
    photos: (j['photos'] as List?)
            ?.cast<Map<String, dynamic>>()
            .map(SearchPhoto.fromJson)
            .toList() ??
        const [],
    host: SearchHost.fromJson(j['host'] as Map<String, dynamic>),
  );
}

class SearchResponse {
  final List<SearchResultItem> items;
  final int page;
  final int pageSize;
  final int total;

  const SearchResponse({
    required this.items,
    required this.page,
    required this.pageSize,
    required this.total,
  });

  factory SearchResponse.fromJson(Map<String, dynamic> j) => SearchResponse(
    items: (j['items'] as List)
        .cast<Map<String, dynamic>>()
        .map(SearchResultItem.fromJson)
        .toList(),
    page: j['page'] as int,
    pageSize: j['pageSize'] as int,
    total: j['total'] as int,
  );
}
