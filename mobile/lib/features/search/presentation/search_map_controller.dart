import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../data/search_providers.dart';
import '../domain/search_criteria.dart';
import '../domain/search_results.dart';
import 'search_results_controller.dart';

/// `search.mapMaxSpanDegrees`: a wider area is refused by the API.
const mapMaxSpanDegrees = 2.0;

const _unset = Object();

@immutable
class SearchMapState {
  const SearchMapState({
    this.bounds,
    this.points = const [],
    this.total = 0,
    this.truncated = false,
    this.loading = false,
    this.failure,
    this.tooLarge = false,
    this.selectedId,
    this.areaChanged = false,
  });

  final GeoBounds? bounds;
  final List<MapPoint> points;
  final int total;

  /// More vehicles than markers: invite to zoom.
  final bool truncated;
  final bool loading;
  final AppFailure? failure;

  /// The visible area exceeds the API maximum: zoom in to see vehicles.
  final bool tooLarge;
  final String? selectedId;

  /// The user moved the map: the list follows when shown again.
  final bool areaChanged;

  SearchMapState copyWith({
    GeoBounds? bounds,
    List<MapPoint>? points,
    int? total,
    bool? truncated,
    bool? loading,
    Object? failure = _unset,
    bool? tooLarge,
    Object? selectedId = _unset,
    bool? areaChanged,
  }) =>
      SearchMapState(
        bounds: bounds ?? this.bounds,
        points: points ?? this.points,
        total: total ?? this.total,
        truncated: truncated ?? this.truncated,
        loading: loading ?? this.loading,
        failure: failure == _unset ? this.failure : failure as AppFailure?,
        tooLarge: tooLarge ?? this.tooLarge,
        selectedId: selectedId == _unset ? this.selectedId : selectedId as String?,
        areaChanged: areaChanged ?? this.areaChanged,
      );
}

/// MFC-04D: price markers of the visible area, reloaded at each move, with
/// the active filters of the current search.
class SearchMapController extends Notifier<SearchMapState> {
  int _generation = 0;

  @override
  SearchMapState build() => const SearchMapState();

  Future<void> showArea(GeoBounds bounds, {required bool byUser}) async {
    final generation = ++_generation;
    final areaChanged = state.areaChanged || byUser;
    if (!bounds.fitsWithin(mapMaxSpanDegrees)) {
      state = state.copyWith(bounds: bounds, points: const [], tooLarge: true, loading: false, failure: null, areaChanged: areaChanged);
      return;
    }
    state = state.copyWith(bounds: bounds, loading: true, tooLarge: false, failure: null, areaChanged: areaChanged);
    final criteria = (ref.read(searchResultsProvider).criteria ?? const SearchCriteria()).withBounds(bounds);
    final result = await ref.read(searchRepositoryProvider).mapPoints(criteria);
    if (!ref.mounted || generation != _generation) return;
    state = switch (result) {
      Success(:final value) => state.copyWith(
          points: value.points,
          total: value.total,
          truncated: value.truncated,
          loading: false,
        ),
      Failure(:final failure) when failure.code == 'MAP_AREA_TOO_LARGE' =>
        state.copyWith(points: const [], tooLarge: true, loading: false),
      Failure(:final failure) => state.copyWith(loading: false, failure: failure),
    };
  }

  void select(String? vehicleId) => state = state.copyWith(selectedId: vehicleId);

  /// The list shows the area left on the map (map ↔ list synchronisation).
  Future<void> syncList() async {
    final bounds = state.bounds;
    if (!state.areaChanged || bounds == null || state.tooLarge) return;
    state = state.copyWith(areaChanged: false);
    await ref.read(searchResultsProvider.notifier).searchArea(bounds);
  }

  void reset() {
    _generation++;
    state = const SearchMapState();
  }
}

final searchMapProvider = NotifierProvider<SearchMapController, SearchMapState>(SearchMapController.new);
