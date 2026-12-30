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
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/summary_rows.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_summary_texts.dart';
import 'booking_widgets.dart';

/// A booking of « Mes réservations » (Figma 12, 12b, 12c).
class BookingSummaryCard extends ConsumerWidget {
  const BookingSummaryCard({super.key, required this.summary, required this.onTap});

  final BookingSummary summary;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final facts = summaryFacts(summary, ref.watch(clockProvider)());
    final actions = _actions(context);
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
          // Strokes count in the width in Figma.
          padding: const EdgeInsets.all(AppSpacing.s16 + AppSizes.borderWidth),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _Header(summary: summary, showChevron: !_isUpcoming),
              AppSpacing.gap12,
              const Divider(),
              for (final fact in facts) ...[AppSpacing.gap12, _FactRow(fact)],
              if (actions.isNotEmpty) AppSpacing.gap12,
              for (final (index, action) in actions.indexed) ...[if (index > 0) AppSpacing.gap8, action],
            ],
          ),
        ),
      ),
    );
  }

  bool get _isUpcoming => BookingStatusGroup.upcoming.statuses.contains(summary.status);

  /// The screens behind check again what is allowed, and say why it is not.
  List<Widget> _actions(BuildContext context) => switch (summary.status) {
        BookingStatus.pendingPayment when summary.role == BookingRole.renter => [
            PrimaryButton(
              compact: true,
              label: 'Payer ${formatFcfa(summary.totalAmount)}',
              onPressed: () => context.push(AppRoutes.bookingPayment(summary.id)),
            ),
          ],
        BookingStatus.confirmed => [
            PrimaryButton(
              compact: true,
              label: 'État des lieux de départ',
              onPressed: () => context.push(AppRoutes.bookingInspection(summary.id, 'check-in')),
            ),
            SecondaryButton(
              compact: true,
              label: 'Écrire à ${summary.counterpartName}',
              onPressed: () => context.push(AppRoutes.conversation(summary.id)),
            ),
            DangerLink(
              label: 'Annuler la réservation',
              onPressed: () => context.push(AppRoutes.bookingCancel(summary.id)),
            ),
          ],
        _ => const [],
      };
}

class _Header extends StatelessWidget {
  const _Header({required this.summary, required this.showChevron});

  final BookingSummary summary;
  final bool showChevron;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          VehicleThumbnail.medium(summary.vehicle.mainPhotoUrl),
          AppSpacing.gap12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                BookingStatusBadge(summary.status),
                AppSpacing.gap4,
                Text(summary.vehicle.titleWithYear, style: context.textStyles.titleSmall),
                AppSpacing.gap4,
                Text(summaryPeriod(summary), style: context.textStyles.bodySmall),
              ],
            ),
          ),
          if (showChevron) ...[
            AppSpacing.gap12,
            AppIcon(AppIcons.chevronRight, color: context.tokens.iconMuted),
          ],
        ],
      );
}

class _FactRow extends StatelessWidget {
  const _FactRow(this.fact);

  final SummaryFact fact;

  @override
  Widget build(BuildContext context) {
    final color = fact.isWarning ? context.tokens.warning : context.tokens.neutral;
    return Row(
      children: [
        AppIcon(
          switch (fact.kind) {
            SummaryFactKind.place => AppIcons.mapPin,
            SummaryFactKind.reference => AppIcons.cle,
            SummaryFactKind.deadline => AppIcons.clock,
            SummaryFactKind.warning => AppIcons.alerte,
            SummaryFactKind.information => AppIcons.info,
            SummaryFactKind.income => AppIcons.wallet,
          },
          size: AppSizes.iconLine,
          color: switch (fact.kind) {
            SummaryFactKind.place || SummaryFactKind.reference => context.tokens.textMuted,
            _ => color,
          },
        ),
        AppSpacing.gap8,
        Expanded(child: Text(fact.text, style: context.textStyles.bodyMedium?.copyWith(color: color))),
      ],
    );
  }
}

/// Where a booking of the list opens: its own screen when Figma draws one.
String summaryDestination(BookingSummary summary) => switch (summary.status) {
      _ when summary.role != BookingRole.renter => AppRoutes.booking(summary.id),
      BookingStatus.inProgress => AppRoutes.bookingRental(summary.id),
      BookingStatus.cancelled when summary.cancelledBy == BookingRole.owner => AppRoutes.bookingCancelled(summary.id),
      _ => AppRoutes.booking(summary.id),
    };
