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
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/menu_card.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../notifications/presentation/widgets/notification_widgets.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../../settings/presentation/settings_controller.dart';
import '../../../vehicles/domain/vehicle_codes.dart';
import '../../../vehicles/presentation/vehicle_catalog_controller.dart';
import '../../data/search_providers.dart';
import '../../domain/search_criteria.dart';
import '../../domain/search_period.dart';
import '../catalog_vehicle_controller.dart';
import '../explore_controller.dart';
import '../saved_searches_controller.dart';
import '../search_labels.dart';
import '../search_locator.dart';
import '../widgets/period_picker.dart';
import '../widgets/search_widgets.dart';

const locationRationale = 'Wayicar utilise votre position uniquement pour vous montrer les véhicules proches. '
    'Les propriétaires ne la voient jamais.';

/// Figma 05 · Explorer (ECR-06): where, when, then search. Categories, saved
/// and recent searches below.
class ExploreScreen extends ConsumerStatefulWidget {
  const ExploreScreen({super.key});

  @override
  ConsumerState<ExploreScreen> createState() => _ExploreScreenState();
}

class _ExploreScreenState extends ConsumerState<ExploreScreen> {
  late final TextEditingController _place;
  String? _error;
  bool _locating = false;

  @override
  void initState() {
    super.initState();
    _place = TextEditingController(text: ref.read(exploreDraftProvider).city ?? '');
  }

  @override
  void dispose() {
    _place.dispose();
    super.dispose();
  }

  SearchCriteria get _draft => ref.read(exploreDraftProvider);

  void _search([SearchCriteria? criteria]) {
    final next = criteria ?? _draft;
    if (!next.hasLocation) {
      setState(() => _error = 'Indiquez une ville ou utilisez votre position pour lancer la recherche.');
      return;
    }
    setState(() => _error = null);
    runSearch(context, ref, next);
  }

  Future<void> _locate() async {
    final locator = ref.read(searchLocatorProvider);
    if (!await locator.hasConsent() && !await _askConsent(locator)) return;
    setState(() => _locating = true);
    final outcome = await locator.locate();
    if (!mounted) return;
    setState(() => _locating = false);
    switch (outcome) {
      case Located(:final point):
        _place.clear();
        ref.read(exploreDraftProvider.notifier).usePosition(point);
        setState(() => _error = null);
      case LocationFailed(:final message):
        showMessage(context, message);
      case NeedsLocationConsent():
        break;
    }
  }

  /// Explains why before any system prompt (MFC-04A: consent first).
  Future<bool> _askConsent(SearchLocator locator) async {
    if (!mounted) return false;
    final signedIn = ref.read(isSignedInProvider);
    final accepted = await confirmAction(
      context,
      title: 'Utiliser votre position ?',
      message: signedIn
          ? '$locationRationale Ce choix est enregistré dans vos paramètres, vous pouvez le changer à tout moment.'
          : locationRationale,
      confirmLabel: 'Autoriser',
    );
    if (!accepted) return false;
    final failure = await locator.giveConsent();
    if (failure != null && mounted) showMessage(context, failure.message);
    return failure == null;
  }

  Future<void> _choosePeriod() async {
    final draft = _draft;
    final initial = draft.hasPeriod ? RentalPeriod(draft.startAt!, draft.endAt!) : null;
    final period = await ref.read(periodPickerProvider)(context, initial: initial);
    if (period != null) ref.read(exploreDraftProvider.notifier).choosePeriod(period);
  }

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(exploreDraftProvider);
    final signedIn = ref.watch(isSignedInProvider);
    final firstName = signedIn ? ref.watch(currentUserProvider.select((user) => user.value?.firstName)) : null;
    if (signedIn) {
      ref.listen(settingsControllerProvider, (_, settings) {
        final city = settings.value?.defaultCity;
        if (city != null && _place.text.isEmpty && !_draft.hasLocation) {
          _place.text = city;
          ref.read(exploreDraftProvider.notifier).typeCity(city);
        }
      });
    }

    return Scaffold(
      bottomNavigationBar: const CompareBar(),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s32),
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(firstName == null ? 'Bonjour' : 'Bonjour $firstName', style: context.textStyles.bodyLarge),
                      AppSpacing.gap4,
                      Text('Où souhaitez-vous louer ?', style: context.textStyles.headlineMedium),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Mes favoris',
                  onPressed: () => context.push(AppRoutes.favorites),
                  icon: const Icon(Icons.favorite_border),
                ),
                if (signedIn) const NotificationBell(),
              ],
            ),
            AppSpacing.gap20,
            _SearchCard(
              place: _place,
              draft: draft,
              error: _error,
              locating: _locating,
              onCityChanged: (city) => ref.read(exploreDraftProvider.notifier).typeCity(city),
              onLocate: _locate,
              onChoosePeriod: _choosePeriod,
              onClearPeriod: ref.read(exploreDraftProvider.notifier).clearPeriod,
              onSearch: _search,
            ),
            AppSpacing.gap24,
            const SectionLabel('Catégories'),
            _Categories(onTap: (code) => _search(_draft.withFilters(_draft.filters.copyWith(categories: {code})))),
            if (signedIn) ...[
              _SavedSearches(onRun: _search),
              _RecentSearches(onRun: _search),
            ],
          ],
        ),
      ),
    );
  }
}

class _SearchCard extends StatelessWidget {
  const _SearchCard({
    required this.place,
    required this.draft,
    required this.error,
    required this.locating,
    required this.onCityChanged,
    required this.onLocate,
    required this.onChoosePeriod,
    required this.onClearPeriod,
    required this.onSearch,
  });

  final TextEditingController place;
  final SearchCriteria draft;
  final String? error;
  final bool locating;
  final ValueChanged<String> onCityChanged;
  final VoidCallback onLocate;
  final VoidCallback onChoosePeriod;
  final VoidCallback onClearPeriod;
  final VoidCallback onSearch;

  @override
  Widget build(BuildContext context) {
    final aroundMe = draft.position != null && draft.city == null;
    return Container(
      padding: AppSpacing.screenPadding,
      decoration: BoxDecoration(
        color: context.colors.surface,
        borderRadius: AppRadii.borderL,
        border: Border.all(color: context.tokens.divider),
        boxShadow: context.tokens.cardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AppTextField(
            label: 'Lieu',
            controller: place,
            hint: aroundMe ? 'Autour de moi' : 'Ville (ex. Cotonou)',
            textInputAction: TextInputAction.search,
            textCapitalization: TextCapitalization.words,
            onChanged: onCityChanged,
            onSubmitted: (_) => onSearch(),
          ),
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: locating ? null : onLocate,
              icon: locating
                  ? const SizedBox.square(
                      dimension: AppSizes.iconS,
                      child: CircularProgressIndicator(strokeWidth: AppSizes.progressIndicatorStroke),
                    )
                  : Icon(aroundMe ? Icons.check : Icons.my_location, size: AppSizes.iconM),
              label: Text(aroundMe ? 'Autour de moi : position trouvée' : 'Autour de moi'),
            ),
          ),
          AppSpacing.gap4,
          Text('Dates', style: context.textStyles.labelMedium),
          AppSpacing.gap8,
          _PeriodField(draft: draft, onTap: onChoosePeriod, onClear: onClearPeriod),
          if (error != null) ...[
            AppSpacing.gap8,
            Text(error!, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.danger)),
          ],
          AppSpacing.gap16,
          PrimaryButton(label: 'Rechercher', onPressed: onSearch),
        ],
      ),
    );
  }
}

class _PeriodField extends StatelessWidget {
  const _PeriodField({required this.draft, required this.onTap, required this.onClear});

  final SearchCriteria draft;
  final VoidCallback onTap;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final label = draft.hasPeriod ? formatSearchPeriod(draft.startAt!, draft.endAt!) : 'Ajouter des dates (facultatif)';
    return Material(
      color: context.colors.surface,
      shape: RoundedRectangleBorder(borderRadius: AppRadii.borderM, side: BorderSide(color: context.colors.outline)),
      child: InkWell(
        borderRadius: AppRadii.borderM,
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: AppSizes.fieldHeight),
          child: Padding(
            padding: const EdgeInsets.only(left: AppSpacing.s16),
            child: Row(
              children: [
                Icon(Icons.calendar_today_outlined, size: AppSizes.iconM, color: context.tokens.textMuted),
                AppSpacing.gap12,
                Expanded(
                  child: Text(
                    label,
                    style: context.textStyles.bodyLarge?.copyWith(
                      color: draft.hasPeriod ? null : context.tokens.textMuted,
                    ),
                  ),
                ),
                if (draft.hasPeriod)
                  IconButton(tooltip: 'Effacer les dates', onPressed: onClear, icon: const Icon(Icons.close))
                else
                  AppSpacing.gap16,
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Categories extends ConsumerWidget {
  const _Categories({required this.onTap});

  final ValueChanged<String> onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categories = ref.watch(catalogOrFallbackProvider).categories;
    return SizedBox(
      height: AppSizes.categoryTile,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: categories.length,
        separatorBuilder: (_, _) => AppSpacing.gap8,
        itemBuilder: (context, index) {
          final code = categories[index];
          return SizedBox(
            width: AppSizes.categoryTile,
            child: Material(
              color: context.tokens.surfaceMuted,
              shape: const RoundedRectangleBorder(borderRadius: AppRadii.borderL),
              child: InkWell(
                borderRadius: AppRadii.borderL,
                onTap: () => onTap(code),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    AppIcon(AppIcons.car, size: AppSizes.iconL, color: context.colors.primary),
                    AppSpacing.gap8,
                    Text(
                      categoryLabel(code),
                      style: context.textStyles.labelSmall?.copyWith(color: context.colors.onSurface),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _SavedSearches extends ConsumerWidget {
  const _SavedSearches({required this.onRun});

  final ValueChanged<SearchCriteria> onRun;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final saved = ref.watch(savedSearchesProvider).value ?? const [];
    if (saved.isEmpty) return const SizedBox.shrink();
    return _CriteriaSection(
      title: 'Recherches enregistrées',
      rows: [
        for (final search in saved)
          _CriteriaRow(
            icon: Icons.bookmark_border,
            title: search.name,
            subtitle: describeCriteria(search.criteria),
            onTap: () => onRun(search.criteria),
            trailing: IconButton(
              tooltip: 'Supprimer « ${search.name} »',
              icon: const Icon(Icons.delete_outline),
              onPressed: () async {
                final failure = await ref.read(savedSearchesProvider.notifier).delete(search.id);
                if (context.mounted) showMessage(context, failure?.message ?? 'Recherche supprimée.');
              },
            ),
          ),
      ],
    );
  }
}

class _RecentSearches extends ConsumerWidget {
  const _RecentSearches({required this.onRun});

  final ValueChanged<SearchCriteria> onRun;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final history = ref.watch(searchHistoryProvider).value ?? const [];
    if (history.isEmpty) return const SizedBox.shrink();
    return _CriteriaSection(
      title: 'Recherches récentes',
      action: TextButton(
        onPressed: () async {
          final failure = await ref.read(searchHistoryProvider.notifier).clear();
          if (context.mounted && failure != null) showMessage(context, failure.message);
        },
        child: const Text('Effacer'),
      ),
      rows: [
        for (final entry in history)
          _CriteriaRow(
            icon: Icons.history,
            title: entry.criteria.placeLabel,
            subtitle: describeCriteria(entry.criteria),
            onTap: () => onRun(entry.criteria),
          ),
      ],
    );
  }
}

class _CriteriaSection extends StatelessWidget {
  const _CriteriaSection({required this.title, required this.rows, this.action});

  final String title;
  final List<Widget> rows;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: AppSpacing.s24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Expanded(child: Text(title, style: context.textStyles.titleMedium)),
                ?action,
              ],
            ),
            AppSpacing.gap8,
            MenuCard(rows: rows),
          ],
        ),
      );
}

class _CriteriaRow extends StatelessWidget {
  const _CriteriaRow({required this.icon, required this.title, required this.subtitle, required this.onTap, this.trailing});

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => ListTile(
        leading: Icon(icon, color: context.tokens.textMuted),
        title: Text(title),
        subtitle: Text(subtitle),
        trailing: trailing,
        onTap: onTap,
      );
}
