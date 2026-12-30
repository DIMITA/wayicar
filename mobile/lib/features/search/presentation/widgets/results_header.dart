import 'package:flutter/material.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/round_icon_button.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../domain/search_criteria.dart';
import '../results_view.dart';
import '../search_labels.dart';

/// « Barre de recherche » shared by the list and the map (Figma 46:391).
class ResultsHeader extends StatelessWidget {
  const ResultsHeader({
    super.key,
    required this.criteria,
    required this.total,
    required this.view,
    required this.onBack,
    required this.onFilters,
    required this.onQuickFilter,
    required this.onView,
  });

  final SearchCriteria criteria;

  /// Null while it is unknown.
  final int? total;
  final ResultsView view;
  final VoidCallback onBack;
  final VoidCallback onFilters;
  final ValueChanged<SearchFilters> onQuickFilter;
  final ValueChanged<ResultsView> onView;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: context.colors.surface,
          border: Border(bottom: BorderSide(color: context.tokens.divider)),
        ),
        child: SafeArea(
          bottom: false,
          child: Padding(
            padding: const EdgeInsets.only(bottom: AppSizes.borderWidth),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s4, AppSpacing.screenMargin, 0),
                  child: Row(
                    spacing: AppSpacing.s8,
                    children: [
                      RoundIconButton(label: 'Retour', icon: AppIcons.chevronLeft, onPressed: onBack),
                      Expanded(child: _Summary(criteria: criteria, onTap: onBack)),
                      _FiltersButton(count: criteria.filters.activeCount, onPressed: onFilters),
                    ],
                  ),
                ),
                _QuickFilters(filters: criteria.filters, onChanged: onQuickFilter, onPrice: onFilters),
                Padding(
                  padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s12),
                  child: Row(
                    spacing: AppSpacing.s12,
                    children: [
                      Expanded(child: Text(_countLabel, style: context.textStyles.labelMedium)),
                      _ViewSelector(view: view, onChanged: onView),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      );

  String get _countLabel {
    final count = total;
    if (count == null) return '';
    final plural = count > 1 ? 's' : '';
    return view == ResultsView.list ? '$count véhicule$plural disponible$plural' : '$count véhicule$plural';
  }
}

/// « Recherche en cours » (46:409): tapping it goes back to the form.
class _Summary extends StatelessWidget {
  const _Summary({required this.criteria, required this.onTap});

  final SearchCriteria criteria;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: 'Modifier la recherche : ${describeCriteria(criteria)}',
        child: Material(
          color: context.tokens.neutralSoft,
          borderRadius: AppRadii.borderXl,
          child: InkWell(
            borderRadius: AppRadii.borderXl,
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: AppSizes.searchSummaryHeight),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s4),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      criteria.placeLabel,
                      style: context.textStyles.labelMedium,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    Text(
                      criteria.hasPeriod ? formatSearchDays(criteria.startAt!, criteria.endAt!) : 'Dates libres',
                      style: context.textStyles.bodySmall,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
}

/// « Filtres » (46:412) and its counter.
class _FiltersButton extends StatelessWidget {
  const _FiltersButton({required this.count, required this.onPressed});

  final int count;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Stack(
        clipBehavior: Clip.none,
        children: [
          RoundIconButton(
            label: count == 0 ? 'Filtres' : 'Filtres, $count actif${count > 1 ? 's' : ''}',
            icon: AppIcons.filtres,
            onPressed: onPressed,
          ),
          if (count > 0)
            Positioned(
              left: AppSizes.filterCountLeft,
              top: AppSizes.filterCountTop,
              child: IgnorePointer(
                child: ExcludeSemantics(
                  child: Container(
                    width: AppSizes.filterCount,
                    height: AppSizes.filterCount,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: context.colors.primary,
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: context.colors.surface,
                        width: AppSizes.focusBorderWidth,
                        strokeAlign: BorderSide.strokeAlignOutside,
                      ),
                    ),
                    child: Text(
                      '$count',
                      textScaler: TextScaler.noScaling,
                      style: context.textStyles.labelSmall?.copyWith(
                        color: context.colors.onPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      );
}

const _automatic = 'AUTOMATIC';
const _airConditioning = 'AIR_CONDITIONING';
const _suv = 'SUV';
const _familySeats = 5;

/// « Filtres rapides » (46:419). « Avec chauffeur » has no filter in the API.
class _QuickFilters extends StatelessWidget {
  const _QuickFilters({required this.filters, required this.onChanged, required this.onPrice});

  final SearchFilters filters;
  final ValueChanged<SearchFilters> onChanged;
  final VoidCallback onPrice;

  @override
  Widget build(BuildContext context) {
    final fiveSeats = filters.minSeats == _familySeats;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s12, 0, AppSpacing.s12),
      child: Row(
        spacing: AppSpacing.s8,
        children: [
          SelectableChip(
            label: 'Automatique',
            selected: filters.transmissions.contains(_automatic),
            onTap: () => onChanged(filters.toggleTransmission(_automatic)),
          ),
          SelectableChip(
            label: 'Climatisée',
            selected: filters.equipment.contains(_airConditioning),
            onTap: () => onChanged(filters.toggleEquipment(_airConditioning)),
          ),
          SelectableChip(label: 'Avec chauffeur', selected: false, onTap: () => showComingSoon(context)),
          SelectableChip(
            label: 'Prix',
            selected: filters.minPrice != null || filters.maxPrice != null,
            onTap: onPrice,
          ),
          SelectableChip(
            label: '5 places et +',
            selected: fiveSeats,
            onTap: () => onChanged(filters.copyWith(minSeats: fiveSeats ? null : _familySeats)),
          ),
          SelectableChip(
            label: 'SUV',
            selected: filters.categories.contains(_suv),
            onTap: () => onChanged(filters.toggleCategory(_suv)),
          ),
        ],
      ),
    );
  }
}

/// « Sélecteur de vue » (65:859).
class _ViewSelector extends StatelessWidget {
  const _ViewSelector({required this.view, required this.onChanged});

  final ResultsView view;
  final ValueChanged<ResultsView> onChanged;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AppSpacing.s2),
        decoration: BoxDecoration(color: context.tokens.neutralSoft, borderRadius: AppRadii.borderPlein),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: AppSpacing.s2,
          children: [
            for (final segment in ResultsView.values)
              _Segment(view: segment, active: segment == view, onTap: () => onChanged(segment)),
          ],
        ),
      );
}

class _Segment extends StatelessWidget {
  const _Segment({required this.view, required this.active, required this.onTap});

  final ResultsView view;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = active ? context.colors.onSurface : context.tokens.textMuted;
    return Semantics(
      button: true,
      selected: active,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Container(
          height: AppSizes.chipHeight,
          padding: const EdgeInsets.only(left: AppSpacing.s12, right: AppSpacing.s14),
          decoration: BoxDecoration(
            color: active ? context.colors.surface : null,
            borderRadius: AppRadii.borderPlein,
            boxShadow: active ? context.tokens.cardShadow : null,
          ),
          child: Row(
            children: [
              AppIcon(view.icon, size: AppSizes.iconLine, color: color),
              AppSpacing.gap6,
              Text(view.label, style: context.textStyles.labelMedium?.copyWith(color: color)),
            ],
          ),
        ),
      ),
    );
  }
}
