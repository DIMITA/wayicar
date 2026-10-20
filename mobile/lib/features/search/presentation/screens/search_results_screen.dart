import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../auth/presentation/widgets/sign_in_prompt.dart';
import '../../data/search_providers.dart';
import '../../domain/search_criteria.dart';
import '../../domain/search_results.dart';
import '../saved_searches_controller.dart';
import '../search_labels.dart';
import '../search_map_controller.dart';
import '../search_results_controller.dart';
import '../widgets/filters_sheet.dart';
import '../widgets/search_map_view.dart';
import '../widgets/search_widgets.dart';

enum ResultsView { list, map }

/// Figma 06a / 06b · Résultats (ECR-07): list with infinite scroll, or map.
class SearchResultsScreen extends ConsumerStatefulWidget {
  const SearchResultsScreen({super.key});

  @override
  ConsumerState<SearchResultsScreen> createState() => _SearchResultsScreenState();
}

class _SearchResultsScreenState extends ConsumerState<SearchResultsScreen> {
  ResultsView _view = ResultsView.list;

  Future<void> _switchTo(ResultsView view) async {
    setState(() => _view = view);
    if (view == ResultsView.list) await ref.read(searchMapProvider.notifier).syncList();
  }

  Future<void> _openFilters(SearchCriteria criteria) async {
    final filters = await showFiltersSheet(context, criteria);
    if (filters != null) await ref.read(searchResultsProvider.notifier).applyFilters(filters);
  }

  Future<void> _openSort(SearchCriteria criteria) async {
    final sort = await showModalBottomSheet<SearchSort>(
      context: context,
      showDragHandle: true,
      builder: (_) => _SortSheet(criteria: criteria),
    );
    if (sort != null) await ref.read(searchResultsProvider.notifier).sortBy(sort);
  }

  Future<void> _save(SearchCriteria criteria) async {
    if (!ref.read(isSignedInProvider)) {
      return promptSignIn(
        context,
        reason: 'Connectez-vous pour enregistrer vos recherches et les retrouver à votre prochaine connexion.',
      );
    }
    final name = await showDialog<String>(
      context: context,
      builder: (_) => _SaveSearchDialog(initialName: criteria.placeLabel),
    );
    if (name == null || !mounted) return;
    final failure = await ref.read(savedSearchesProvider.notifier).save(name, criteria);
    if (mounted) showMessage(context, failure?.message ?? 'Recherche enregistrée.');
  }

  @override
  Widget build(BuildContext context) {
    final criteria = ref.watch(searchResultsProvider.select((state) => state.criteria)) ?? const SearchCriteria();
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: AppSizes.headerHeight,
        automaticallyImplyLeading: false,
        titleSpacing: 0,
        leading: IconButton(tooltip: 'Retour', icon: const AppIcon(AppIcons.chevronLeft), onPressed: context.pop),
        title: _SummaryPill(criteria: criteria, onTap: context.pop),
        actions: [
          IconButton(
            tooltip: 'Enregistrer cette recherche',
            icon: const Icon(Icons.bookmark_border),
            onPressed: () => _save(criteria),
          ),
        ],
      ),
      bottomNavigationBar: const CompareBar(),
      body: Column(
        children: [
          _Toolbar(
            criteria: criteria,
            view: _view,
            onFilters: () => _openFilters(criteria),
            onSort: () => _openSort(criteria),
            onView: _switchTo,
          ),
          Expanded(child: _view == ResultsView.list ? const _ResultsList() : const SearchMapView()),
        ],
      ),
    );
  }
}

class _SummaryPill extends StatelessWidget {
  const _SummaryPill({required this.criteria, required this.onTap});

  final SearchCriteria criteria;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        label: 'Modifier la recherche : ${describeCriteria(criteria)}',
        excludeSemantics: true,
        child: Material(
          color: context.tokens.surfaceMuted,
          shape: const RoundedRectangleBorder(borderRadius: AppRadii.borderPlein),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: AppSizes.minTouchTarget),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16),
                child: Row(
                  children: [
                    AppIcon(AppIcons.search, size: AppSizes.iconS, color: context.tokens.textMuted),
                    AppSpacing.gap8,
                    Expanded(
                      child: Text(
                        describeCriteria(criteria),
                        style: context.textStyles.labelMedium,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      );
}

class _Toolbar extends StatelessWidget {
  const _Toolbar({
    required this.criteria,
    required this.view,
    required this.onFilters,
    required this.onSort,
    required this.onView,
  });

  final SearchCriteria criteria;
  final ResultsView view;
  final VoidCallback onFilters;
  final VoidCallback onSort;
  final ValueChanged<ResultsView> onView;

  @override
  Widget build(BuildContext context) {
    final count = criteria.filters.activeCount;
    return Padding(
      padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s4, AppSpacing.screenMargin, AppSpacing.s8),
      child: Row(
        children: [
          Expanded(
            child: Row(
              children: [
                Flexible(
                  child: _ToolButton(
                    icon: Icons.tune,
                    label: count == 0 ? 'Filtres' : 'Filtres ($count)',
                    active: count > 0,
                    onTap: onFilters,
                  ),
                ),
                AppSpacing.gap8,
                Flexible(
                  child: _ToolButton(icon: Icons.swap_vert, label: criteria.sort.label, active: false, onTap: onSort),
                ),
              ],
            ),
          ),
          AppSpacing.gap8,
          view == ResultsView.list
              ? _ToolButton(icon: Icons.map_outlined, label: 'Carte', active: false, onTap: () => onView(ResultsView.map))
              : _ToolButton(icon: Icons.view_agenda_outlined, label: 'Liste', active: false, onTap: () => onView(ResultsView.list)),
        ],
      ),
    );
  }
}

class _ToolButton extends StatelessWidget {
  const _ToolButton({required this.icon, required this.label, required this.active, required this.onTap});

  final IconData icon;
  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    final foreground = active ? colors.onPrimaryContainer : colors.onSurface;
    return Material(
      color: active ? context.tokens.brandSoft : colors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadii.borderPlein,
        side: BorderSide(color: active ? colors.primary : colors.outline),
      ),
      child: InkWell(
        customBorder: const StadiumBorder(),
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: AppSizes.minTouchTarget),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(icon, size: AppSizes.iconS, color: foreground),
                AppSpacing.gap4,
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: context.textStyles.labelMedium?.copyWith(color: foreground),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _ResultsList extends ConsumerStatefulWidget {
  const _ResultsList();

  @override
  ConsumerState<_ResultsList> createState() => _ResultsListState();
}

class _ResultsListState extends ConsumerState<_ResultsList> {
  /// Load the next page this far before the end, to hide 3G latency.
  static const _prefetchExtent = 800.0;

  bool _onScroll(ScrollNotification notification) {
    if (notification.metrics.extentAfter < _prefetchExtent) {
      ref.read(searchResultsProvider.notifier).loadMore();
    }
    return false;
  }

  void _open(VehicleResult result) => context.push(AppRoutes.catalogVehicle(result.id));

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(searchResultsProvider);
    final controller = ref.read(searchResultsProvider.notifier);
    return switch (state.status) {
      SearchStatus.idle || SearchStatus.loading => const _Skeleton(),
      SearchStatus.failure => ErrorView(
          message: state.failure?.message ?? 'Impossible de charger les véhicules.',
          onRetry: controller.refresh,
        ),
      SearchStatus.ready when state.isEmpty => _EmptyResults(state: state, onOpen: _open),
      SearchStatus.ready => NotificationListener<ScrollNotification>(
          onNotification: _onScroll,
          child: RefreshIndicator(
            onRefresh: controller.refresh,
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s24),
              itemCount: state.results.length + 2,
              separatorBuilder: (_, _) => AppSpacing.gap16,
              itemBuilder: (context, index) {
                if (index == 0) return _ListHeader(state: state);
                if (index == state.results.length + 1) return _ListFooter(state: state, onRetry: controller.loadMore);
                final result = state.results[index - 1];
                return ResultCard(key: ValueKey(result.id), result: result, onTap: () => _open(result));
              },
            ),
          ),
        ),
    };
  }
}

class _ListHeader extends StatelessWidget {
  const _ListHeader({required this.state});

  final SearchState state;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (state.cachedAt case final savedAt?) ...[OfflineCopyNote(label: offlineCopyLabel(savedAt)), AppSpacing.gap8],
          Text(
            '${state.total} véhicule${state.total > 1 ? 's' : ''} disponible${state.total > 1 ? 's' : ''}',
            style: context.textStyles.labelMedium?.copyWith(color: context.tokens.textMuted),
          ),
        ],
      );
}

class _ListFooter extends StatelessWidget {
  const _ListFooter({required this.state, required this.onRetry});

  final SearchState state;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    if (state.loadingMore) return const Center(child: CircularProgressIndicator(semanticsLabel: 'Chargement'));
    if (state.moreFailure case final failure?) {
      return Column(
        children: [
          Text(failure.message, textAlign: TextAlign.center, style: context.textStyles.bodySmall),
          GhostButton(label: 'Réessayer', onPressed: onRetry),
        ],
      );
    }
    if (state.hasMore) return const SizedBox(height: AppSizes.minTouchTarget);
    return const SizedBox.shrink();
  }
}

class _EmptyResults extends ConsumerWidget {
  const _EmptyResults({required this.state, required this.onOpen});

  final SearchState state;
  final ValueChanged<VehicleResult> onOpen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final alternatives = state.alternatives;
    final hasFilters = !(state.criteria?.filters.isEmpty ?? true);
    return ListView(
      padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s24),
      children: [
        Text('Aucun véhicule disponible', style: context.textStyles.headlineSmall, textAlign: TextAlign.center),
        AppSpacing.gap8,
        Text(
          'Aucun véhicule ne correspond à votre recherche. Essayez d’autres dates, un autre lieu ou moins de filtres.',
          style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
          textAlign: TextAlign.center,
        ),
        AppSpacing.gap16,
        if (hasFilters) ...[
          SecondaryButton(
            label: 'Réinitialiser les filtres',
            onPressed: () => ref.read(searchResultsProvider.notifier).applyFilters(const SearchFilters()),
          ),
          AppSpacing.gap8,
        ],
        GhostButton(label: 'Modifier la recherche', onPressed: context.pop),
        if (alternatives != null && alternatives.results.isNotEmpty) ...[
          AppSpacing.gap24,
          Text(
            'Plus loin, jusqu’à ${alternatives.radiusKm.round()} km',
            style: context.textStyles.titleMedium,
          ),
          AppSpacing.gap12,
          for (final result in alternatives.results) ...[
            ResultCard(result: result, onTap: () => onOpen(result)),
            AppSpacing.gap16,
          ],
        ],
      ],
    );
  }
}

/// Grey shapes of the cards while the first page loads (no lone spinner).
class _Skeleton extends StatelessWidget {
  const _Skeleton();

  @override
  Widget build(BuildContext context) => Semantics(
        label: 'Chargement des véhicules',
        child: ListView.separated(
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.screenMargin),
          itemCount: 3,
          separatorBuilder: (_, _) => AppSpacing.gap16,
          itemBuilder: (context, _) => Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                height: AppSizes.vehiclePhotoHeight,
                decoration: BoxDecoration(color: context.tokens.surfaceMuted, borderRadius: AppRadii.borderL),
              ),
              AppSpacing.gap12,
              FractionallySizedBox(
                widthFactor: 0.6,
                child: Container(
                  height: AppSizes.iconM,
                  decoration: BoxDecoration(color: context.tokens.surfaceMuted, borderRadius: AppRadii.borderS),
                ),
              ),
              AppSpacing.gap8,
              FractionallySizedBox(
                widthFactor: 0.4,
                child: Container(
                  height: AppSizes.iconS,
                  decoration: BoxDecoration(color: context.tokens.surfaceMuted, borderRadius: AppRadii.borderS),
                ),
              ),
            ],
          ),
        ),
      );
}

class _SortSheet extends StatelessWidget {
  const _SortSheet({required this.criteria});

  final SearchCriteria criteria;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: AppSpacing.screenHorizontal,
              child: Text('Trier par', style: context.textStyles.headlineSmall),
            ),
            AppSpacing.gap8,
            RadioGroup<SearchSort>(
              groupValue: criteria.sort,
              onChanged: (sort) => Navigator.of(context).pop(sort),
              child: Column(
                children: [
                  for (final sort in SearchSort.values)
                    RadioListTile<SearchSort>(
                      value: sort,
                      enabled: !sort.requiresPosition || criteria.position != null,
                      title: Text(sort.label),
                      subtitle: sort.requiresPosition && criteria.position == null
                          ? const Text('Utilisez « Autour de moi » pour trier par distance.')
                          : null,
                    ),
                ],
              ),
            ),
            AppSpacing.gap8,
          ],
        ),
      );
}

class _SaveSearchDialog extends StatefulWidget {
  const _SaveSearchDialog({required this.initialName});

  final String initialName;

  @override
  State<_SaveSearchDialog> createState() => _SaveSearchDialogState();
}

class _SaveSearchDialogState extends State<_SaveSearchDialog> {
  late final _name = TextEditingController(text: widget.initialName);

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  void _submit() {
    final name = _name.text.trim();
    if (name.isNotEmpty) Navigator.of(context).pop(name);
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
        title: const Text('Enregistrer la recherche'),
        content: TextField(
          controller: _name,
          autofocus: true,
          maxLength: 60,
          decoration: const InputDecoration(hintText: 'Nom de la recherche'),
          onSubmitted: (_) => _submit(),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.of(context).pop(), child: const Text('Annuler')),
          FilledButton(
            style: FilledButton.styleFrom(minimumSize: Size.zero),
            onPressed: _submit,
            child: const Text('Enregistrer'),
          ),
        ],
      );
}
