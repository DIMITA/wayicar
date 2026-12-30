import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/result.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/router/open_location.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../core/utils/remaining_time.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/initials_avatar.dart';
import '../../../../shared/widgets/outlined_card.dart';
import '../../../bookings/data/booking_providers.dart';
import '../../../bookings/domain/booking.dart';
import '../../../bookings/domain/booking_rules.dart';
import '../../../bookings/presentation/my_bookings_controller.dart';
import '../../../bookings/presentation/owner_bookings_provider.dart';
import '../../../bookings/presentation/widgets/decision_sheets.dart';

/// « Demande » (Figma 15): who, when, for how much, and the answer.
class PendingRequestCard extends ConsumerStatefulWidget {
  const PendingRequestCard({super.key, required this.request});

  final BookingSummary request;

  @override
  ConsumerState<PendingRequestCard> createState() => _PendingRequestCardState();
}

class _PendingRequestCardState extends ConsumerState<PendingRequestCard> {
  bool _sending = false;

  BookingSummary get _request => widget.request;

  Future<void> _answer({required bool accept}) async {
    final decision = await showDecisionSheet(context, accept: accept);
    if (decision == null || !mounted) return;
    setState(() => _sending = true);
    final repository = ref.read(bookingRepositoryProvider);
    final result = accept
        ? await repository.accept(_request.id, message: decision.message)
        : await repository.refuse(_request.id, reason: decision.reason, message: decision.message);
    if (!mounted) return;
    setState(() => _sending = false);
    switch (result) {
      case Success():
        showMessage(context, accept ? 'Demande acceptée.' : 'Demande refusée.');
        ref
          ..invalidate(ownerBookingsProvider)
          ..invalidate(myBookingsProvider);
      case Failure(:final failure):
        showMessage(context, failure.message);
        // Answered elsewhere or expired: show the truth.
        if (!failure.isNetwork) ref.invalidate(ownerBookingsProvider);
    }
  }

  @override
  Widget build(BuildContext context) {
    final payout = _request.ownerPayoutAmount;
    final deadline = _request.deadlineAt;
    return OutlinedCard(
      onTap: () => context.openLocation(AppRoutes.booking(_request.id)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _Renter(request: _request),
          if (payout != null) ...[
            AppSpacing.gap12,
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Vous recevrez',
                    style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.neutral),
                  ),
                ),
                AppSpacing.gap8,
                Text(formatFcfa(payout), style: context.textStyles.labelLarge),
              ],
            ),
          ],
          if (deadline != null) ...[
            AppSpacing.gap12,
            _Deadline(deadline: deadline, timezone: _request.vehicle.timezone),
          ],
          AppSpacing.gap12,
          Row(
            children: [
              Expanded(
                child: SecondaryButton(
                  compact: true,
                  label: 'Refuser',
                  onPressed: _sending ? null : () => _answer(accept: false),
                ),
              ),
              AppSpacing.gap8,
              Expanded(
                child: PrimaryButton(
                  compact: true,
                  label: 'Accepter',
                  isLoading: _sending,
                  onPressed: () => _answer(accept: true),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Renter extends StatelessWidget {
  const _Renter({required this.request});

  final BookingSummary request;

  /// The rating and the number of rentals of the renter are not in the list
  /// of bookings: the length and the reference take their place (D-091).
  String get _detail {
    final timezone = request.vehicle.timezone;
    final period = formatCompactPeriod(
      bookingWallClock(request.startAt, timezone),
      bookingWallClock(request.endAt, timezone),
    );
    final days = request.days > 1 ? '${request.days} jours' : '1 jour';
    return '$period · $days · réservation ${request.reference}';
  }

  @override
  Widget build(BuildContext context) {
    final name = request.counterpartName;
    return Row(
      children: [
        InitialsAvatar(name.isEmpty ? '' : name.characters.first.toUpperCase()),
        AppSpacing.gap12,
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('$name · ${request.vehicle.title}', style: context.textStyles.titleSmall),
              AppSpacing.gap2,
              Text(_detail, style: context.textStyles.bodySmall),
            ],
          ),
        ),
      ],
    );
  }
}

class _Deadline extends ConsumerWidget {
  const _Deadline({required this.deadline, required this.timezone});

  final DateTime deadline;
  final String timezone;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final now = ref.watch(clockProvider)();
    final until = formatUntil(bookingWallClock(deadline, timezone), bookingWallClock(now, timezone));
    final remaining = deadline.difference(now);
    final left = remaining.inHours > 0 ? formatRemainingShort(remaining) : formatRemainingRound(remaining);
    final color = context.tokens.warning;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s8),
      decoration: BoxDecoration(color: context.tokens.warningSoft, borderRadius: AppRadii.borderS),
      child: Row(
        children: [
          AppIcon(AppIcons.clock, size: AppSizes.iconS, color: color),
          AppSpacing.gap8,
          Expanded(
            child: Text(
              'Répondez avant $until ($left restantes)',
              style: context.textStyles.labelSmall?.copyWith(color: color),
            ),
          ),
        ],
      ),
    );
  }
}
