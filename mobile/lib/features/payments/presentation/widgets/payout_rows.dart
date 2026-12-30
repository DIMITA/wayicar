import 'package:flutter/material.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../bookings/domain/booking.dart';
import '../../../bookings/domain/booking_rules.dart';
import '../../domain/payment_codes.dart';
import '../../domain/payment_models.dart';
import '../../domain/payment_operator.dart';
import 'payment_widgets.dart';

String _bookingTitle(BookingSummary booking) => '${booking.vehicle.title} · ${booking.counterpartName}';

String _bookingPeriod(BookingSummary booking) => formatCompactPeriod(
      bookingWallClock(booking.startAt, booking.vehicle.timezone),
      bookingWallClock(booking.endAt, booking.vehicle.timezone),
    );

/// Money of a booking not paid out yet (Figma 20 « À venir »).
class EarningRow extends StatelessWidget {
  const EarningRow({super.key, required this.earning, required this.booking, required this.onTap});

  final Earning earning;

  /// Null while the bookings load, or when too old.
  final BookingSummary? booking;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final booking = this.booking;
    final (badge, tone) = earningBadge(earning.wait);
    final wait = earningWaitLabel(earning.wait);
    return _MoneyRow(
      title: booking == null ? 'Réservation ${earning.reference}' : _bookingTitle(booking),
      detail: booking == null ? wait : '${_bookingPeriod(booking)} · $wait',
      amount: earning.balance,
      badge: StatusBadge(label: badge, tone: tone),
      onTap: onTap,
    );
  }
}

/// A payout, with what to do when it is held or failed.
class PayoutRow extends StatelessWidget {
  const PayoutRow({super.key, required this.payout, required this.operators, required this.booking, required this.onTap});

  final Payout payout;
  final List<PaymentOperator> operators;

  /// The booking, when the payout covers a single one that is known.
  final BookingSummary? booking;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final booking = this.booking;
    final sentOn = formatShortDay((payout.completedAt ?? payout.createdAt).toLocal());
    final target = '${operatorLabel(payout.operator, operators)}, $sentOn';
    return _MoneyRow(
      title: booking == null ? coveredBookingsLabel(payout.items.length) : _bookingTitle(booking),
      detail: booking == null ? target : '${_bookingPeriod(booking)} · $target',
      amount: payout.amount,
      badge: StatusBadge(label: payout.status.label, tone: payout.status.tone),
      onTap: onTap,
      notes: [
        if (payout.status == PayoutStatus.held)
          for (final blocker in payout.blockers) BlockerNote(blocker),
        if (payout.status == PayoutStatus.failed)
          FailureMessage(
            '${payout.failureReason ?? 'Le versement n’a pas abouti.'} '
            'Vérifiez vos coordonnées de versement : un nouvel essai part après leur modification.',
          ),
      ],
    );
  }
}

class _MoneyRow extends StatelessWidget {
  const _MoneyRow({
    required this.title,
    required this.detail,
    required this.amount,
    required this.badge,
    required this.onTap,
    this.notes = const [],
  });

  static const _maxAmountShare = 0.5;

  final String title;
  final String detail;
  final int amount;
  final Widget badge;
  final VoidCallback onTap;
  final List<Widget> notes;

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              LayoutBuilder(
                builder: (context, constraints) => Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(title, style: context.textStyles.labelMedium),
                          AppSpacing.gap2,
                          Text(detail, style: context.textStyles.bodySmall),
                        ],
                      ),
                    ),
                    AppSpacing.gap12,
                    ConstrainedBox(
                      constraints: BoxConstraints(maxWidth: constraints.maxWidth * _maxAmountShare),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          FittedBox(
                            fit: BoxFit.scaleDown,
                            child: Text(
                              amount < 0 ? formatFcfa(amount) : '+${formatFcfa(amount)}',
                              style: context.textStyles.labelMedium,
                            ),
                          ),
                          AppSpacing.gap4,
                          badge,
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              for (final note in notes) ...[AppSpacing.gap8, note],
            ],
          ),
        ),
      );
}
