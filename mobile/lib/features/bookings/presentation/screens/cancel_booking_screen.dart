import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/models/status_tone.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../../shared/widgets/summary_rows.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_rules.dart';
import '../booking_detail_controller.dart';
import '../widgets/booking_widgets.dart';

/// MFC-05D · Annulation: the refund estimate of `GET /cancellation`, a
/// reason, then the confirmation.
class CancelBookingScreen extends ConsumerWidget {
  const CancelBookingScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final detail = ref.watch(bookingDetailProvider(bookingId));
    final estimate = ref.watch(cancellationEstimateProvider(bookingId));
    final error = detail.error ?? estimate.error;
    return Scaffold(
      appBar: const AppHeader(title: 'Annuler la réservation'),
      backgroundColor: context.colors.surface,
      body: switch ((detail.value, estimate.value)) {
        (final BookingDetail detail?, final CancellationEstimate estimate?) =>
          _CancelForm(booking: detail.booking, estimate: estimate),
        _ when error != null => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(cancellationEstimateProvider(bookingId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _CancelForm extends ConsumerStatefulWidget {
  const _CancelForm({required this.booking, required this.estimate});

  final Booking booking;
  final CancellationEstimate estimate;

  @override
  ConsumerState<_CancelForm> createState() => _CancelFormState();
}

class _CancelFormState extends ConsumerState<_CancelForm> {
  final _message = TextEditingController();
  _ReasonChoice? _reason;
  AppFailure? _failure;
  bool _sending = false;

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  Future<void> _cancel() async {
    // Optional for the renter; the API wants one.
    final choice = _reason ?? _ReasonChoice.unspecified;
    final confirmed = await confirmAction(
      context,
      title: 'Annuler la réservation ?',
      message: 'Cette annulation est définitive.',
      confirmLabel: 'Annuler la réservation',
      isDestructive: true,
    );
    if (!confirmed || !mounted) return;
    setState(() {
      _sending = true;
      _failure = null;
    });
    final failure =
        await ref.read(bookingDetailProvider(widget.booking.id).notifier).cancel(choice.reason, message: choice.messageWith(_message.text));
    if (!mounted) return;
    if (failure == null) {
      showMessage(context, 'Réservation annulée.');
      leaveToBooking(context, widget.booking.id);
      return;
    }
    setState(() {
      _sending = false;
      _failure = failure;
    });
  }

  @override
  Widget build(BuildContext context) {
    final estimate = widget.estimate;
    final booking = widget.booking;
    final isOwner = booking.role == BookingRole.owner;
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.screenMargin,
              AppSpacing.s8,
              AppSpacing.screenMargin,
              AppSpacing.s24,
            ),
            children: [
              _BookingLine(booking),
              AppSpacing.gap20,
              if (!isOwner) ...[
                _Conditions(cancellationConditions(estimate.policy, estimate.hoursBeforeStart)),
                AppSpacing.gap20,
              ],
              if (!estimate.cancellable)
                const FailureMessage('Cette réservation ne peut plus être annulée.')
              else ...[
                _Refund(booking: booking, estimate: estimate),
                AppSpacing.gap20,
                Text(
                  isOwner ? 'Pourquoi annulez-vous ?' : 'Pourquoi annulez-vous ? (facultatif)',
                  style: context.textStyles.labelMedium,
                ),
                AppSpacing.gap8,
                Wrap(
                  spacing: AppSpacing.s8,
                  runSpacing: AppSpacing.s8,
                  children: [
                    for (final choice in _ReasonChoice.forRole(booking.role))
                      SelectableChip(
                        label: choice.label,
                        selected: _reason == choice,
                        onTap: () => setState(() => _reason = choice),
                      ),
                  ],
                ),
                AppSpacing.gap24,
                AppTextField(
                  label: 'Message (facultatif)',
                  controller: _message,
                  maxLines: 3,
                  maxLength: 1000,
                  textCapitalization: TextCapitalization.sentences,
                ),
              ],
              if (_failure case final failure?) ...[AppSpacing.gap16, FailureMessage(failure.message)],
            ],
          ),
        ),
        if (estimate.cancellable)
          ActionBar(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                PrimaryButton(
                  label: 'Garder ma réservation',
                  onPressed: _sending ? null : () => leaveToBooking(context, booking.id),
                ),
                AppSpacing.gap8,
                DangerButton(
                  label: 'Annuler la réservation',
                  isLoading: _sending,
                  onPressed: isOwner && _reason == null ? null : _cancel,
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// A chip of « Pourquoi annulez-vous ? ». « Trop cher » has no code in the
/// API: it goes in the message.
@immutable
class _ReasonChoice {
  const _ReasonChoice(this.reason, this.label, {this.note});

  static const unspecified = _ReasonChoice(CancellationReason.other, '');
  static const _tooExpensive = _ReasonChoice(CancellationReason.other, 'Trop cher', note: 'Trop cher');

  /// « Autre » closes the drawn ones; force majeure comes after.
  static List<_ReasonChoice> forRole(BookingRole role) {
    final reasons = CancellationReason.forRole(role);
    return [
      for (final reason in reasons)
        if (reason != CancellationReason.other && reason != CancellationReason.forceMajeure)
          _ReasonChoice(reason, reason.label),
      if (role != BookingRole.owner) _tooExpensive,
      for (final reason in [CancellationReason.other, CancellationReason.forceMajeure])
        _ReasonChoice(reason, reason.label),
    ];
  }

  final CancellationReason reason;
  final String label;
  final String? note;

  String messageWith(String text) =>
      [?note, text.trim()].where((part) => part.isNotEmpty).join(' : ');

  @override
  bool operator ==(Object other) => other is _ReasonChoice && other.reason == reason && other.label == label;

  @override
  int get hashCode => Object.hash(reason, label);
}

/// « Toyota RAV4 · 24 → 27 oct. », « Départ dans 4 jours »
class _BookingLine extends ConsumerWidget {
  const _BookingLine(this.booking);

  final Booking booking;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final vehicle = booking.vehicle;
    final period = formatCompactPeriod(
      bookingWallClock(booking.startAt, vehicle.timezone),
      bookingWallClock(booking.endAt, vehicle.timezone),
    );
    return Row(
      children: [
        VehicleThumbnail.small(vehicle.mainPhotoUrl),
        AppSpacing.gap12,
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('${vehicle.title} · $period', style: context.textStyles.titleSmall),
              AppSpacing.gap2,
              Text(
                departureLabel(booking.startAt, ref.watch(clockProvider)(), timezone: vehicle.timezone),
                style: context.textStyles.bodySmall,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Conditions extends StatelessWidget {
  const _Conditions(this.conditions);

  final List<CancellationCondition> conditions;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Conditions d’annulation', style: context.textStyles.titleMedium),
          for (final condition in conditions) ...[AppSpacing.gap8, _ConditionCard(condition)],
        ],
      );
}

class _ConditionCard extends StatelessWidget {
  const _ConditionCard(this.condition);

  final CancellationCondition condition;

  @override
  Widget build(BuildContext context) {
    final isCurrent = condition.isCurrent;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
      decoration: BoxDecoration(
        color: isCurrent ? context.tokens.brandSoft : context.tokens.surfaceMuted,
        borderRadius: AppRadii.borderM,
        border: isCurrent
            ? Border.all(color: context.colors.primary, width: AppSizes.currentBorderWidth)
            : null,
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  condition.moment,
                  style: context.textStyles.labelMedium?.copyWith(color: isCurrent ? null : context.tokens.neutral),
                ),
                AppSpacing.gap2,
                Text(
                  condition.outcome,
                  style: context.textStyles.bodySmall?.copyWith(
                    color: isCurrent ? context.colors.onPrimaryContainer : null,
                  ),
                ),
              ],
            ),
          ),
          if (isCurrent) ...[AppSpacing.gap12, const StatusBadge(label: 'Votre cas', tone: StatusTone.success)],
        ],
      ),
    );
  }
}

class _Refund extends StatelessWidget {
  const _Refund({required this.booking, required this.estimate});

  final Booking booking;
  final CancellationEstimate estimate;

  @override
  Widget build(BuildContext context) {
    final isOwner = booking.role == BookingRole.owner;
    final isPaid = booking.payments.paidAmount > 0;
    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (!isPaid)
            Text(
              'Rien n’a encore été payé : aucun remboursement n’est nécessaire.',
              style: context.textStyles.bodyMedium,
            )
          else ...[
            SummaryRow.total(
              isOwner ? 'Remboursé au locataire' : 'Remboursé',
              formatFcfa(estimate.refundTotal),
            ),
            const SizedBox(height: AppSpacing.s10),
            if (estimate.retainedTotal > 0) ...[
              SummaryRow('Location (${estimate.refundPercent}\u00a0%)', formatFcfa(estimate.refundRental)),
              if (estimate.refundServiceFee > 0) SummaryRow('Frais de service', formatFcfa(estimate.refundServiceFee)),
              if (estimate.refundDeposit > 0) SummaryRow('Caution', formatFcfa(estimate.refundDeposit)),
              SummaryRow('Non remboursé', formatFcfa(estimate.retainedTotal)),
              const SizedBox(height: AppSpacing.s10),
            ],
            Text(
              isOwner
                  ? 'Versé par notre partenaire de paiement sous 48\u00a0h.'
                  : 'Versé par notre partenaire de paiement sous 48\u00a0h, sans démarche de votre part.',
              style: context.textStyles.bodySmall,
            ),
          ],
          if (isOwner && estimate.ownerPenaltyAmount > 0) ...[
            AppSpacing.gap8,
            FailureMessage(
              'Une pénalité de ${formatFcfa(estimate.ownerPenaltyAmount)} s’applique à votre annulation.',
            ),
          ],
        ],
      ),
    );
  }
}
