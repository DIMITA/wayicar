import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/result.dart';
import '../data/search_local_store.dart';
import '../data/search_providers.dart';
import '../domain/comparison.dart';
import 'search_results_controller.dart';

/// `search.maxCompared` (MFC-04E §6).
const maxCompared = 4;

/// The API compares from two vehicles.
const minCompared = 2;

enum CompareAddOutcome {
  added('Ajouté à la comparaison.'),
  removed('Retiré de la comparaison.'),
  alreadyAdded('Ce véhicule est déjà dans votre comparaison.'),
  limitReached('Vous comparez déjà $maxCompared véhicules. Retirez-en un pour en ajouter un autre.');

  const CompareAddOutcome(this.message);

  final String message;
}

/// The comparison list lives on the phone, visitors included; the API only
/// computes the table.
class CompareController extends Notifier<List<String>> {
  @override
  List<String> build() => ref.read(searchLocalStoreProvider).readCompareIds();

  CompareAddOutcome add(String vehicleId) {
    if (state.contains(vehicleId)) return CompareAddOutcome.alreadyAdded;
    if (state.length >= maxCompared) return CompareAddOutcome.limitReached;
    _set([...state, vehicleId]);
    return CompareAddOutcome.added;
  }

  CompareAddOutcome toggle(String vehicleId) {
    if (!state.contains(vehicleId)) return add(vehicleId);
    remove(vehicleId);
    return CompareAddOutcome.removed;
  }

  void remove(String vehicleId) => _set([for (final id in state) if (id != vehicleId) id]);

  void clear() => _set(const []);

  void _set(List<String> ids) {
    state = ids;
    ref.read(searchLocalStoreProvider).writeCompareIds(ids);
  }
}

final compareProvider = NotifierProvider<CompareController, List<String>>(CompareController.new);

/// GET /search/compare for the list, with the dates and the position of the
/// current search so prices and distances match it.
final comparisonProvider = FutureProvider.autoDispose<Comparison>((ref) async {
  final ids = ref.watch(compareProvider);
  final criteria = ref.watch(searchResultsProvider.select((state) => state.criteria));
  final result = await ref.watch(searchRepositoryProvider).compare(
        ids,
        startAt: criteria?.startAt,
        endAt: criteria?.endAt,
        position: criteria?.position,
      );
  return switch (result) {
    Success(:final value) => value,
    Failure(:final failure) => throw failure,
  };
});
