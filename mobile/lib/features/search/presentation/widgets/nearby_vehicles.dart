import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/result.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/network_photo.dart';
import '../../data/search_providers.dart';
import '../../domain/search_criteria.dart';
import '../../domain/search_results.dart';
import 'search_widgets.dart';

const _nearbyCount = 10;

/// First vehicles around the chosen place. A help: when it cannot load, the
/// section is simply absent.
final nearbyVehiclesProvider = FutureProvider.autoDispose.family<List<VehicleResult>, SearchCriteria>((ref, criteria) async {
  final result = await ref.watch(searchRepositoryProvider).preview(criteria, size: _nearbyCount);
  return result is Success<SearchPage> ? result.value.results : const [];
});

/// « Près de vous » (Figma 05): title, « Tout voir », carousel.
class NearbyVehicles extends ConsumerWidget {
  const NearbyVehicles({super.key, required this.criteria, required this.onSeeAll});

  final SearchCriteria criteria;
  final VoidCallback onSeeAll;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicles = ref.watch(nearbyVehiclesProvider(criteria)).value ?? const [];
    if (vehicles.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s24, AppSpacing.screenMargin, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text('Près de vous', style: context.textStyles.headlineSmall)),
              AppSpacing.gap8,
              Semantics(
                button: true,
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: onSeeAll,
                  child: Text(
                    'Tout voir',
                    style: context.textStyles.labelMedium?.copyWith(color: context.colors.primary),
                  ),
                ),
              ),
            ],
          ),
          AppSpacing.gap24,
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: AppSpacing.s16,
              children: [for (final vehicle in vehicles) CompactVehicleCard(result: vehicle)],
            ),
          ),
        ],
      ),
    );
  }
}

/// Figma « Carte véhicule compacte » (40:201).
class CompactVehicleCard extends StatelessWidget {
  const CompactVehicleCard({super.key, required this.result});

  final VehicleResult result;

  @override
  Widget build(BuildContext context) => SizedBox(
        width: AppSizes.compactCardWidth,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () => context.push(AppRoutes.catalogVehicle(result.id)),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Stack(
                children: [
                  ClipRRect(
                    borderRadius: AppRadii.borderL,
                    child: NetworkPhoto(
                      url: result.mainPhotoUrl,
                      height: AppSizes.compactCardPhoto,
                      width: AppSizes.compactCardWidth,
                    ),
                  ),
                  Positioned(
                    top: AppSpacing.s8,
                    right: AppSpacing.s8,
                    child: FavoriteButton(vehicleId: result.id),
                  ),
                ],
              ),
              AppSpacing.gap12,
              Row(
                children: [
                  Expanded(
                    child: Text(
                      result.shortTitle,
                      style: context.textStyles.labelLarge,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  if (result.ratingAverage case final rating?) ...[
                    AppSpacing.gap8,
                    RatingLabel(average: rating, starSize: AppSizes.iconXs),
                  ],
                ],
              ),
              AppSpacing.gap2,
              Text(
                result.placeLabel,
                style: context.textStyles.bodySmall,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              AppSpacing.gap2,
              Text.rich(TextSpan(children: [
                TextSpan(text: formatFcfa(result.dailyPrice), style: context.textStyles.labelLarge),
                const WidgetSpan(child: AppSpacing.gap4),
                TextSpan(text: '/ jour', style: context.textStyles.bodySmall),
              ])),
            ],
          ),
        ),
      );
}
