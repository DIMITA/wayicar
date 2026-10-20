import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../kyc/presentation/widgets/kyc_form_fields.dart';
import '../../domain/vehicle_calendar.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_time.dart';
import '../vehicle_calendar_controller.dart';
import '../vehicle_catalog_controller.dart';

const _tones = {
  CalendarEntryType.reserved: StatusTone.info,
  CalendarEntryType.blocked: StatusTone.neutral,
  CalendarEntryType.maintenance: StatusTone.warning,
};

/// ECR-11 · calendar and availability (MFC-03D). Days are local days of the
/// vehicle's zone.
class VehicleCalendarScreen extends ConsumerWidget {
  const VehicleCalendarScreen({super.key, required this.vehicleId});

  final String vehicleId;

  Future<void> _openBlockSheet(BuildContext context, {DateTime? day}) async {
    final blocked = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => _BlockSheet(vehicleId: vehicleId, initialDay: day),
    );
    if ((blocked ?? false) && context.mounted) showMessage(context, 'Dates bloquées.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(vehicleCalendarProvider(vehicleId));
    final controller = ref.read(vehicleCalendarProvider(vehicleId).notifier);
    final entries = state.calendar.value?.entries ?? const <CalendarEntry>[];
    final occupancy = occupancyByDay(entries, state.year, state.month, state.timezone);
    final window = monthWindow(state.year, state.month, state.timezone);
    final monthEntries = entries.where((entry) => entry.period.overlaps(window.startAt, window.endAt!)).toList();

    Future<void> unblock(CalendarEntry entry) async {
      final confirmed = await confirmAction(
        context,
        title: 'Lever ce blocage ?',
        message: 'Le véhicule redeviendra réservable sur cette période.',
        confirmLabel: 'Lever le blocage',
      );
      if (!confirmed) return;
      final failure = await controller.unblock(entry.id);
      if (context.mounted) showMessage(context, failure?.message ?? 'Blocage levé.');
    }

    return Scaffold(
      appBar: const AppHeader(title: 'Calendrier'),
      body: RefreshIndicator(
        onRefresh: controller.load,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s8, AppSpacing.screenMargin, AppSpacing.s32),
          children: [
            _MonthHeader(
              title: formatMonth(state.year, state.month),
              onPrevious: controller.canGoBack ? () => controller.showMonth(-1) : null,
              onNext: controller.canGoForward ? () => controller.showMonth(1) : null,
            ),
            AppSpacing.gap8,
            _MonthGrid(
              year: state.year,
              month: state.month,
              today: controller.today,
              occupancy: occupancy,
              onFreeDay: (day) => _openBlockSheet(context, day: day),
            ),
            AppSpacing.gap12,
            const _Legend(),
            AppSpacing.gap16,
            if (state.calendar case AsyncError(:final error))
              FailureMessage(error is AppFailure ? error.message : AppFailure.unknownMessage),
            if (state.calendar.isLoading) const LinearProgressIndicator(),
            for (final reason in state.calendar.value?.unavailableReasons ?? const <String>[])
              if (reason != 'BOOKED' && reason != 'BLOCKED' && reason != 'MAINTENANCE') ...[
                InfoNote('Non réservable : ${unavailableReasonLabel(reason)}'),
                AppSpacing.gap8,
              ],
            const InfoNote('Les réservations confirmées apparaîtront ici automatiquement.'),
            AppSpacing.gap16,
            PrimaryButton(label: 'Bloquer des dates', onPressed: () => _openBlockSheet(context)),
            AppSpacing.gap24,
            if (monthEntries.isNotEmpty) const SectionLabel('Ce mois-ci'),
            for (final entry in monthEntries) ...[
              _EntryCard(
                entry: entry,
                timezone: state.timezone,
                onUnblock: () => unblock(entry),
                onOpenMaintenance: () => context.push(AppRoutes.vehicleMaintenance(vehicleId)),
              ),
              AppSpacing.gap12,
            ],
          ],
        ),
      ),
    );
  }
}

class _MonthHeader extends StatelessWidget {
  const _MonthHeader({required this.title, required this.onPrevious, required this.onNext});

  final String title;
  final VoidCallback? onPrevious;
  final VoidCallback? onNext;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          IconButton(tooltip: 'Mois précédent', onPressed: onPrevious, icon: const AppIcon(AppIcons.chevronLeft)),
          Expanded(child: Text(title, textAlign: TextAlign.center, style: context.textStyles.titleMedium)),
          IconButton(tooltip: 'Mois suivant', onPressed: onNext, icon: const AppIcon(AppIcons.chevronRight)),
        ],
      );
}

class _MonthGrid extends StatelessWidget {
  const _MonthGrid({
    required this.year,
    required this.month,
    required this.today,
    required this.occupancy,
    required this.onFreeDay,
  });

  final int year;
  final int month;
  final DateTime today;
  final Map<int, CalendarEntryType> occupancy;
  final ValueChanged<DateTime> onFreeDay;

  static const _weekdays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  static const _weekdayNames = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

  @override
  Widget build(BuildContext context) {
    final offset = DateTime(year, month).weekday - 1;
    final days = daysInMonth(year, month);
    final cells = [for (var i = 0; i < offset; i++) null, for (var day = 1; day <= days; day++) day];
    return Column(
      children: [
        Row(
          children: [
            for (var i = 0; i < _weekdays.length; i++)
              Expanded(
                child: Semantics(
                  label: _weekdayNames[i],
                  excludeSemantics: true,
                  child: Text(_weekdays[i], textAlign: TextAlign.center, style: context.textStyles.labelSmall),
                ),
              ),
          ],
        ),
        AppSpacing.gap4,
        for (var row = 0; row * 7 < cells.length; row++)
          Row(
            children: [
              for (var column = 0; column < 7; column++)
                Expanded(child: _cell(context, row * 7 + column < cells.length ? cells[row * 7 + column] : null)),
            ],
          ),
      ],
    );
  }

  Widget _cell(BuildContext context, int? day) {
    if (day == null) return const SizedBox(height: AppSizes.calendarDay);
    final date = DateTime(year, month, day);
    final type = occupancy[day];
    final past = date.isBefore(today);
    final isToday = date == today;
    final (background, foreground) =
        type == null ? (context.colors.surface, context.colors.onSurface) : toneColors(context, _tones[type]!);
    final status = type?.label ?? (past ? 'passé' : 'disponible');
    return Padding(
      padding: const EdgeInsets.all(AppSpacing.s2),
      child: Semantics(
        button: type == null && !past,
        label: '${formatDay(date)}, $status',
        excludeSemantics: true,
        child: Material(
          color: background,
          shape: RoundedRectangleBorder(
            borderRadius: AppRadii.borderS,
            side: isToday ? BorderSide(color: context.colors.primary, width: AppSizes.focusBorderWidth) : BorderSide.none,
          ),
          child: InkWell(
            borderRadius: AppRadii.borderS,
            onTap: type == null && !past ? () => onFreeDay(date) : null,
            child: SizedBox(
              height: AppSizes.calendarDay,
              child: Center(
                child: Text(
                  '$day',
                  style: context.textStyles.labelMedium?.copyWith(
                    color: past && type == null ? context.tokens.textMuted : foreground,
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend();

  @override
  Widget build(BuildContext context) => Wrap(
        spacing: AppSpacing.s8,
        runSpacing: AppSpacing.s8,
        children: [
          for (final type in CalendarEntryType.values) StatusBadge(label: type.label, tone: _tones[type]!),
        ],
      );
}

class _EntryCard extends StatelessWidget {
  const _EntryCard({
    required this.entry,
    required this.timezone,
    required this.onUnblock,
    required this.onOpenMaintenance,
  });

  final CalendarEntry entry;
  final String timezone;
  final VoidCallback onUnblock;
  final VoidCallback onOpenMaintenance;

  @override
  Widget build(BuildContext context) {
    final first = localDateOf(entry.startAt, timezone);
    final end = entry.endAt;
    // The end is excluded: the last day is the one before the end instant.
    final last = end == null ? null : localDateOf(end.subtract(const Duration(minutes: 1)), timezone);
    final period = last == null
        ? 'Depuis le ${formatDay(first)}, sans date de fin'
        : first == last
            ? 'Le ${formatDay(first)}'
            : 'Du ${formatDay(first)} au ${formatDay(last)}';
    final title = entry.maintenanceType?.label ?? entry.type.label;
    return SectionCard(
      title: title,
      trailing: StatusBadge(label: entry.type.label, tone: _tones[entry.type]!),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(period, style: context.textStyles.bodyMedium),
          if (entry.note case final note? when note.isNotEmpty) ...[
            AppSpacing.gap4,
            Text(note, style: context.textStyles.bodySmall),
          ],
          if (entry.type == CalendarEntryType.blocked)
            TextButton(onPressed: onUnblock, child: const Text('Lever le blocage')),
          if (entry.type == CalendarEntryType.maintenance)
            TextButton(onPressed: onOpenMaintenance, child: const Text('Voir l’intervention')),
        ],
      ),
    );
  }
}

class _BlockSheet extends ConsumerStatefulWidget {
  const _BlockSheet({required this.vehicleId, this.initialDay});

  final String vehicleId;
  final DateTime? initialDay;

  @override
  ConsumerState<_BlockSheet> createState() => _BlockSheetState();
}

class _BlockSheetState extends ConsumerState<_BlockSheet> {
  late DateTime? _first = widget.initialDay;
  late DateTime? _last = widget.initialDay;
  final _note = TextEditingController();
  AppFailure? _failure;
  bool _saving = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _block() async {
    final first = _first;
    final last = _last ?? _first;
    if (first == null || last == null) {
      setState(() => _failure = const AppFailure(code: 'VALIDATION_FAILED', message: 'Choisissez les dates à bloquer.'));
      return;
    }
    setState(() {
      _saving = true;
      _failure = null;
    });
    final failure =
        await ref.read(vehicleCalendarProvider(widget.vehicleId).notifier).block(first, last, note: _note.text);
    if (!mounted) return;
    if (failure == null) return Navigator.of(context).pop(true);
    setState(() {
      _saving = false;
      _failure = failure;
    });
  }

  @override
  Widget build(BuildContext context) {
    final today = ref.read(vehicleCalendarProvider(widget.vehicleId).notifier).today;
    final horizon = today.add(Duration(days: ref.read(catalogOrFallbackProvider).limits.calendarHorizonDays));
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          AppSpacing.screenMargin,
          0,
          AppSpacing.screenMargin,
          AppSpacing.s16 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Bloquer des dates', style: context.textStyles.titleMedium),
              AppSpacing.gap4,
              Text('Le véhicule ne sera pas réservable ces jours-là, de 0 h à minuit.', style: context.textStyles.bodySmall),
              AppSpacing.gap16,
              KycDateField(
                label: 'Du',
                value: _first,
                firstDate: today,
                lastDate: horizon,
                onChanged: (date) => setState(() {
                  _first = date;
                  if (_last == null || _last!.isBefore(date)) _last = date;
                }),
              ),
              AppSpacing.gap16,
              KycDateField(
                label: 'Au (inclus)',
                value: _last,
                firstDate: _first ?? today,
                lastDate: horizon,
                onChanged: (date) => setState(() => _last = date),
              ),
              AppSpacing.gap16,
              AppTextField(label: 'Note (facultatif)', controller: _note, hint: 'Voyage, usage personnel…', maxLength: 255),
              if (_failure case final failure?) ...[AppSpacing.gap8, FailureMessage(failure.message)],
              AppSpacing.gap16,
              PrimaryButton(label: 'Bloquer ces dates', isLoading: _saving, onPressed: _block),
            ],
          ),
        ),
      ),
    );
  }
}
