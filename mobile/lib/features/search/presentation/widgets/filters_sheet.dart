import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/result.dart';
import '../../../../core/theme/app_shadows.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../vehicles/domain/vehicle_codes.dart';
import '../../../vehicles/presentation/vehicle_catalog_controller.dart';
import '../../data/search_providers.dart';
import '../../domain/search_criteria.dart';
import '../../domain/search_results.dart';

/// Results per filter value for the filters being chosen. Counts are a
/// help: without network the sheet simply shows none.
final searchFacetsProvider = FutureProvider.autoDispose.family<SearchFacets, SearchCriteria>((ref, criteria) async {
  final result = await ref.watch(searchRepositoryProvider).facets(criteria);
  return result is Success<SearchFacets> ? result.value : SearchFacets.empty;
});

/// Opens the filters of MFC-04B; returns the filters to apply, or null.
/// [onSave] offers to keep the current search, once the sheet is closed.
Future<SearchFilters?> showFiltersSheet(BuildContext context, SearchCriteria criteria, {VoidCallback? onSave}) =>
    showModalBottomSheet<SearchFilters>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      builder: (_) => FiltersSheet(criteria: criteria, onSave: onSave),
    );

const _seatOptions = [2, 4, 5, 7];
const _kmOptions = [100, 200, 300];
const _ratingOptions = [3.0, 4.0, 4.5];
const _reviewOptions = [1, 5, 10];

class FiltersSheet extends ConsumerStatefulWidget {
  const FiltersSheet({super.key, required this.criteria, this.onSave});

  final SearchCriteria criteria;
  final VoidCallback? onSave;

  @override
  ConsumerState<FiltersSheet> createState() => _FiltersSheetState();
}

class _FiltersSheetState extends ConsumerState<FiltersSheet> {
  late SearchFilters _draft = widget.criteria.filters;
  late SearchFilters _counted = _draft;
  late final _minPrice = TextEditingController(text: _draft.minPrice?.toString() ?? '');
  late final _maxPrice = TextEditingController(text: _draft.maxPrice?.toString() ?? '');
  late final _brand = TextEditingController(text: _draft.brand ?? '');
  late final _model = TextEditingController(text: _draft.model ?? '');
  Timer? _debounce;
  String? _priceError;

  @override
  void dispose() {
    _debounce?.cancel();
    for (final controller in [_minPrice, _maxPrice, _brand, _model]) {
      controller.dispose();
    }
    super.dispose();
  }

  /// Counts follow the draft, with a pause so typing does not flood a 3G link.
  void _update(SearchFilters next) {
    setState(() => _draft = next);
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      if (mounted) setState(() => _counted = _draft);
    });
  }

  void _reset() {
    for (final controller in [_minPrice, _maxPrice, _brand, _model]) {
      controller.clear();
    }
    setState(() => _priceError = null);
    _update(const SearchFilters());
  }

  void _apply() {
    final (min, max) = (_draft.minPrice, _draft.maxPrice);
    if (min != null && max != null && min > max) {
      setState(() => _priceError = 'Le prix minimum doit être inférieur ou égal au prix maximum.');
      return;
    }
    Navigator.of(context).pop(_draft);
  }

  @override
  Widget build(BuildContext context) {
    final facets = ref.watch(searchFacetsProvider(widget.criteria.withFilters(_counted))).value ?? SearchFacets.empty;
    final catalog = ref.watch(catalogOrFallbackProvider);
    String counted(String label, String filter, String value) =>
        facets.isEmpty ? label : '$label (${facets.count(filter, value)})';

    return Column(
      children: [
        Padding(
          padding: AppSpacing.screenHorizontal,
          child: Row(
            children: [
              Expanded(child: Text('Filtres', style: context.textStyles.headlineSmall)),
              TextButton(onPressed: _reset, child: const Text('Réinitialiser')),
            ],
          ),
        ),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s8, AppSpacing.screenMargin, AppSpacing.s24),
            children: [
              if (widget.onSave case final save?)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.bookmark_border),
                  title: const Text('Enregistrer cette recherche'),
                  onTap: () {
                    Navigator.of(context).pop();
                    save();
                  },
                ),
              _Section(
                title: 'Prix par jour (FCFA)',
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: AppTextField(
                            label: 'Minimum',
                            controller: _minPrice,
                            keyboardType: TextInputType.number,
                            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                            onChanged: (value) => _update(_draft.copyWith(minPrice: int.tryParse(value))),
                          ),
                        ),
                        AppSpacing.gap12,
                        Expanded(
                          child: AppTextField(
                            label: 'Maximum',
                            controller: _maxPrice,
                            keyboardType: TextInputType.number,
                            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                            onChanged: (value) => _update(_draft.copyWith(maxPrice: int.tryParse(value))),
                          ),
                        ),
                      ],
                    ),
                    if (_priceError != null) ...[
                      AppSpacing.gap8,
                      Text(_priceError!, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.danger)),
                    ],
                  ],
                ),
              ),
              _Section(
                title: 'Catégorie',
                child: _Chips(children: [
                  for (final code in catalog.categories)
                    SelectableChip(
                      label: counted(categoryLabel(code), 'categories', code),
                      selected: _draft.categories.contains(code),
                      onTap: () => _update(_draft.toggleCategory(code)),
                    ),
                ]),
              ),
              _Section(
                title: 'Boîte de vitesses',
                child: _Chips(children: [
                  for (final transmission in Transmission.values)
                    SelectableChip(
                      label: counted(transmission.label, 'transmissions', transmission.apiName),
                      selected: _draft.transmissions.contains(transmission.apiName),
                      onTap: () => _update(_draft.toggleTransmission(transmission.apiName)),
                    ),
                ]),
              ),
              _Section(
                title: 'Énergie',
                child: _Chips(children: [
                  for (final energy in Energy.values)
                    SelectableChip(
                      label: counted(energy.label, 'energies', energy.apiName),
                      selected: _draft.energies.contains(energy.apiName),
                      onTap: () => _update(_draft.toggleEnergy(energy.apiName)),
                    ),
                ]),
              ),
              _Section(
                title: 'Réservation instantanée',
                child: SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(counted('Uniquement la réservation instantanée', 'instantBooking', 'true')),
                  value: _draft.instantBooking ?? false,
                  onChanged: (value) => _update(_draft.copyWith(instantBooking: value ? true : null)),
                ),
              ),
              _Section(
                title: 'Livraison',
                child: SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Uniquement les véhicules livrés'),
                  value: _draft.delivery ?? false,
                  onChanged: (value) => _update(_draft.copyWith(delivery: value ? true : null)),
                ),
              ),
              _Section(
                title: 'Places',
                child: _OneOf<int>(
                  values: _seatOptions,
                  selected: _draft.minSeats,
                  label: (seats) => '$seats et plus',
                  onChanged: (seats) => _update(_draft.copyWith(minSeats: seats)),
                ),
              ),
              _Section(
                title: 'Kilométrage inclus par jour',
                child: _OneOf<int>(
                  values: _kmOptions,
                  selected: _draft.minIncludedKmPerDay,
                  label: (km) => '$km km et plus',
                  onChanged: (km) => _update(_draft.copyWith(minIncludedKmPerDay: km)),
                ),
              ),
              _Section(
                title: 'Note des locataires',
                child: _OneOf<double>(
                  values: _ratingOptions,
                  selected: _draft.minRating,
                  label: (rating) => '${formatRating(rating)} et plus',
                  onChanged: (rating) => _update(_draft.copyWith(minRating: rating)),
                ),
              ),
              _Section(
                title: 'Nombre d’avis',
                child: _OneOf<int>(
                  values: _reviewOptions,
                  selected: _draft.minReviews,
                  label: (count) => '$count avis et plus',
                  onChanged: (count) => _update(_draft.copyWith(minReviews: count)),
                ),
              ),
              _Section(
                title: 'Équipements',
                child: _Chips(children: [
                  for (final code in catalog.equipment.values.expand((codes) => codes))
                    SelectableChip(
                      label: equipmentLabel(code),
                      selected: _draft.equipment.contains(code),
                      onTap: () => _update(_draft.toggleEquipment(code)),
                    ),
                ]),
              ),
              _Section(
                title: 'Marque et modèle',
                child: Row(
                  children: [
                    Expanded(
                      child: AppTextField(
                        label: 'Marque',
                        hint: 'Toyota',
                        controller: _brand,
                        textCapitalization: TextCapitalization.words,
                        onChanged: (value) => _update(_draft.copyWith(brand: value)),
                      ),
                    ),
                    AppSpacing.gap12,
                    Expanded(
                      child: AppTextField(
                        label: 'Modèle',
                        hint: 'RAV4',
                        controller: _model,
                        textCapitalization: TextCapitalization.words,
                        onChanged: (value) => _update(_draft.copyWith(model: value)),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        DecoratedBox(
          decoration: BoxDecoration(color: context.colors.surface, boxShadow: AppShadows.barreBasse),
          child: SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.screenMargin, vertical: AppSpacing.s8),
              child: PrimaryButton(label: 'Afficher les résultats', onPressed: _apply),
            ),
          ),
        ),
      ],
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.child});

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: AppSpacing.s16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [Text(title, style: context.textStyles.titleMedium), AppSpacing.gap8, child],
        ),
      );
}

class _Chips extends StatelessWidget {
  const _Chips({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) =>
      Wrap(spacing: AppSpacing.s8, runSpacing: AppSpacing.s8, children: children);
}

/// A threshold among a few values; tapping the selected one clears it.
class _OneOf<T> extends StatelessWidget {
  const _OneOf({required this.values, required this.selected, required this.label, required this.onChanged});

  final List<T> values;
  final T? selected;
  final String Function(T) label;
  final ValueChanged<T?> onChanged;

  @override
  Widget build(BuildContext context) => _Chips(children: [
        for (final value in values)
          SelectableChip(
            label: label(value),
            selected: value == selected,
            onTap: () => onChanged(value == selected ? null : value),
          ),
      ]);
}
