import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../../shared/widgets/summary_rows.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_rules.dart';

/// Back to the booking: the previous screen, or its detail when the step
/// was opened directly (notification, link).
void leaveToBooking(BuildContext context, String bookingId) {
  if (context.canPop()) {
    context.pop();
  } else {
    context.go(AppRoutes.booking(bookingId));
  }
}

class BookingStatusBadge extends StatelessWidget {
  const BookingStatusBadge(this.status, {super.key});

  final BookingStatus status;

  @override
  Widget build(BuildContext context) => StatusBadge(label: status.label, tone: status.tone);
}

/// « Détail du prix » (Figma 08): what the renter pays.
class PriceBreakdown extends StatelessWidget {
  const PriceBreakdown({super.key, required this.price, this.days, this.dailyPrice, this.totalLabel = 'Total'});

  final BookingPrice price;
  final int? days;

  /// Shown as « 35 000 FCFA × 3 jours » when every day costs the same.
  final int? dailyPrice;
  final String totalLabel;

  String _label(PriceLine line) {
    final days = this.days;
    return switch (line.kind) {
      PriceLineKind.rental when days != null =>
        dailyPrice == null ? 'Location (${_days(days)})' : '${formatFcfa(dailyPrice!)} × ${_days(days)}',
      PriceLineKind.deposit => 'Caution (restituée après la location)',
      _ => line.kind.label,
    };
  }

  static String _days(int days) => '$days jour${days > 1 ? 's' : ''}';

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final line in price.lines) ...[
            SummaryRow(_label(line), formatFcfa(line.amount)),
            const SizedBox(height: AppSpacing.s10),
          ],
          const Divider(),
          const SizedBox(height: AppSpacing.s10),
          SummaryRow.total(totalLabel, formatFcfa(price.totalAmount)),
        ],
      );
}

class CancellationPolicyView extends StatelessWidget {
  const CancellationPolicyView({super.key, required this.policy});

  final CancellationPolicy policy;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text('Politique ${cancellationPolicyLabel(policy.policy).toLowerCase()}', style: context.textStyles.labelLarge),
          AppSpacing.gap8,
          for (final tier in policy.tiers) ...[
            Text(tierLabel(tier), style: context.textStyles.bodyMedium),
            AppSpacing.gap4,
          ],
          Text(policyFooter(policy), style: context.textStyles.bodySmall),
        ],
      );
}
