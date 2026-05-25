enum SearchSort {
  relevance('relevance'),
  priceAsc('price_asc'),
  priceDesc('price_desc');

  final String apiValue;
  const SearchSort(this.apiValue);
}

class SearchFilters {
  final String? city;
  final DateTime? fromDate;
  final DateTime? toDate;
  final String? transmission;
  final bool withDriver;
  final int? minSeats;
  final int? priceMaxFcfa;
  final SearchSort sort;
  final int page;
  final int pageSize;

  const SearchFilters({
    this.city,
    this.fromDate,
    this.toDate,
    this.transmission,
    this.withDriver = false,
    this.minSeats,
    this.priceMaxFcfa,
    this.sort = SearchSort.relevance,
    this.page = 1,
    this.pageSize = 20,
  });

  SearchFilters copyWith({
    Object? city = _sentinel,
    Object? fromDate = _sentinel,
    Object? toDate = _sentinel,
    Object? transmission = _sentinel,
    bool? withDriver,
    Object? minSeats = _sentinel,
    Object? priceMaxFcfa = _sentinel,
    SearchSort? sort,
    int? page,
    int? pageSize,
  }) {
    return SearchFilters(
      city: city == _sentinel ? this.city : city as String?,
      fromDate: fromDate == _sentinel ? this.fromDate : fromDate as DateTime?,
      toDate: toDate == _sentinel ? this.toDate : toDate as DateTime?,
      transmission: transmission == _sentinel ? this.transmission : transmission as String?,
      withDriver: withDriver ?? this.withDriver,
      minSeats: minSeats == _sentinel ? this.minSeats : minSeats as int?,
      priceMaxFcfa: priceMaxFcfa == _sentinel ? this.priceMaxFcfa : priceMaxFcfa as int?,
      sort: sort ?? this.sort,
      page: page ?? this.page,
      pageSize: pageSize ?? this.pageSize,
    );
  }

  Map<String, dynamic> toQueryParams() {
    final m = <String, dynamic>{
      'sort': sort.apiValue,
      'page': page,
      'pageSize': pageSize,
    };
    if (city != null && city!.isNotEmpty) m['city'] = city;
    if (fromDate != null) m['fromDate'] = _isoDate(fromDate!);
    if (toDate != null) m['toDate'] = _isoDate(toDate!);
    if (transmission != null) m['transmission'] = transmission;
    if (withDriver) m['withDriver'] = 'true';
    if (minSeats != null) m['minSeats'] = minSeats;
    if (priceMaxFcfa != null) m['priceMaxFcfa'] = priceMaxFcfa;
    return m;
  }

  static String _isoDate(DateTime d) =>
      '${d.year.toString().padLeft(4, '0')}-'
      '${d.month.toString().padLeft(2, '0')}-'
      '${d.day.toString().padLeft(2, '0')}';
}

// Sentinel object used by copyWith to distinguish null from "not provided".
const Object _sentinel = Object();
