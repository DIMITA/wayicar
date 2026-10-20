import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/choice_tile.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../search/domain/search_period.dart';
import '../../../search/presentation/catalog_vehicle_controller.dart';
import '../../../search/presentation/widgets/period_picker.dart';
import '../../../vehicles/domain/vehicle_time.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_rules.dart';
import '../booking_detail_controller.dart';
import '../widgets/booking_widgets.dart';

/// Picks a new return date and time on the clock of [timezone] (the vehicle
/// zone); returns the UTC instant, null when cancelled.
typedef ReturnPicker = Future<DateTime?> Function(
  BuildContext context, {
  required DateTime current,
  required DateTime now,
  required String timezone,
});

/// Overridable in widget tests, which cannot drive the native dialogs.
final returnPickerProvider = Provider<ReturnPicker>((ref) => _pickReturn);

Future<DateTime?> _pickReturn(
  BuildContext context, {
  required DateTime current,
  required DateTime now,
  required String timezone,
}) async {
  final local = bookingWallClock(current, timezone);
  final day = await showDatePicker(
    context: context,
    initialDate: local,
    firstDate: dateOnly(local),
    lastDate: dateOnly(bookingWallClock(now, timezone)).add(const Duration(days: searchHorizonDays)),
    helpText: 'Nouvelle date de retour',
    confirmText: 'Valider',
    cancelText: 'Annuler',
  );
  if (day == null || !context.mounted) return null;
  final time = await showTimePicker(
    context: context,
    initialTime: TimeOfDay.fromDateTime(local),
    helpText: 'Heure de retour',
    confirmText: 'Valider',
    cancelText: 'Annuler',
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true),
      child: child!,
    ),
  );
  if (time == null) return null;
  return isKnownTimezone(timezone)
      ? localTimeUtc(day, time.hour, time.minute, timezone)
      : atTimeOfDay(day, hour: time.hour, minute: time.minute).toUtc();
}

/// MFC-05C · Modification et prolongation. The renter may move the dates
/// before departure; afterwards, and for the owner, only the return moves.
class BookingChangeScreen extends ConsumerWidget {
  const BookingChangeScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final detail = ref.watch(bookingDetailProvider(bookingId));
    return Scaffold(
      appBar: const AppHeader(title: 'Modifier la réservation'),
      body: switch (detail) {
        AsyncData(:final value) => _ChangeForm(booking: value.booking),
        AsyncError(:final error) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(bookingDetailProvider(bookingId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _ChangeForm extends ConsumerStatefulWidget {
  const _ChangeForm({required this.booking});

  final Booking booking;

  @override
  ConsumerState<_ChangeForm> createState() => _ChangeFormState();
}

class _ChangeFormState extends ConsumerState<_ChangeForm> {
  final _message = TextEditingController();
  bool _moveDates = false;
  DateTime? _startAt;
  DateTime? _endAt;
  AppFailure? _failure;
  bool _sending = false;

  Booking get _booking => widget.booking;

  bool get _canMoveDates => _booking.role == BookingRole.renter && _booking.status == BookingStatus.confirmed;

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  void _setPeriod(DateTime? startAt, DateTime endAt) {
    _startAt = startAt;
    _endAt = endAt;
  }

  void _setMode({required bool moveDates}) {
    _moveDates = moveDates;
    _startAt = null;
    _endAt = null;
  }

  Future<void> _choose() async {
    if (_moveDates) {
      final current = RentalPeriod(_startAt ?? _booking.startAt, _endAt ?? _booking.endAt);
      final period = await ref.read(periodPickerProvider)(context, initial: current);
      if (period != null) setState(() => _setPeriod(period.startAt, period.endAt));
      return;
    }
    final end = await ref.read(returnPickerProvider)(
      context,
      current: _endAt ?? _booking.endAt,
      now: ref.read(clockProvider)(),
      timezone: _booking.vehicle.timezone,
    );
    if (end == null || !mounted) return;
    if (!end.isAfter(_booking.endAt)) {
      showMessage(
        context,
        'Choisissez un retour après le ${formatDateTime(bookingWallClock(_booking.endAt, _booking.vehicle.timezone))}.',
      );
      return;
    }
    setState(() => _setPeriod(null, end));
  }

  Future<void> _send() async {
    setState(() {
      _sending = true;
      _failure = null;
    });
    final (change, failure) = await ref
        .read(bookingDetailProvider(_booking.id).notifier)
        .requestChange(startAt: _startAt, endAt: _endAt, message: _message.text);
    if (!mounted) return;
    if (change == null) {
      setState(() {
        _sending = false;
        _failure = failure;
      });
      return;
    }
    if (change.status == ChangeStatus.pendingPayment && _booking.role == BookingRole.renter) {
      context.pushReplacement(AppRoutes.bookingPayment(_booking.id, changeId: change.id));
      return;
    }
    showMessage(context, switch (change.status) {
      ChangeStatus.applied => 'Réservation mise à jour.',
      _ => 'Demande envoyée. ${_booking.counterpart.firstName} doit y répondre.',
    });
    leaveToBooking(context, _booking.id);
  }

  @override
  Widget build(BuildContext context) {
    final chosen = _endAt != null;
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s24),
            children: [
              SectionCard(
                title: 'Dates actuelles',
                child: Text(bookingPeriodLabel(_booking.startAt, _booking.endAt, timezone: _booking.vehicle.timezone), style: context.textStyles.bodyMedium),
              ),
              if (_canMoveDates) ...[
                AppSpacing.gap16,
                ChoiceTile(
                  label: 'Prolonger la location',
                  subtitle: 'Seul le retour change.',
                  selected: !_moveDates,
                  onTap: () => setState(() => _setMode(moveDates: false)),
                ),
                AppSpacing.gap8,
                ChoiceTile(
                  label: 'Changer les dates',
                  subtitle: 'Possible jusqu’à 24 h avant le départ.',
                  selected: _moveDates,
                  onTap: () => setState(() => _setMode(moveDates: true)),
                ),
              ],
              AppSpacing.gap16,
              SectionCard(
                title: 'Nouvelles dates',
                trailing: TextButton(onPressed: _choose, child: Text(chosen ? 'Modifier' : 'Choisir')),
                child: Text(
                  chosen
                      ? bookingPeriodLabel(_startAt ?? _booking.startAt, _endAt!, timezone: _booking.vehicle.timezone)
                      : 'Choisissez les nouvelles dates. Le prix est recalculé au tarif en vigueur ; '
                          'un supplément éventuel se paie avant application.',
                  style: chosen ? context.textStyles.labelLarge : context.textStyles.bodyMedium,
                ),
              ),
              AppSpacing.gap16,
              AppTextField(
                label: 'Message à ${_booking.counterpart.firstName} (facultatif)',
                controller: _message,
                maxLines: 3,
                maxLength: 1000,
                textCapitalization: TextCapitalization.sentences,
              ),
              if (_failure case final failure?) ...[AppSpacing.gap16, FailureMessage(failure.message)],
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s8),
            child: PrimaryButton(label: 'Envoyer la demande', isLoading: _sending, onPressed: chosen ? _send : null),
          ),
        ),
      ],
    );
  }
}
