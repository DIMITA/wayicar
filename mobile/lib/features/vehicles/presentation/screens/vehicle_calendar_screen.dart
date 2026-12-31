import 'package:flutter/cupertino.dart' show CupertinoSwitch;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/outlined_card.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/summary_rows.dart';
import '../../../bookings/domain/booking.dart';
import '../../../bookings/domain/booking_codes.dart';
import '../../../bookings/presentation/owner_bookings_provider.dart';
import '../../domain/field_errors.dart';
import '../../domain/vehicle.dart';
import '../../domain/vehicle_calendar.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_form.dart';
import '../../domain/vehicle_time.dart';
import '../my_vehicles_controller.dart';
import '../vehicle_calendar_controller.dart';
import '../vehicle_catalog_controller.dart';
import '../vehicle_controller.dart';
import '../widgets/block_dates_sheet.dart';
import '../widgets/calendar_entry_card.dart';
import '../widgets/month_calendar.dart';
import '../widgets/price_rule_sheet.dart';
import '../widgets/vehicle_form_fields.dart';

/// Figma 19 · Calendrier et prix (ECR-11, MFC-03D). Days are local days of
/// the vehicle's zone.
class VehicleCalendarScreen extends ConsumerStatefulWidget {
  const VehicleCalendarScreen({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  ConsumerState<VehicleCalendarScreen> createState() => _VehicleCalendarScreenState();
}

class _VehicleCalendarScreenState extends ConsumerState<VehicleCalendarScreen> {
  /// What the owner changed and did not save yet.
  final _changes = <String, String>{};
  bool? _instantBooking;
  Map<String, String> _errors = const {};
  bool _saving = false;

  String get _id => widget.vehicleId;

  Future<void> _openDay({DateTime? day}) async {
    final action = await showModalBottomSheet<DayAction>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => BlockDatesSheet(vehicleId: _id, initialDay: day),
    );
    if (!mounted) return;
    switch (action) {
      case DayAction.blocked:
        showMessage(context, 'Dates bloquées.');
      case DayAction.specialPrice:
        if (await showPriceRuleSheet(context, _id, day: day) && mounted) showMessage(context, 'Prix spécial enregistré.');
      case null:
    }
  }

  Future<void> _unblock(CalendarEntry entry) async {
    final confirmed = await confirmAction(
      context,
      title: 'Lever ce blocage ?',
      message: 'Le véhicule redeviendra réservable sur cette période.',
      confirmLabel: 'Lever le blocage',
    );
    if (!confirmed) return;
    final failure = await ref.read(vehicleCalendarProvider(_id).notifier).unblock(entry.id);
    if (mounted) showMessage(context, failure?.message ?? 'Blocage levé.');
  }

  Future<void> _changeVehicle(List<VehicleSummary> vehicles) async {
    final chosen = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (context) => SafeArea(
        child: ListView(
          shrinkWrap: true,
          children: [
            for (final vehicle in vehicles)
              ListTile(
                leading: VehicleThumbnail.chat(vehicle.mainPhotoUrl),
                title: Text(vehicle.title),
                selected: vehicle.id == _id,
                onTap: () => Navigator.of(context).pop(vehicle.id),
              ),
          ],
        ),
      ),
    );
    if (chosen != null && chosen != _id && mounted) context.pushReplacement(AppRoutes.vehicleCalendar(chosen));
  }

  Future<void> _save(Vehicle vehicle) async {
    final instantBooking = _instantBooking;
    if (_changes.isEmpty && instantBooking == null) return showMessage(context, 'Aucune modification à enregistrer.');
    setState(() {
      _saving = true;
      _errors = const {};
    });
    final controller = ref.read(vehicleProvider(_id).notifier);
    var failure = _changes.isEmpty
        ? null
        : await controller.saveSection(
            VehicleSection.pricing,
            VehicleForm.fromVehicle(vehicle).withValues(_changes),
          );
    if (failure == null) {
      _changes.clear();
      if (instantBooking != null) failure = await controller.setInstantBooking(enabled: instantBooking);
      if (failure == null) _instantBooking = null;
    }
    if (!mounted) return;
    final saved = failure;
    setState(() {
      _saving = false;
      if (saved is FieldErrors) _errors = saved.fields;
    });
    // The deposit is not on this screen: say what blocks the save.
    final hidden = saved is FieldErrors ? saved.fields[VehicleFields.depositAmount] : null;
    showMessage(context, hidden ?? saved?.message ?? 'Calendrier et prix enregistrés.');
  }

  @override
  Widget build(BuildContext context) {
    final vehicle = ref.watch(vehicleProvider(_id)).value;
    final vehicles = ref.watch(myVehiclesProvider).value ?? const <VehicleSummary>[];
    final canEdit = vehicle?.status.canEdit ?? false;
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: AppHeader(title: 'Calendrier et prix', backgroundColor: context.tokens.surfaceMuted),
      body: Column(
        children: [
          Expanded(
            child: RefreshIndicator(
              onRefresh: ref.read(vehicleCalendarProvider(_id).notifier).load,
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.screenMargin,
                  AppSpacing.s8,
                  AppSpacing.screenMargin,
                  AppSpacing.s24,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (vehicle != null) ...[
                      _VehiclePicker(
                        vehicle: vehicle,
                        onTap: vehicles.length > 1 ? () => _changeVehicle(vehicles) : null,
                      ),
                      AppSpacing.gap16,
                    ],
                    _CalendarCard(vehicleId: _id, onFreeDay: (day) => _openDay(day: day)),
                    if (vehicle != null) ...[
                      AppSpacing.gap16,
                      _PriceCard(
                        // Starts again when the server answers other prices.
                        key: ValueKey((vehicle.pricing.dailyPrice, vehicle.pricing.weeklyDiscountPercent)),
                        vehicle: vehicle,
                        errors: _errors,
                        enabled: canEdit,
                        onChanged: (field, value) => _changes[field] = value,
                      ),
                      AppSpacing.gap16,
                      _OptionsCard(
                        instantBooking: _instantBooking ?? vehicle.instantBooking,
                        onInstantBooking: canEdit ? (value) => setState(() => _instantBooking = value) : null,
                      ),
                    ],
                    AppSpacing.gap24,
                    _MonthEntries(
                      vehicleId: _id,
                      onBlock: _openDay,
                      onUnblock: _unblock,
                      onOpenMaintenance: () => context.push(AppRoutes.vehicleMaintenance(_id)),
                    ),
                  ],
                ),
              ),
            ),
          ),
          if (vehicle != null)
            ActionBar(
              child: PrimaryButton(
                label: 'Enregistrer',
                isLoading: _saving,
                onPressed: canEdit ? () => _save(vehicle) : null,
              ),
            ),
        ],
      ),
    );
  }
}

class _VehiclePicker extends StatelessWidget {
  const _VehiclePicker({required this.vehicle, required this.onTap});

  final Vehicle vehicle;

  /// Null with a single vehicle.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => OutlinedCard(
        onTap: onTap,
        padding: const EdgeInsets.fromLTRB(AppSpacing.s8, AppSpacing.s8, AppSpacing.s12, AppSpacing.s8),
        child: Row(
          children: [
            VehicleThumbnail.chat(vehicle.mainPhotoUrl),
            AppSpacing.gap12,
            Expanded(child: Text(vehicle.title, style: context.textStyles.labelMedium)),
            if (onTap != null) ...[
              AppSpacing.gap12,
              AppIcon(AppIcons.chevronDown, color: context.tokens.textMuted),
            ],
          ],
        ),
      );
}

class _CalendarCard extends ConsumerWidget {
  const _CalendarCard({required this.vehicleId, required this.onFreeDay});

  final String vehicleId;
  final ValueChanged<DateTime> onFreeDay;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(vehicleCalendarProvider(vehicleId));
    final controller = ref.read(vehicleCalendarProvider(vehicleId).notifier);
    final requested = [
      for (final booking in ref.watch(ownerBookingsProvider).value?.items ?? const <BookingSummary>[])
        if (booking.vehicle.id == vehicleId && booking.status == BookingStatus.pendingOwner)
          Period(booking.startAt, booking.endAt),
    ];
    return OutlinedCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          MonthCalendar(
            year: state.year,
            month: state.month,
            today: controller.today,
            days: dayStates(
              entries: state.calendar.value?.entries ?? const [],
              requested: requested,
              year: state.year,
              month: state.month,
              timezone: state.timezone,
            ),
            onPrevious: controller.canGoBack ? () => controller.showMonth(-1) : null,
            onNext: controller.canGoForward ? () => controller.showMonth(1) : null,
            onFreeDay: onFreeDay,
          ),
          AppSpacing.gap12,
          Text(
            'Touchez un jour pour le bloquer ou fixer un prix spécial.',
            style: context.textStyles.bodySmall,
          ),
          if (state.calendar case AsyncError(:final error)) ...[
            AppSpacing.gap12,
            FailureMessage(error is AppFailure ? error.message : AppFailure.unknownMessage),
          ],
        ],
      ),
    );
  }
}

/// The labels of its two fields are under the fold of the Figma export: the
/// daily price and the weekly discount of the API are used (D-091).
class _PriceCard extends ConsumerStatefulWidget {
  const _PriceCard({
    super.key,
    required this.vehicle,
    required this.errors,
    required this.enabled,
    required this.onChanged,
  });

  final Vehicle vehicle;
  final Map<String, String> errors;
  final bool enabled;
  final void Function(String field, String value) onChanged;

  @override
  ConsumerState<_PriceCard> createState() => _PriceCardState();
}

class _PriceCardState extends ConsumerState<_PriceCard> {
  late final _daily = TextEditingController(text: widget.vehicle.pricing.dailyPrice?.toString());
  late final _weekly = TextEditingController(text: widget.vehicle.pricing.weeklyDiscountPercent.toString());

  @override
  void dispose() {
    _daily.dispose();
    _weekly.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final limits = ref.watch(catalogOrFallbackProvider).limits;
    return OutlinedCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Prix', style: context.textStyles.titleMedium),
          AppSpacing.gap12,
          AppTextField(
            label: 'Prix par jour',
            controller: _daily,
            enabled: widget.enabled,
            keyboardType: TextInputType.number,
            helperText: 'Entre ${formatFcfa(limits.minDailyPrice)} et ${formatFcfa(limits.maxDailyPrice)}. '
                'Les réservations confirmées gardent leur prix.',
            errorText: widget.errors[VehicleFields.dailyPrice],
            suffix: const FieldUnit('FCFA'),
            onChanged: (value) => widget.onChanged(VehicleFields.dailyPrice, value),
          ),
          AppSpacing.gap12,
          AppTextField(
            label: 'Réduction dès ${limits.weeklyDiscountMinDays} jours',
            controller: _weekly,
            enabled: widget.enabled,
            keyboardType: TextInputType.number,
            errorText: widget.errors[VehicleFields.weeklyDiscountPercent],
            suffix: const FieldUnit('%'),
            onChanged: (value) => widget.onChanged(VehicleFields.weeklyDiscountPercent, value),
          ),
        ],
      ),
    );
  }
}

class _OptionsCard extends StatelessWidget {
  const _OptionsCard({required this.instantBooking, required this.onInstantBooking});

  final bool instantBooking;
  final ValueChanged<bool>? onInstantBooking;

  @override
  Widget build(BuildContext context) => OutlinedCard(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16),
        child: Column(
          children: [
            _OptionRow(
              title: 'Réservation instantanée',
              detail: 'Les conducteurs vérifiés réservent sans attendre votre accord.',
              value: instantBooking,
              onChanged: onInstantBooking,
            ),
            const Divider(),
            _OptionRow(
              title: 'Avec chauffeur',
              detail: 'Vous conduisez le locataire. Supplément fixé par vous.',
              value: false,
              onChanged: (_) => showComingSoon(context),
            ),
          ],
        ),
      );
}

class _OptionRow extends StatelessWidget {
  const _OptionRow({required this.title, required this.detail, required this.value, required this.onChanged});

  final String title;
  final String detail;
  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) => MergeSemantics(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: AppSpacing.s12),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: context.textStyles.titleSmall),
                    AppSpacing.gap2,
                    Text(detail, style: context.textStyles.bodySmall),
                  ],
                ),
              ),
              AppSpacing.gap12,
              CupertinoSwitch(
                value: value,
                activeTrackColor: context.colors.primary,
                onChanged: onChanged,
              ),
            ],
          ),
        ),
      );
}

/// Not drawn in Figma: why the vehicle cannot be booked, several days blocked
/// at once, and the list of what fills the month.
class _MonthEntries extends ConsumerWidget {
  const _MonthEntries({
    required this.vehicleId,
    required this.onBlock,
    required this.onUnblock,
    required this.onOpenMaintenance,
  });

  final String vehicleId;
  final VoidCallback onBlock;
  final ValueChanged<CalendarEntry> onUnblock;
  final VoidCallback onOpenMaintenance;

  static const _shownInCalendar = {'BOOKED', 'BLOCKED', 'MAINTENANCE'};

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(vehicleCalendarProvider(vehicleId));
    final calendar = state.calendar.value;
    final window = monthWindow(state.year, state.month, state.timezone);
    final entries = (calendar?.entries ?? const <CalendarEntry>[])
        .where((entry) => entry.period.overlaps(window.startAt, window.endAt!));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final reason in calendar?.unavailableReasons ?? const <String>[])
          if (!_shownInCalendar.contains(reason)) ...[
            InfoNote('Non réservable : ${unavailableReasonLabel(reason)}'),
            AppSpacing.gap8,
          ],
        SecondaryButton(label: 'Bloquer plusieurs jours', onPressed: onBlock),
        if (entries.isNotEmpty) ...[AppSpacing.gap24, const SectionLabel('Ce mois-ci')],
        for (final entry in entries) ...[
          CalendarEntryCard(
            entry: entry,
            timezone: state.timezone,
            onUnblock: () => onUnblock(entry),
            onOpenMaintenance: onOpenMaintenance,
          ),
          AppSpacing.gap12,
        ],
      ],
    );
  }
}
