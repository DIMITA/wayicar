import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../../../core/theme/colors.dart';
import '../../../../core/theme/typography.dart';
import '../../../../features/search/application/search_provider.dart';
import '../../../../features/search/domain/search_filters.dart';
import '../../../../features/search/presentation/widgets/search_result_card.dart';
import '../../../../shared/widgets/cp_top_app_bar.dart';

class SearchScreen extends ConsumerWidget {
  const SearchScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return const Scaffold(
      backgroundColor: CpColors.surface,
      body: SafeArea(
        bottom: false,
        child: _SearchBody(),
      ),
    );
  }
}

// ── Private body ─────────────────────────────────────────────────────────────

class _SearchBody extends ConsumerStatefulWidget {
  const _SearchBody();

  @override
  ConsumerState<_SearchBody> createState() => _SearchBodyState();
}

class _SearchBodyState extends ConsumerState<_SearchBody> {
  /// Visual-only body type chip — not sent to API (no body_type column yet).
  String? _selectedBodyType;

  // ── Location bottom-sheet ─────────────────────────────────────────────────

  Future<void> _pickCity() async {
    final controller = TextEditingController(
      text: ref.read(searchFiltersProvider).city ?? '',
    );
    final result = await showModalBottomSheet<String?>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(
          left: 20,
          right: 20,
          top: 20,
          bottom: MediaQuery.of(ctx).viewInsets.bottom + 24,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Handle
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: CpColors.cream3,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 20),
            Text(
              'Ville ou quartier',
              style: CpTypography.h1().copyWith(color: CpColors.cocoa),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: controller,
              autofocus: true,
              decoration: InputDecoration(
                hintText: 'Ex. Almadies, Plateau, Abidjan…',
                hintStyle: CpTypography.body().copyWith(color: CpColors.cocoa3),
                filled: true,
                fillColor: CpColors.cream,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: BorderSide.none,
                ),
                prefixIcon: const Icon(
                  Icons.location_on_outlined,
                  color: CpColors.cocoa3,
                ),
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
              ),
              style: CpTypography.body().copyWith(color: CpColors.cocoa),
              onSubmitted: (v) => Navigator.of(ctx).pop(v.trim()),
            ),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(controller.text.trim()),
              style: FilledButton.styleFrom(
                backgroundColor: CpColors.cocoa,
                foregroundColor: CpColors.cream,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(14),
                ),
                padding: const EdgeInsets.symmetric(vertical: 16),
                textStyle:
                    CpTypography.body().copyWith(fontWeight: FontWeight.w600),
              ),
              child: const Text('Valider'),
            ),
          ],
        ),
      ),
    );

    if (result != null) {
      ref
          .read(searchFiltersProvider.notifier)
          .setCity(result.isEmpty ? null : result);
    }
  }

  // ── Date range picker ─────────────────────────────────────────────────────

  Future<void> _pickDates() async {
    final filters = ref.read(searchFiltersProvider);
    final now = DateTime.now();
    final result = await showDateRangePicker(
      context: context,
      firstDate: now,
      lastDate: DateTime(now.year + 1, now.month, now.day),
      initialDateRange: filters.fromDate != null && filters.toDate != null
          ? DateTimeRange(start: filters.fromDate!, end: filters.toDate!)
          : null,
      locale: const Locale('fr'),
      builder: (ctx, child) => Theme(
        data: Theme.of(ctx).copyWith(
          colorScheme: ColorScheme.light(
            primary: CpColors.cocoa,
            onPrimary: CpColors.cream,
            surface: Colors.white,
            onSurface: CpColors.cocoa,
          ),
        ),
        child: child!,
      ),
    );

    if (result != null) {
      ref
          .read(searchFiltersProvider.notifier)
          .setDates(result.start, result.end);
    }
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  /// Formats the date range as "23 mai → 25 mai" (same year) or
  /// "23/05/2026 → 25/05/2027" (cross-year).
  String _datesLabel(SearchFilters f) {
    if (f.fromDate == null || f.toDate == null) return 'Choisir les dates';
    final from = f.fromDate!;
    final to = f.toDate!;
    if (from.year == to.year) {
      return '${_shortDate(from)} → ${_shortDate(to)}';
    }
    return '${_numeric(from)} → ${_numeric(to)}';
  }

  String _shortDate(DateTime d) {
    const months = [
      'jan',
      'fév',
      'mar',
      'avr',
      'mai',
      'jun',
      'jul',
      'aoû',
      'sep',
      'oct',
      'nov',
      'déc',
    ];
    return '${d.day} ${months[d.month - 1]}';
  }

  String _numeric(DateTime d) =>
      '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year}';

  @override
  Widget build(BuildContext context) {
    final filters = ref.watch(searchFiltersProvider);
    final resultsAsync = ref.watch(searchResultsProvider);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // ── 1. Top app bar + title ──────────────────────────
        const CpTopAppBar(),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: Text(
            'Trouvez un véhicule à Dakar',
            style: CpTypography.headlineMd().copyWith(color: CpColors.primary),
          ),
        ),

        // ── 2. One-row pill search bar ──────────────────────
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: _OneRowSearchBar(
            city: filters.city,
            datesLabel: _datesLabel(filters),
            onCityTap: _pickCity,
            onDatesTap: _pickDates,
          ),
        ),
        const SizedBox(height: 10),

        // ── 3. Filter chips ─────────────────────────────────
        SizedBox(
          height: 36,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            children: [
              // ── Body-type visual chips (stub — no API column yet) ──
              _FilterChip(
                label: 'Citadine',
                active: _selectedBodyType == 'citadine',
                onTap: () => setState(() {
                  _selectedBodyType =
                      _selectedBodyType == 'citadine' ? null : 'citadine';
                }),
              ),
              const SizedBox(width: 8),
              _FilterChip(
                label: 'Berline',
                active: _selectedBodyType == 'berline',
                onTap: () => setState(() {
                  _selectedBodyType =
                      _selectedBodyType == 'berline' ? null : 'berline';
                }),
              ),
              const SizedBox(width: 8),
              _FilterChip(
                label: 'SUV',
                active: _selectedBodyType == 'suv',
                onTap: () => setState(() {
                  _selectedBodyType = _selectedBodyType == 'suv' ? null : 'suv';
                }),
              ),
              const SizedBox(width: 8),

              // Divider between body-type and functional chips
              Container(
                width: 1,
                height: 24,
                margin: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
                color: CpColors.cocoa.withValues(alpha: 0.12),
              ),
              const SizedBox(width: 4),

              // ── Functional chips ───────────────────────────────────
              _FilterChip(
                label: 'Auto',
                active: filters.transmission == 'auto',
                onTap: () {
                  ref.read(searchFiltersProvider.notifier).setTransmission(
                        filters.transmission == 'auto' ? null : 'auto',
                      );
                },
              ),
              const SizedBox(width: 8),
              _FilterChip(
                label: 'Manuel',
                active: filters.transmission == 'manual',
                onTap: () {
                  ref.read(searchFiltersProvider.notifier).setTransmission(
                        filters.transmission == 'manual' ? null : 'manual',
                      );
                },
              ),
              const SizedBox(width: 8),
              _FilterChip(
                label: 'Chauffeur',
                active: filters.withDriver,
                onTap: () {
                  ref
                      .read(searchFiltersProvider.notifier)
                      .setWithDriver(!filters.withDriver);
                },
              ),
              const SizedBox(width: 8),
              _FilterChip(
                label: '5+ places',
                active: filters.minSeats == 5,
                onTap: () {
                  ref.read(searchFiltersProvider.notifier).setMinSeats(
                        filters.minSeats == 5 ? null : 5,
                      );
                },
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),

        // ── 4. Sort bar ─────────────────────────────────────
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: _SortBar(
            count: resultsAsync.valueOrNull?.total ?? 0,
            sort: filters.sort,
            onSortChanged: (s) =>
                ref.read(searchFiltersProvider.notifier).setSort(s),
          ),
        ),
        const SizedBox(height: 10),

        // ── 5. Results ──────────────────────────────────────
        Expanded(
          child: resultsAsync.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => Center(
              child: Padding(
                padding: const EdgeInsets.all(32),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.wifi_off_outlined,
                      size: 48,
                      color: CpColors.cocoa3,
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'Impossible de charger les résultats.',
                      textAlign: TextAlign.center,
                      style:
                          CpTypography.body().copyWith(color: CpColors.cocoa),
                    ),
                    const SizedBox(height: 16),
                    OutlinedButton(
                      onPressed: () => ref.invalidate(searchResultsProvider),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: CpColors.cocoa,
                        side: const BorderSide(color: CpColors.cocoa),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: const Text('Réessayer'),
                    ),
                  ],
                ),
              ),
            ),
            data: (resp) {
              if (resp.items.isEmpty) {
                return Center(
                  child: Padding(
                    padding: const EdgeInsets.all(32),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.directions_car_filled_outlined,
                          size: 72,
                          color: CpColors.cocoa3,
                        ),
                        const SizedBox(height: 16),
                        Text(
                          'Aucun véhicule pour ces critères',
                          textAlign: TextAlign.center,
                          style: CpTypography.body().copyWith(
                            color: CpColors.cocoa,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 16),
                        OutlinedButton(
                          onPressed: () =>
                              ref.read(searchFiltersProvider.notifier).reset(),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: CpColors.cocoa3,
                            side: const BorderSide(color: CpColors.cocoa3),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                          child: const Text('Réinitialiser les filtres'),
                        ),
                      ],
                    ),
                  ),
                );
              }
              return ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                itemCount: resp.items.length,
                separatorBuilder: (_, __) => const SizedBox(height: 12),
                itemBuilder: (ctx, i) => SearchResultCard(item: resp.items[i]),
              );
            },
          ),
        ),
      ],
    );
  }
}

// ── One-row pill search bar ───────────────────────────────────────────────────

class _OneRowSearchBar extends StatelessWidget {
  final String? city;
  final String datesLabel;
  final VoidCallback onCityTap;
  final VoidCallback onDatesTap;

  const _OneRowSearchBar({
    required this.city,
    required this.datesLabel,
    required this.onCityTap,
    required this.onDatesTap,
  });

  @override
  Widget build(BuildContext context) {
    final bool hasCity = city != null && city!.isNotEmpty;
    final bool hasDates = datesLabel != 'Choisir les dates';

    return Row(
      children: [
        // ── Pill containing location + divider + dates ──────
        Expanded(
          child: Container(
            height: 46,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(999),
              border: Border.all(
                color: CpColors.cocoa.withValues(alpha: 0.10),
                width: 1,
              ),
              boxShadow: [
                BoxShadow(
                  color: CpColors.cocoa.withValues(alpha: 0.04),
                  blurRadius: 16,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Row(
              children: [
                // Location tap area
                Expanded(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: onCityTap,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.location_on_outlined,
                            size: 16,
                            color: CpColors.cocoa3,
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              hasCity ? city! : 'Où ?',
                              style: GoogleFonts.inter(
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                                color:
                                    hasCity ? CpColors.cocoa : CpColors.cocoa3,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),

                // Vertical divider
                Container(
                  width: 1,
                  height: 24,
                  color: CpColors.cocoa.withValues(alpha: 0.10),
                ),

                // Dates tap area
                Expanded(
                  child: GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: onDatesTap,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.calendar_today_outlined,
                            size: 16,
                            color: CpColors.cocoa3,
                          ),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              hasDates ? datesLabel : 'Dates',
                              style: GoogleFonts.inter(
                                fontSize: 13,
                                fontWeight: FontWeight.w500,
                                color:
                                    hasDates ? CpColors.cocoa : CpColors.cocoa3,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),

        const SizedBox(width: 8),

        // ── Filter button ───────────────────────────────────
        GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: () {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Filtres avancés bientôt'),
                duration: Duration(seconds: 2),
              ),
            );
          },
          child: Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: CpColors.cocoa,
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Icon(
              Icons.tune,
              color: CpColors.cream,
              size: 20,
            ),
          ),
        ),
      ],
    );
  }
}

// ── Filter chip ───────────────────────────────────────────────────────────────

class _FilterChip extends StatelessWidget {
  final String label;
  final bool active;
  final VoidCallback onTap;

  const _FilterChip({
    required this.label,
    required this.active,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: active ? CpColors.cocoa : CpColors.cream2,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(
          label,
          style: CpTypography.small().copyWith(
            color: active ? CpColors.cream : CpColors.cocoa3,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }
}

// ── Sort bar ──────────────────────────────────────────────────────────────────

class _SortBar extends StatelessWidget {
  final int count;
  final SearchSort sort;
  final ValueChanged<SearchSort> onSortChanged;

  const _SortBar({
    required this.count,
    required this.sort,
    required this.onSortChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Text(
          '$count véhicule${count > 1 ? 's' : ''}',
          style: CpTypography.small().copyWith(
            color: CpColors.cocoa3,
            fontSize: 13,
          ),
        ),
        const Spacer(),
        DropdownButtonHideUnderline(
          child: DropdownButton<SearchSort>(
            value: sort,
            icon: const Icon(
              Icons.keyboard_arrow_down,
              size: 18,
              color: CpColors.cocoa3,
            ),
            style: CpTypography.small().copyWith(color: CpColors.cocoa),
            isDense: true,
            onChanged: (v) {
              if (v != null) onSortChanged(v);
            },
            items: const [
              DropdownMenuItem(
                value: SearchSort.relevance,
                child: Text('Pertinence'),
              ),
              DropdownMenuItem(
                value: SearchSort.priceAsc,
                child: Text('Prix ↑'),
              ),
              DropdownMenuItem(
                value: SearchSort.priceDesc,
                child: Text('Prix ↓'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
