import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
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

/// « Il reste 1 h 45 min », refreshed every second, « Délai dépassé » after.
class DeadlineCountdown extends ConsumerStatefulWidget {
  const DeadlineCountdown({super.key, required this.deadline, this.label = 'Temps restant'});

  final DateTime deadline;
  final String label;

  @override
  ConsumerState<DeadlineCountdown> createState() => _DeadlineCountdownState();
}

class _DeadlineCountdownState extends ConsumerState<DeadlineCountdown> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() {});
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final remaining = widget.deadline.difference(ref.read(clockProvider)());
    final over = remaining <= Duration.zero;
    if (over) _timer?.cancel();
    final color = over ? context.tokens.danger : context.tokens.warning;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s8),
      decoration: BoxDecoration(
        color: over ? context.tokens.dangerSoft : context.tokens.warningSoft,
        borderRadius: AppRadii.borderM,
      ),
      child: Row(
        children: [
          AppIcon(AppIcons.clock, size: AppSizes.iconM, color: color),
          AppSpacing.gap8,
          Expanded(
            child: Text(
              over ? expiredDeadlineLabel : '${widget.label} : ${formatRemaining(remaining)}',
              style: context.textStyles.labelLarge?.copyWith(color: color),
            ),
          ),
        ],
      ),
    );
  }
}

class BookingStatusBadge extends StatelessWidget {
  const BookingStatusBadge(this.status, {super.key});

  final BookingStatus status;

  @override
  Widget build(BuildContext context) => StatusBadge(label: status.label, tone: status.tone);
}

/// A label and its value on one line; the value is emphasised for totals.
class AmountRow extends StatelessWidget {
  const AmountRow(this.label, this.value, {super.key, this.emphasised = false});

  final String label;
  final String value;
  final bool emphasised;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.s4),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Text(label, style: emphasised ? context.textStyles.labelLarge : context.textStyles.bodyMedium),
            ),
            AppSpacing.gap12,
            Flexible(
              child: Text(
                value,
                textAlign: TextAlign.end,
                style: emphasised ? context.tokens.price : context.textStyles.bodyMedium,
              ),
            ),
          ],
        ),
      );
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

/// Shown above data read from the offline copy.
class OfflineCopyNote extends StatelessWidget {
  const OfflineCopyNote({super.key, required this.savedAt});

  final DateTime savedAt;

  @override
  Widget build(BuildContext context) => InfoNote(
        'Données enregistrées le ${formatDateTime(savedAt.toLocal())}. '
        'Elles seront mises à jour au retour du réseau.',
      );
}

/// « 2 nov. 2026 à 09h00 → 4 nov. 2026 à 09h00 » (phone time).
String bookingPeriodLabel(DateTime startAt, DateTime endAt) =>
    '${formatDateTime(startAt.toLocal())} → ${formatDateTime(endAt.toLocal())}';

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

/// A choice in a list: a check circle and a label (no Radio deprecations,
/// same look everywhere).
class ChoiceTile extends StatelessWidget {
  const ChoiceTile({super.key, required this.label, required this.selected, required this.onTap, this.subtitle});

  final String label;
  final String? subtitle;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    return Semantics(
      selected: selected,
      button: true,
      child: Material(
        color: selected ? context.tokens.brandSoft : colors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderM,
          side: BorderSide(color: selected ? colors.primary : context.tokens.divider),
        ),
        child: InkWell(
          customBorder: const RoundedRectangleBorder(borderRadius: AppRadii.borderM),
          onTap: onTap,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: AppSizes.minTouchTarget),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s8),
              child: Row(
                children: [
                  Icon(
                    selected ? Icons.check_circle : Icons.radio_button_unchecked,
                    size: AppSizes.iconM,
                    color: selected ? colors.primary : context.tokens.iconMuted,
                  ),
                  AppSpacing.gap12,
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(label, style: context.textStyles.labelLarge),
                        if (subtitle != null) Text(subtitle!, style: context.textStyles.bodySmall),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
