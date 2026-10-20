import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/choice_tile.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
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
  CancellationReason? _reason;
  AppFailure? _failure;
  bool _sending = false;

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  Future<void> _cancel() async {
    final reason = _reason;
    if (reason == null) return;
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
        await ref.read(bookingDetailProvider(widget.booking.id).notifier).cancel(reason, message: _message.text);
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
    final role = widget.booking.role;
    final paid = widget.booking.payments.paidAmount > 0;
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s24),
            children: [
              if (!estimate.cancellable)
                const FailureMessage('Cette réservation ne peut plus être annulée.')
              else
                SectionCard(
                  title: role == BookingRole.owner ? 'Pour le locataire' : 'Ce qui vous est remboursé',
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (!paid)
                        Text('Rien n’a encore été payé : aucun remboursement n’est nécessaire.',
                            style: context.textStyles.bodyMedium)
                      else ...[
                        AmountRow('Location (${estimate.refundPercent} %)', formatFcfa(estimate.refundRental)),
                        if (estimate.refundServiceFee > 0)
                          AmountRow('Frais de service', formatFcfa(estimate.refundServiceFee)),
                        if (estimate.refundDeposit > 0) AmountRow('Caution', formatFcfa(estimate.refundDeposit)),
                        const Divider(),
                        AmountRow('Total remboursé', formatFcfa(estimate.refundTotal), emphasised: true),
                        if (estimate.retainedTotal > 0)
                          AmountRow('Non remboursé', formatFcfa(estimate.retainedTotal)),
                        AppSpacing.gap8,
                        Text(
                          'Le remboursement part sur le compte Mobile Money qui a payé.',
                          style: context.textStyles.bodySmall,
                        ),
                      ],
                      if (role == BookingRole.owner && estimate.ownerPenaltyAmount > 0) ...[
                        AppSpacing.gap8,
                        FailureMessage(
                          'Une pénalité de ${formatFcfa(estimate.ownerPenaltyAmount)} s’applique à votre annulation.',
                        ),
                      ],
                    ],
                  ),
                ),
              AppSpacing.gap16,
              SectionCard(title: 'Politique applicable', child: CancellationPolicyView(policy: estimate.policy)),
              if (estimate.cancellable) ...[
                AppSpacing.gap24,
                Text('Motif', style: context.textStyles.titleMedium),
                AppSpacing.gap8,
                for (final reason in CancellationReason.forRole(role)) ...[
                  ChoiceTile(label: reason.label, selected: _reason == reason, onTap: () => setState(() => _reason = reason)),
                  AppSpacing.gap8,
                ],
                AppSpacing.gap8,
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
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s8),
              child: DangerButton(
                label: 'Annuler la réservation',
                isLoading: _sending,
                onPressed: _reason == null ? null : _cancel,
              ),
            ),
          ),
      ],
    );
  }
}
