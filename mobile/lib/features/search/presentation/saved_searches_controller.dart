import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/result.dart';
import '../data/search_providers.dart';
import '../domain/search_criteria.dart';
import '../domain/search_results.dart';

/// Saved filters of MFC-04B, restored at the next sign-in. None for a visitor.
class SavedSearchesController extends AsyncNotifier<List<SavedSearch>> {
  @override
  Future<List<SavedSearch>> build() async {
    if (!ref.watch(isSignedInProvider)) return const [];
    return switch (await ref.read(searchRepositoryProvider).savedSearches()) {
      Success(:final value) => value,
      Failure(:final failure) => throw failure,
    };
  }

  Future<AppFailure?> save(String name, SearchCriteria criteria) async {
    final result = await ref.read(searchRepositoryProvider).saveSearch(name, criteria);
    if (!ref.mounted) return null;
    switch (result) {
      case Success(:final value):
        state = AsyncData([value, ...?state.value]);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }

  Future<AppFailure?> delete(String id) async {
    final result = await ref.read(searchRepositoryProvider).deleteSavedSearch(id);
    if (!ref.mounted) return null;
    switch (result) {
      case Success():
        state = AsyncData([for (final saved in state.value ?? const <SavedSearch>[]) if (saved.id != id) saved]);
        return null;
      case Failure(:final failure):
        return failure;
    }
  }
}

final savedSearchesProvider =
    AsyncNotifierProvider<SavedSearchesController, List<SavedSearch>>(SavedSearchesController.new);

/// The ten last searches of a signed-in user (MFC-04A §3).
class SearchHistoryController extends AsyncNotifier<List<SearchHistoryEntry>> {
  @override
  Future<List<SearchHistoryEntry>> build() async {
    if (!ref.watch(isSignedInProvider)) return const [];
    return switch (await ref.read(searchRepositoryProvider).history()) {
      Success(:final value) => value,
      Failure(:final failure) => throw failure,
    };
  }

  Future<AppFailure?> clear() async {
    final result = await ref.read(searchRepositoryProvider).clearHistory();
    if (!ref.mounted) return null;
    if (result case Failure(:final failure)) return failure;
    state = const AsyncData([]);
    return null;
  }
}

final searchHistoryProvider =
    AsyncNotifierProvider<SearchHistoryController, List<SearchHistoryEntry>>(SearchHistoryController.new);
