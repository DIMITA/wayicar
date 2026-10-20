import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/router/app_routes.dart';
import '../domain/search_criteria.dart';
import 'catalog_vehicle_controller.dart';
import 'search_map_controller.dart';
import 'search_results_controller.dart';

/// The search form of Explorer (ECR-06): place and dates being chosen.
class ExploreDraftController extends Notifier<SearchCriteria> {
  @override
  SearchCriteria build() => ref.read(searchResultsProvider).criteria ?? const SearchCriteria();

  void typeCity(String city) => state = state.withCity(city);

  void usePosition(GeoPoint point) => state = state.withPosition(point);

  void choosePeriod(RentalPeriod period) => state = state.withPeriod(period.startAt, period.endAt);

  void clearPeriod() => state = state.withoutPeriod();

  void replace(SearchCriteria criteria) => state = criteria;
}

final exploreDraftProvider = NotifierProvider<ExploreDraftController, SearchCriteria>(ExploreDraftController.new);

/// Launches [criteria] and opens the results.
void runSearch(BuildContext context, WidgetRef ref, SearchCriteria criteria) {
  ref.read(searchMapProvider.notifier).reset();
  ref.read(exploreDraftProvider.notifier).replace(criteria);
  ref.read(searchResultsProvider.notifier).search(criteria);
  context.push(AppRoutes.searchResults);
}
