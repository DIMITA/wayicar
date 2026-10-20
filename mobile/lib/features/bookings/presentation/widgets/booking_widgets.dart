import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/deadline_countdown.dart';
import '../../../../shared/widgets/network_photo.dart';
import '../../../../shared/widgets/status_badge.dart';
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

/// Rental, options, fees, deposit, total: what the renter pays.
class PriceBreakdown extends StatelessWidget {
  const PriceBreakdown({super.key, required this.price, this.days});

  final BookingPrice price;
  final int? days;

  String _label(PriceLine line) => switch (line.kind) {
        PriceLineKind.rental when days != null => 'Location (${days!} jour${days! > 1 ? 's' : ''})',
        PriceLineKind.deposit => 'Caution (restituée après la location)',
        _ => line.kind.label,
      };

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final line in price.lines) AmountRow(_label(line), formatFcfa(line.amount)),
          const Divider(),
          AmountRow('Total', formatFcfa(price.totalAmount), emphasised: true),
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

/// One booking in « Mes réservations ».
class BookingSummaryCard extends StatelessWidget {
  const BookingSummaryCard({super.key, required this.summary, required this.onTap});

  final BookingSummary summary;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final owner = summary.role == BookingRole.owner;
    final amount = owner ? summary.ownerPayoutAmount ?? summary.totalAmount : summary.totalAmount;
    return Material(
      color: context.colors.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: AppRadii.borderL,
        side: BorderSide(color: context.tokens.divider),
      ),
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(AppSpacing.s12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ClipRRect(
                borderRadius: AppRadii.borderM,
                child: NetworkPhoto(
                  url: summary.mainPhotoUrl,
                  height: AppSizes.vehicleThumbnail,
                  width: AppSizes.vehicleThumbnail,
                ),
              ),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(summary.vehicleTitle, style: context.textStyles.titleSmall),
                    AppSpacing.gap4,
                    BookingStatusBadge(summary.status),
                    AppSpacing.gap4,
                    Text(bookingPeriodLabel(summary.startAt, summary.endAt), style: context.textStyles.bodySmall),
                    if (summaryCountdown(summary) case final countdown?) ...[
                      AppSpacing.gap4,
                      DeadlineCountdown(deadline: countdown.deadline, label: countdown.label),
                    ],
                    Text(
                      owner ? 'Locataire : ${summary.counterpartName}' : 'Propriétaire : ${summary.counterpartName}',
                      style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
                    ),
                    AppSpacing.gap4,
                    Text(
                      owner ? 'Revenu prévu ${formatFcfa(amount)}' : formatFcfa(amount),
                      style: context.textStyles.labelLarge,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
