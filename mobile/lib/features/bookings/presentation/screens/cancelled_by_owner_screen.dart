import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../search/domain/search_criteria.dart';
import '../../../search/presentation/explore_controller.dart';
import '../../../search/presentation/widgets/nearby_vehicles.dart';
import '../../domain/booking.dart';
import '../../domain/booking_rules.dart';
import '../widgets/booking_scaffold.dart';

/// Credit offered after the owner cancelled, as a sentence.
// TODO(avoirs): the API has no voucher; nothing is promised until it does.
final goodwillProvider = Provider.autoDispose.family<String?, String>((ref, bookingId) => null);

/// Figma 28 · Annulation par le propriétaire, for the renter.
class CancelledByOwnerScreen extends ConsumerWidget {
  const CancelledByOwnerScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final goodwill = ref.watch(goodwillProvider(bookingId));
    final now = ref.watch(clockProvider)();
    return BookingScaffold(
      bookingId: bookingId,
      title: 'Réservation annulée',
      backgroundColor: context.colors.surface,
      children: (booking) {
        final refund = booking.payments.refundedAmount + booking.payments.refundPendingAmount;
        final canReplace = booking.startAt.isAfter(now);
        return [
          const _Disc(),
          AppSpacing.gap20,
          Text(
            '${booking.owner.firstName} a dû annuler votre réservation',
            style: context.textStyles.headlineMedium,
          ),
          AppSpacing.gap8,
          Text(
            _lead(isRefunded: refund > 0, canReplace: canReplace),
            style: context.textStyles.bodyLarge?.copyWith(color: context.tokens.textMuted),
          ),
          if (refund > 0) ...[
            AppSpacing.gap20,
            _RefundCard(amount: refund, isDone: booking.payments.refundPendingAmount == 0),
          ],
          if (goodwill != null) ...[AppSpacing.gap20, _GoodwillCard(goodwill)],
          if (canReplace) ...[AppSpacing.gap20, _Alternatives(booking)],
        ];
      },
      actions: (booking) => PrimaryButton(
        label: 'Voir tous les véhicules disponibles',
        onPressed: () => runSearch(context, ref, _criteria(booking, now)),
      ),
    );
  }

  static String _lead({required bool isRefunded, required bool canReplace}) {
    final refund = isRefunded ? 'Vous êtes remboursé en totalité' : 'Rien ne vous a été débité';
    return 'Nous en sommes désolés. $refund'
        '${canReplace ? ', et voici des véhicules libres aux mêmes dates.' : '.'}';
  }
}

SearchCriteria _criteria(Booking booking, DateTime now) {
  final canReplace = booking.startAt.isAfter(now);
  return SearchCriteria(
    city: booking.vehicle.city,
    startAt: canReplace ? booking.startAt : null,
    endAt: canReplace ? booking.endAt : null,
  );
}

class _Disc extends StatelessWidget {
  const _Disc();

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.centerLeft,
        child: CircleAvatar(
          radius: AppSizes.cancelledDisc / 2,
          backgroundColor: context.tokens.dangerSoft,
          child: AppIcon(AppIcons.croix, size: AppSizes.cancelledIcon, color: context.tokens.danger),
        ),
      );
}

class _RefundCard extends StatelessWidget {
  const _RefundCard({required this.amount, required this.isDone});

  final int amount;
  final bool isDone;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s14),
        decoration: BoxDecoration(color: context.tokens.brandSoft, borderRadius: AppRadii.borderL),
        child: Row(
          children: [
            CircleAvatar(
              radius: AppSizes.statusPastilleSmall / 2,
              backgroundColor: context.colors.primary,
              child: AppIcon(AppIcons.check, size: AppSizes.iconLine, color: context.colors.onPrimary),
            ),
            AppSpacing.gap12,
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${formatFcfa(amount)} remboursés',
                    style: context.textStyles.labelMedium?.copyWith(color: context.colors.onPrimaryContainer),
                  ),
                  AppSpacing.gap2,
                  Text(
                    isDone
                        ? 'Versés sur votre compte Mobile Money par notre partenaire de paiement.'
                        : 'Versés par notre partenaire de paiement sous 48\u00a0h, sans démarche de votre part.',
                    style: context.textStyles.bodySmall?.copyWith(color: context.tokens.neutral),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
}

class _GoodwillCard extends StatelessWidget {
  const _GoodwillCard(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s14),
        decoration: BoxDecoration(color: context.tokens.surfaceMuted, borderRadius: AppRadii.borderL),
        child: Row(
          children: [
            AppIcon(AppIcons.wallet, size: AppSizes.menuIcon, color: context.colors.onSurface),
            AppSpacing.gap12,
            Expanded(child: Text(text, style: context.textStyles.bodyMedium)),
          ],
        ),
      );
}

/// « Libres du 14 au 16 octobre »: absent when nothing is found.
class _Alternatives extends ConsumerWidget {
  const _Alternatives(this.booking);

  final Booking booking;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final criteria = _criteria(booking, ref.watch(clockProvider)());
    final vehicles = (ref.watch(nearbyVehiclesProvider(criteria)).value ?? const [])
        .where((vehicle) => vehicle.id != booking.vehicle.id)
        .toList();
    if (vehicles.isEmpty) return const SizedBox.shrink();
    final timezone = booking.vehicle.timezone;
    final period = formatLongPeriod(
      bookingWallClock(booking.startAt, timezone),
      bookingWallClock(booking.endAt, timezone),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Libres $period', style: context.textStyles.titleMedium),
        AppSpacing.gap12,
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: AppSpacing.s16,
            children: [for (final vehicle in vehicles) CompactVehicleCard(result: vehicle)],
          ),
        ),
      ],
    );
  }
}
