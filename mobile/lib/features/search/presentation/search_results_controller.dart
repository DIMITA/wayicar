import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../data/search_local_store.dart';
import '../data/search_providers.dart';
import '../domain/search_criteria.dart';
import '../domain/search_results.dart';
import 'saved_searches_controller.dart';

enum SearchStatus { idle, loading, ready, failure }

const _unset = Object();

@immutable
class SearchState {
  const SearchState({
    this.criteria,
    this.status = SearchStatus.idle,
    this.results = const [],
    this.total = 0,
    this.page = 0,
    this.pageSize = 20,
    this.alternatives,
    this.failure,
    this.loadingMore = false,
    this.moreFailure,
    this.cachedAt,
  });

  final SearchCriteria? criteria;
  final SearchStatus status;
  final List<VehicleResult> results;
  final int total;
  final int page;
  final int pageSize;
  final SearchAlternatives? alternatives;

  /// Why the first page could not be shown.
  final AppFailure? failure;
  final bool loadingMore;

  /// Why the next page could not be loaded: the list stays, with a retry.
  final AppFailure? moreFailure;

  /// Set when the results are the offline copy of an earlier search.
  final DateTime? cachedAt;

  bool get isEmpty => status == SearchStatus.ready && results.isEmpty;

  bool get isOfflineCopy => cachedAt != null;

  bool get hasMore => !isOfflineCopy && page * pageSize < total;

  SearchState copyWith({
    SearchCriteria? criteria,
    SearchStatus? status,
    List<VehicleResult>? results,
    int? total,
    int? page,
    int? pageSize,
    Object? alternatives = _unset,
    Object? failure = _unset,
    bool? loadingMore,
    Object? moreFailure = _unset,
    Object? cachedAt = _unset,
  }) =>
      SearchState(
        criteria: criteria ?? this.criteria,
        status: status ?? this.status,
        results: results ?? this.results,
        total: total ?? this.total,
        page: page ?? this.page,
        pageSize: pageSize ?? this.pageSize,
        alternatives: alternatives == _unset ? this.alternatives : alternatives as SearchAlternatives?,
        failure: failure == _unset ? this.failure : failure as AppFailure?,
        loadingMore: loadingMore ?? this.loadingMore,
        moreFailure: moreFailure == _unset ? this.moreFailure : moreFailure as AppFailure?,
        cachedAt: cachedAt == _unset ? this.cachedAt : cachedAt as DateTime?,
      );
}

/// The current search of MFC-04A/B/C: first page, infinite scroll by page
/// number, offline copy of the last results (RG-SRCH-03).
class SearchResultsController extends Notifier<SearchState> {
  /// Answers of an older search are dropped.
  int _generation = 0;

  @override
  SearchState build() => const SearchState();

  Future<void> search(SearchCriteria criteria) async {
    final generation = ++_generation;
    state = SearchState(criteria: criteria, status: SearchStatus.loading, pageSize: state.pageSize);
    final result = await ref.read(searchRepositoryProvider).search(criteria);
    if (!ref.mounted || generation != _generation) return;
    switch (result) {
      case Success(:final value):
        state = SearchState(
          criteria: criteria,
          status: SearchStatus.ready,
          results: _unique(value.results),
          total: value.total,
          page: value.page,
          pageSize: value.pageSize,
          alternatives: value.alternatives,
        );
        // The API records each first page in the history of a signed-in user.
        if (ref.read(isSignedInProvider)) ref.invalidate(searchHistoryProvider);
        await _keepOfflineCopy();
      case Failure(:final failure):
        final cached = failure.isNetwork ? ref.read(searchLocalStoreProvider).readLastSearch() : null;
        state = cached == null
            ? state.copyWith(status: SearchStatus.failure, failure: failure)
            : SearchState(
                criteria: cached.criteria,
                status: SearchStatus.ready,
                results: cached.results,
                total: cached.total,
                cachedAt: cached.savedAt,
              );
    }
  }

  Future<void> loadMore() async {
    if (!state.hasMore || state.loadingMore || state.status != SearchStatus.ready) return;
    final criteria = state.criteria!;
    final generation = _generation;
    state = state.copyWith(loadingMore: true, moreFailure: null);
    final result = await ref.read(searchRepositoryProvider).search(criteria, page: state.page + 1);
    if (!ref.mounted || generation != _generation) return;
    switch (result) {
      case Success(:final value):
        state = state.copyWith(
          results: _unique([...state.results, ...value.results]),
          total: value.total,
          page: value.page,
          loadingMore: false,
        );
        await _keepOfflineCopy();
      case Failure(:final failure):
        state = state.copyWith(loadingMore: false, moreFailure: failure);
    }
  }

  Future<void> refresh() async {
    final criteria = state.criteria;
    if (criteria != null) await search(criteria);
  }

  Future<void> applyFilters(SearchFilters filters) => _restart((criteria) => criteria.withFilters(filters));

  Future<void> sortBy(SearchSort sort) => _restart((criteria) => criteria.withSort(sort));

  /// Map ↔ list synchronisation: the list shows the area left on the map.
  Future<void> searchArea(GeoBounds bounds) => _restart((criteria) => criteria.withBounds(bounds));

  Future<void> _restart(SearchCriteria Function(SearchCriteria) change) async {
    final criteria = state.criteria;
    if (criteria != null) await search(change(criteria));
  }

  Future<void> _keepOfflineCopy() => ref.read(searchLocalStoreProvider).writeLastSearch(CachedSearch(
        criteria: state.criteria!,
        results: state.results,
        total: state.total,
        savedAt: ref.read(clockProvider)(),
      ));

  /// A listing published between two pages shifts the results: dedupe by id.
  static List<VehicleResult> _unique(List<VehicleResult> results) {
    final seen = <String>{};
    return [for (final result in results) if (seen.add(result.id)) result];
  }
}

final searchResultsProvider =
    NotifierProvider<SearchResultsController, SearchState>(SearchResultsController.new);
