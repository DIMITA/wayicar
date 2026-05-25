import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../data/search_repository.dart';
import '../domain/search_filters.dart';
import '../domain/search_result.dart';

final searchFiltersProvider =
    StateNotifierProvider<SearchFiltersController, SearchFilters>(
  (ref) => SearchFiltersController(),
);

class SearchFiltersController extends StateNotifier<SearchFilters> {
  SearchFiltersController() : super(const SearchFilters());

  void setCity(String? v) => state = state.copyWith(city: v, page: 1);

  void setDates(DateTime? from, DateTime? to) =>
      state = state.copyWith(fromDate: from, toDate: to, page: 1);

  void setTransmission(String? v) =>
      state = state.copyWith(transmission: v, page: 1);

  void setWithDriver(bool v) =>
      state = state.copyWith(withDriver: v, page: 1);

  void setMinSeats(int? v) =>
      state = state.copyWith(minSeats: v, page: 1);

  void setPriceMax(int? v) =>
      state = state.copyWith(priceMaxFcfa: v, page: 1);

  void setSort(SearchSort s) => state = state.copyWith(sort: s, page: 1);

  void nextPage() => state = state.copyWith(page: state.page + 1);

  void reset() => state = const SearchFilters();
}

final searchResultsProvider = FutureProvider<SearchResponse>((ref) {
  final filters = ref.watch(searchFiltersProvider);
  return ref.watch(searchRepositoryProvider).search(filters);
});
