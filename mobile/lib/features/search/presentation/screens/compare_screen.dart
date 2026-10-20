import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/network_photo.dart';
import '../../../../shared/models/status_tone.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/comparison.dart';
import '../compare_controller.dart';
import '../search_labels.dart';

/// MFC-04E · Comparaison: 2 to 4 vehicles side by side, differing criteria
/// highlighted.
class CompareScreen extends ConsumerStatefulWidget {
  const CompareScreen({super.key});

  @override
  ConsumerState<CompareScreen> createState() => _CompareScreenState();
}

class _CompareScreenState extends ConsumerState<CompareScreen> {
  bool _onlyDifferences = false;

  @override
  Widget build(BuildContext context) {
    final ids = ref.watch(compareProvider);
    final comparison = ids.length >= minCompared ? ref.watch(comparisonProvider) : null;
    return Scaffold(
      appBar: AppHeader(
        title: 'Comparaison',
        actions: [
          if (ids.isNotEmpty)
            TextButton(onPressed: ref.read(compareProvider.notifier).clear, child: const Text('Tout retirer')),
        ],
      ),
      body: comparison == null
          ? _NotEnough(count: ids.length)
          : switch (comparison) {
              AsyncData(:final value) => _Table(
                  comparison: value,
                  onlyDifferences: _onlyDifferences,
                  onToggleDifferences: (value) => setState(() => _onlyDifferences = value),
                ),
              AsyncError(:final error) => ErrorView(
                  message: error is AppFailure ? error.message : AppFailure.unknownMessage,
                  onRetry: () => ref.invalidate(comparisonProvider),
                ),
              _ => const LoadingView(),
            },
    );
  }
}

class _NotEnough extends StatelessWidget {
  const _NotEnough({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: AppSpacing.screenPadding,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                count == 0
                    ? 'Aucun véhicule à comparer.'
                    : 'Ajoutez un autre véhicule pour lancer la comparaison.',
                style: context.textStyles.bodyLarge,
                textAlign: TextAlign.center,
              ),
              AppSpacing.gap8,
              Text(
                'Touchez « Comparer » sur les véhicules qui vous intéressent, jusqu’à $maxCompared.',
                style: context.textStyles.bodySmall,
                textAlign: TextAlign.center,
              ),
              AppSpacing.gap16,
              SecondaryButton(label: 'Retour aux résultats', onPressed: context.pop),
            ],
          ),
        ),
      );
}

class _Table extends ConsumerWidget {
  const _Table({required this.comparison, required this.onlyDifferences, required this.onToggleDifferences});

  final Comparison comparison;
  final bool onlyDifferences;
  final ValueChanged<bool> onToggleDifferences;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final criteria = onlyDifferences
        ? CompareCriterion.values.where(comparison.differs).toList()
        : CompareCriterion.values;
    final days = comparison.periodDays;
    return ListView(
      padding: const EdgeInsets.only(bottom: AppSpacing.s32),
      children: [
        SwitchListTile(
          title: const Text('Afficher seulement les différences'),
          value: onlyDifferences,
          onChanged: onToggleDifferences,
        ),
        if (days == null)
          const Padding(
            padding: AppSpacing.screenHorizontal,
            child: InfoNote('Ajoutez des dates à votre recherche pour comparer le prix total et la disponibilité.'),
          ),
        AppSpacing.gap8,
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: AppSpacing.screenHorizontal,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const SizedBox(width: AppSizes.compareLabelColumn),
                  for (final item in comparison.items) _Header(item: item),
                ],
              ),
              for (final criterion in criteria) _CriterionRow(criterion: criterion, comparison: comparison),
            ],
          ),
        ),
      ],
    );
  }
}

class _Header extends ConsumerWidget {
  const _Header({required this.item});

  final ComparisonItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicle = item.vehicle;
    return SizedBox(
      width: AppSizes.compareColumn,
      child: Padding(
        padding: const EdgeInsets.only(right: AppSpacing.s8, bottom: AppSpacing.s8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            ClipRRect(
              borderRadius: AppRadii.borderS,
              child: NetworkPhoto(url: vehicle?.photoUrls.firstOrNull, height: AppSizes.compareThumbnail),
            ),
            AppSpacing.gap8,
            Text(
              vehicle?.title ?? 'Ce véhicule n’est plus disponible',
              style: context.textStyles.labelMedium,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            AppSpacing.gap4,
            if (item.listed && !item.bookable)
              StatusBadge(
                label: item.unavailableReasons.isEmpty
                    ? 'Non réservable'
                    : renterUnavailableReason(item.unavailableReasons.first),
                tone: StatusTone.warning,
              )
            else if (item.listed)
              const StatusBadge(label: 'Réservable', tone: StatusTone.success),
            if (item.listed)
              TextButton(
                onPressed: () => context.push(AppRoutes.catalogVehicle(item.id)),
                child: const Text('Voir la fiche'),
              ),
            TextButton(
              onPressed: () => ref.read(compareProvider.notifier).remove(item.id),
              child: const Text('Retirer'),
            ),
          ],
        ),
      ),
    );
  }
}

class _CriterionRow extends StatelessWidget {
  const _CriterionRow({required this.criterion, required this.comparison});

  final CompareCriterion criterion;
  final Comparison comparison;

  @override
  Widget build(BuildContext context) {
    final differs = comparison.differs(criterion);
    final valueStyle = differs ? context.textStyles.labelMedium : context.textStyles.bodyMedium;
    return Semantics(
      label: differs ? '${criterion.label}, différent selon les véhicules' : criterion.label,
      child: Container(
        color: differs ? context.tokens.brandSoft : null,
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.s8),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: AppSizes.compareLabelColumn,
              child: Padding(
                padding: const EdgeInsets.only(left: AppSpacing.s4, right: AppSpacing.s8),
                child: Row(
                  children: [
                    if (differs) ...[
                      Icon(Icons.compare_arrows, size: AppSizes.iconS, color: context.colors.primary),
                      AppSpacing.gap4,
                    ],
                    Expanded(
                      child: Text(criterion.label, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted)),
                    ),
                  ],
                ),
              ),
            ),
            for (final item in comparison.items)
              SizedBox(
                width: AppSizes.compareColumn,
                child: Padding(
                  padding: const EdgeInsets.only(right: AppSpacing.s8),
                  child: Text(criterion.valueOf(item), style: valueStyle),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
