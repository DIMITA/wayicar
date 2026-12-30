import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/models/status_tone.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/icon_field.dart';
import '../../../../shared/widgets/labelled_field.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../../shared/widgets/time_picker.dart';
import '../../../../shared/widgets/tone_note.dart';
import '../../../search/domain/search_period.dart';
import '../../../search/presentation/catalog_vehicle_controller.dart';
import '../../../search/presentation/widgets/period_picker.dart';
import '../../../vehicles/domain/vehicle_time.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_rules.dart';
import '../../domain/extension_texts.dart';
import '../booking_detail_controller.dart';
import '../extension_providers.dart';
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
  final time = await pickTimeOfDay(context, initial: TimeOfDay.fromDateTime(local), help: 'Heure de retour');
  if (time == null) return null;
  return isKnownTimezone(timezone)
      ? localTimeUtc(day, time.hour, time.minute, timezone)
      : atTimeOfDay(day, hour: time.hour, minute: time.minute).toUtc();
}

/// Figma 24 · Prolonger la location (MFC-05C). The renter may move the dates
/// before departure; afterwards, and for the owner, only the return moves.
class BookingChangeScreen extends ConsumerWidget {
  const BookingChangeScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) => switch (ref.watch(bookingDetailProvider(bookingId))) {
        AsyncValue(value: BookingDetail(:final booking)) => _ChangeForm(booking: booking),
        AsyncValue(:final error?) => Scaffold(
            appBar: const AppHeader(title: _title),
            body: ErrorView(
              message: error is AppFailure ? error.message : AppFailure.unknownMessage,
              onRetry: () => ref.invalidate(bookingDetailProvider(bookingId)),
            ),
          ),
        _ => const Scaffold(appBar: AppHeader(title: _title), body: LoadingView()),
      };
}

const _title = 'Prolonger la location';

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
  void initState() {
    super.initState();
    _endAt = _extendedBy(1);
  }

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  DateTime _extendedBy(int days) => _booking.endAt.add(Duration(days: days));

  void _setPeriod(DateTime? startAt, DateTime endAt) {
    _startAt = startAt;
    _endAt = endAt;
  }

  void _setMode({required bool moveDates}) {
    _moveDates = moveDates;
    _startAt = null;
    _endAt = moveDates ? null : _extendedBy(1);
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
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: context.colors.surface,
        appBar: AppHeader(
          title: _moveDates ? 'Changer les dates' : _title,
          backgroundColor: context.colors.surface,
        ),
        body: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.screenMargin,
                  AppSpacing.s8,
                  AppSpacing.screenMargin,
                  AppSpacing.s24,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    ..._moveDates ? _periodFields() : _extensionFields(),
                    AppSpacing.gap20,
                    AppTextField(
                      label: 'Message à ${_booking.counterpart.firstName} (facultatif)',
                      controller: _message,
                      maxLines: 3,
                      maxLength: 1000,
                      textCapitalization: TextCapitalization.sentences,
                    ),
                    if (_canMoveDates) ...[
                      AppSpacing.gap8,
                      GhostButton(
                        label: _moveDates ? 'Prolonger seulement' : 'Changer aussi le départ',
                        onPressed: () => setState(() => _setMode(moveDates: !_moveDates)),
                      ),
                    ],
                    if (_failure case final failure?) ...[AppSpacing.gap16, FailureMessage(failure.message)],
                  ],
                ),
              ),
            ),
            ActionBar(
              child: PrimaryButton(
                label: _moveDates ? 'Envoyer la demande' : 'Demander la prolongation',
                isLoading: _sending,
                onPressed: _endAt == null ? null : _send,
              ),
            ),
          ],
        ),
      );

  List<Widget> _extensionFields() {
    final endAt = _endAt!;
    final isRenter = _booking.role == BookingRole.renter;
    return [
      _CurrentReturn(_booking),
      AppSpacing.gap20,
      Text('Nouveau retour', style: context.textStyles.titleMedium),
      AppSpacing.gap12,
      Wrap(
        spacing: AppSpacing.s8,
        runSpacing: AppSpacing.s8,
        children: [
          for (final days in const [1, 2, 3])
            SelectableChip(
              label: '+$days\u00a0jour${days > 1 ? 's' : ''}',
              selected: endAt == _extendedBy(days),
              onTap: () => setState(() => _endAt = _extendedBy(days)),
            ),
          SelectableChip(
            label: 'Autre date',
            selected: !const [1, 2, 3].any((days) => endAt == _extendedBy(days)),
            onTap: _choose,
          ),
        ],
      ),
      AppSpacing.gap12,
      _ReturnField(endAt: bookingWallClock(endAt, _booking.vehicle.timezone), onTap: _choose),
      _AvailabilityNote(booking: _booking, endAt: endAt),
      if (isRenter) _ExtensionPrice(booking: _booking, endAt: endAt),
    ];
  }

  /// Not drawn in Figma: the departure moves too.
  List<Widget> _periodFields() {
    final endAt = _endAt;
    final timezone = _booking.vehicle.timezone;
    return [
      SectionCard(
        title: 'Dates actuelles',
        child: Text(
          bookingPeriodLabel(_booking.startAt, _booking.endAt, timezone: timezone),
          style: context.textStyles.bodyMedium,
        ),
      ),
      AppSpacing.gap20,
      SectionCard(
        title: 'Nouvelles dates',
        trailing: TextButton(onPressed: _choose, child: Text(endAt == null ? 'Choisir' : 'Modifier')),
        child: Text(
          endAt == null
              ? 'Possible jusqu’à 24\u00a0h avant le départ. Le prix est recalculé au tarif en vigueur ; '
                  'un supplément éventuel se paie avant application.'
              : bookingPeriodLabel(_startAt ?? _booking.startAt, endAt, timezone: timezone),
          style: endAt == null ? context.textStyles.bodyMedium : context.textStyles.labelLarge,
        ),
      ),
    ];
  }
}

class _CurrentReturn extends StatelessWidget {
  const _CurrentReturn(this.booking);

  final Booking booking;

  @override
  Widget build(BuildContext context) => Container(
        padding: AppSpacing.screenPadding,
        decoration: BoxDecoration(color: context.tokens.surfaceMuted, borderRadius: AppRadii.borderL),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Retour actuel', style: context.textStyles.bodySmall),
            AppSpacing.gap2,
            Text(
              formatWeekdayTime(bookingWallClock(booking.endAt, booking.vehicle.timezone)),
              style: context.textStyles.titleSmall,
            ),
          ],
        ),
      );
}

class _ReturnField extends StatelessWidget {
  const _ReturnField({required this.endAt, required this.onTap});

  /// Wall clock of the vehicle.
  final DateTime endAt;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => LabelledField(
        label: 'Date et heure de retour',
        child: Semantics(
          button: true,
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: onTap,
            child: InputDecorator(
              decoration: iconFieldDecoration(context, AppIcons.calendar),
              child: Text(formatWeekdayTime(endAt), style: context.textStyles.bodyLarge),
            ),
          ),
        ),
      );
}

/// Absent while the calendar is unknown: the API checks again.
class _AvailabilityNote extends ConsumerWidget {
  const _AvailabilityNote({required this.booking, required this.endAt});

  final Booking booking;
  final DateTime endAt;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final nextBusy = ref.watch(nextBusyProvider((vehicleId: booking.vehicle.id, from: booking.endAt)));
    if (!nextBusy.hasValue) return const SizedBox.shrink();
    final availability = ExtensionAvailability.of(
      endAt: endAt,
      nextBusy: nextBusy.value,
      timezone: booking.vehicle.timezone,
    );
    return Padding(
      padding: const EdgeInsets.only(top: AppSpacing.s20),
      child: ToneNote(
        availability.text,
        icon: availability.isFree ? AppIcons.check : AppIcons.alerte,
        tone: availability.isFree ? StatusTone.success : StatusTone.warning,
      ),
    );
  }
}

class _ExtensionPrice extends ConsumerWidget {
  const _ExtensionPrice({required this.booking, required this.endAt});

  final Booking booking;
  final DateTime endAt;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final key = (vehicleId: booking.vehicle.id, from: booking.endAt, to: endAt);
    final quote = ref.watch(extensionQuoteProvider(key)).value;
    final owner = booking.owner.firstName;
    final hours = quote?.ownerResponseHours ?? 0;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (quote != null) ...[
          AppSpacing.gap20,
          SectionCard(
            child: PriceBreakdown(
              // The deposit is already held.
              price: quote.price.withoutDeposit(),
              days: quote.days,
              dailyPrice: quote.uniformDailyPrice,
              totalLabel: 'À payer après accord',
            ),
          ),
        ],
        AppSpacing.gap20,
        ToneNote(
          hours > 0
              ? '$owner a $hours\u00a0h pour accepter. Vous payez ensuite, par Mobile Money.'
              : '$owner doit accepter. Vous payez ensuite, par Mobile Money.',
          icon: AppIcons.info,
          tone: StatusTone.info,
        ),
      ],
    );
  }
}
