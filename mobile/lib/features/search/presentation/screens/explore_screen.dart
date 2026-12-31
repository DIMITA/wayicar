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
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/menu_card.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../notifications/presentation/widgets/notification_widgets.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../../settings/presentation/settings_controller.dart';
import '../../data/search_providers.dart';
import '../../domain/search_criteria.dart';
import '../catalog_vehicle_controller.dart';
import '../explore_controller.dart';
import '../saved_searches_controller.dart';
import '../search_labels.dart';
import '../search_locator.dart';
import '../widgets/nearby_vehicles.dart';
import '../widgets/period_picker.dart';
import '../widgets/promo_carousel.dart';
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
  final _placeFocus = FocusNode();

  /// What « Près de vous » shows. Follows the draft once a choice is made, not
  /// each letter typed. Null without a place.
  SearchCriteria? _nearby;
  String? _error;
  bool _locating = false;

  @override
  void initState() {
    super.initState();
    _place = TextEditingController(text: _draft.city ?? '');
    _placeFocus.addListener(() {
      if (!_placeFocus.hasFocus) _refreshNearby();
    });
    _nearby = _nearbyOf(_draft);
  }

  @override
  void dispose() {
    _place.dispose();
    _placeFocus.dispose();
    super.dispose();
  }

  SearchCriteria get _draft => ref.read(exploreDraftProvider);

  static SearchCriteria? _nearbyOf(SearchCriteria draft) =>
      draft.hasLocation ? draft.withoutBounds().withSort(SearchSort.relevance) : null;

  void _refreshNearby() {
    if (mounted) setState(() => _nearby = _nearbyOf(_draft));
  }

  void _chooseCategory(String? code) {
    ref
        .read(exploreDraftProvider.notifier)
        .replace(_draft.withFilters(_draft.filters.copyWith(categories: {?code})));
    _refreshNearby();
  }

  void _search([SearchCriteria? criteria]) {
    final next = criteria ?? _draft;
    if (!next.hasLocation) {
      setState(() => _error = 'Indiquez une ville ou utilisez votre position pour lancer la recherche.');
      return;
    }
    setState(() => _error = null);
    runSearch(context, ref, next);
    if (next.city case final city?) _place.text = city;
    _refreshNearby();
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
        _refreshNearby();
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
    if (period == null) return;
    ref.read(exploreDraftProvider.notifier).choosePeriod(period);
    _refreshNearby();
  }

  /// Dates already chosen can be changed or cleared.
  Future<void> _editPeriod() async {
    if (!_draft.hasPeriod) return _choosePeriod();
    final clear = await showModalBottomSheet<bool>(context: context, showDragHandle: true, builder: (_) => const _PeriodActions());
    if (clear == null || !mounted) return;
    if (!clear) return _choosePeriod();
    ref.read(exploreDraftProvider.notifier).clearPeriod();
    _refreshNearby();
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
          _refreshNearby();
        }
      });
    }

    final nearby = _nearby;
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      bottomNavigationBar: const CompareBar(),
      body: SafeArea(
        bottom: false,
        child: ListView(
          padding: const EdgeInsets.only(top: AppSpacing.s8, bottom: AppSpacing.s24),
          children: [
            _Header(firstName: firstName, signedIn: signedIn),
            AppSpacing.gap24,
            Padding(
              padding: AppSpacing.screenHorizontal,
              child: _SearchCard(
                place: _place,
                placeFocus: _placeFocus,
                draft: draft,
                error: _error,
                locating: _locating,
                onCityChanged: (city) => ref.read(exploreDraftProvider.notifier).typeCity(city),
                onLocate: _locate,
                onPeriod: _editPeriod,
                onSearch: _search,
              ),
            ),
            AppSpacing.gap24,
            const PromoCarousel(),
            AppSpacing.gap24,
            Padding(
              padding: AppSpacing.screenHorizontal,
              child: _Categories(selected: draft.filters.categories, onSelected: _chooseCategory),
            ),
            if (nearby != null) NearbyVehicles(criteria: nearby, onSeeAll: _search),
            const Padding(
              padding: EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s24, AppSpacing.screenMargin, 0),
              child: _TrustNote(),
            ),
            Padding(
              padding: AppSpacing.screenHorizontal,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AppSpacing.gap24,
                  MenuCard(rows: [
                    _CriteriaRow(
                      icon: Icons.favorite_border,
                      title: 'Mes favoris',
                      subtitle: 'Les véhicules que vous avez mis de côté',
                      onTap: () => context.push(AppRoutes.favorites),
                    ),
                    _CriteriaRow(
                      icon: Icons.auto_awesome_outlined,
                      title: 'Véhicules pour vous',
                      subtitle: 'Décrivez votre besoin ou suivez nos suggestions',
                      onTap: () => context.push(AppRoutes.recommendations),
                    ),
                  ]),
                  if (signedIn) ...[
                    _SavedSearches(onRun: _search),
                    _RecentSearches(onRun: _search),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// « En-tête » (46:246).
class _Header extends StatelessWidget {
  const _Header({required this.firstName, required this.signedIn});

  final String? firstName;
  final bool signedIn;

  @override
  Widget build(BuildContext context) => Padding(
        padding: AppSpacing.screenHorizontal,
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    firstName == null ? 'Bonjour' : 'Bonjour $firstName',
                    style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
                  ),
                  AppSpacing.gap2,
                  Text('Où allez-vous ?', style: context.textStyles.headlineMedium),
                ],
              ),
            ),
            if (signedIn) ...[AppSpacing.gap12, const NotificationBell()],
          ],
        ),
      );
}

/// « Recherche » (46:255).
class _SearchCard extends StatelessWidget {
  const _SearchCard({
    required this.place,
    required this.placeFocus,
    required this.draft,
    required this.error,
    required this.locating,
    required this.onCityChanged,
    required this.onLocate,
    required this.onPeriod,
    required this.onSearch,
  });

  final TextEditingController place;
  final FocusNode placeFocus;
  final SearchCriteria draft;
  final String? error;
  final bool locating;
  final ValueChanged<String> onCityChanged;
  final VoidCallback onLocate;
  final VoidCallback onPeriod;
  final VoidCallback onSearch;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AppSpacing.s16),
        decoration: BoxDecoration(
          color: context.colors.surface,
          borderRadius: AppRadii.borderL,
          boxShadow: context.tokens.cardShadow,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _PlaceField(
              controller: place,
              focusNode: placeFocus,
              aroundMe: draft.position != null && draft.city == null,
              locating: locating,
              onChanged: onCityChanged,
              onLocate: onLocate,
              onSubmitted: onSearch,
            ),
            AppSpacing.gap12,
            Row(
              children: [
                Expanded(child: _DateTile(label: 'Départ', date: draft.startAt, onTap: onPeriod)),
                AppSpacing.gap8,
                Expanded(child: _DateTile(label: 'Retour', date: draft.endAt, onTap: onPeriod)),
              ],
            ),
            if (error != null) ...[
              AppSpacing.gap8,
              Text(error!, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.danger)),
            ],
            AppSpacing.gap12,
            PrimaryButton(label: 'Rechercher', onPressed: onSearch),
          ],
        ),
      );
}

/// Grey block of the search card: icon, small label, value.
class _SearchTile extends StatelessWidget {
  const _SearchTile({required this.icon, required this.label, required this.value, this.onTap});

  final String icon;
  final String label;
  final Widget value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Material(
        color: context.tokens.surfaceMuted,
        borderRadius: AppRadii.borderM,
        child: InkWell(
          borderRadius: AppRadii.borderM,
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s8),
            child: Row(
              children: [
                AppIcon(icon, color: context.colors.primary),
                AppSpacing.gap12,
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [Text(label, style: context.textStyles.labelSmall), value],
                  ),
                ),
              ],
            ),
          ),
        ),
      );
}

/// Typing a city happens in place; « Autour de moi » is offered while the
/// place is being chosen (state not drawn in Figma).
class _PlaceField extends StatelessWidget {
  const _PlaceField({
    required this.controller,
    required this.focusNode,
    required this.aroundMe,
    required this.locating,
    required this.onChanged,
    required this.onLocate,
    required this.onSubmitted,
  });

  static const label = 'Lieu de prise en charge';

  final TextEditingController controller;
  final FocusNode focusNode;
  final bool aroundMe;
  final bool locating;
  final ValueChanged<String> onChanged;
  final VoidCallback onLocate;
  final VoidCallback onSubmitted;

  @override
  Widget build(BuildContext context) {
    final style = context.textStyles.labelLarge;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _SearchTile(
          icon: AppIcons.mapPin,
          label: label,
          onTap: focusNode.requestFocus,
          value: Semantics(
            label: label,
            child: TextField(
              controller: controller,
              focusNode: focusNode,
              style: style,
              strutStyle: StrutStyle.fromTextStyle(style!, forceStrutHeight: true),
              textInputAction: TextInputAction.search,
              textCapitalization: TextCapitalization.words,
              onChanged: onChanged,
              onSubmitted: (_) => onSubmitted(),
              decoration: InputDecoration.collapsed(
                hintText: aroundMe ? 'Position trouvée' : 'Ville (ex. Cotonou)',
                hintStyle: aroundMe ? style : style.copyWith(color: context.tokens.textMuted),
              ).copyWith(
                filled: false,
                contentPadding: EdgeInsets.zero,
                enabledBorder: InputBorder.none,
                focusedBorder: InputBorder.none,
              ),
            ),
          ),
        ),
        ListenableBuilder(
          listenable: focusNode,
          builder: (context, _) => focusNode.hasFocus || locating
              ? Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: locating ? null : onLocate,
                    icon: locating
                        ? const SizedBox.square(
                            dimension: AppSizes.iconS,
                            child: CircularProgressIndicator(strokeWidth: AppSizes.progressIndicatorStroke),
                          )
                        : const AppIcon(AppIcons.localiser),
                    label: const Text('Autour de moi'),
                  ),
                )
              : const SizedBox.shrink(),
        ),
      ],
    );
  }
}

class _DateTile extends StatelessWidget {
  const _DateTile({required this.label, required this.date, required this.onTap});

  final String label;
  final DateTime? date;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => _SearchTile(
        icon: AppIcons.calendar,
        label: label,
        onTap: onTap,
        value: Text(
          date == null ? 'Choisir' : formatWeekday(date!),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: context.textStyles.labelLarge?.copyWith(color: date == null ? context.tokens.textMuted : null),
        ),
      );
}

/// « Catégories » (46:280). The labels and their order are those of Figma;
/// the other categories of the API stay in the filters. « 4×4 » has no code.
const _drawnCategories = [
  ('Citadine', 'ECONOMY'),
  ('Berline', 'SEDAN'),
  ('SUV', 'SUV'),
  ('4×4', null),
  ('Utilitaire', 'VAN'),
];

class _Categories extends StatelessWidget {
  const _Categories({required this.selected, required this.onSelected});

  final Set<String> selected;

  /// Null: every category.
  final ValueChanged<String?> onSelected;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          spacing: AppSpacing.s8,
          children: [
            SelectableChip(label: 'Tous', selected: selected.isEmpty, onTap: () => onSelected(null)),
            for (final (label, code) in _drawnCategories)
              SelectableChip(
                label: label,
                selected: selected.contains(code),
                onTap: () => code == null ? showComingSoon(context) : onSelected(code),
              ),
          ],
        ),
      );
}

/// « Confiance » (46:360): the KYC is required to list a vehicle.
class _TrustNote extends StatelessWidget {
  const _TrustNote();

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AppSpacing.s16),
        decoration: BoxDecoration(color: context.tokens.brandSoft, borderRadius: AppRadii.borderL),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AppIcon(AppIcons.shieldCheck, size: AppSizes.iconL, color: context.colors.onPrimaryContainer),
            AppSpacing.gap12,
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Propriétaires vérifiés',
                    style: context.textStyles.labelMedium?.copyWith(color: context.colors.onPrimaryContainer),
                  ),
                  AppSpacing.gap2,
                  Text(
                    'Pièce d’identité et carte grise contrôlées avant chaque mise en ligne.',
                    style: context.textStyles.bodySmall?.copyWith(color: context.tokens.neutral),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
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

class _PeriodActions extends StatelessWidget {
  const _PeriodActions();

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(title: const Text('Modifier les dates'), onTap: () => Navigator.of(context).pop(false)),
            ListTile(title: const Text('Effacer les dates'), onTap: () => Navigator.of(context).pop(true)),
          ],
        ),
      );
}
