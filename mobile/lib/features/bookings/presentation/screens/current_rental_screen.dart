import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/summary_rows.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_rules.dart';
import '../../domain/current_rental.dart';
import '../widgets/booking_scaffold.dart';

/// Figma 21 · Location en cours, for the renter.
class CurrentRentalScreen extends StatelessWidget {
  const CurrentRentalScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context) => BookingScaffold(
        bookingId: bookingId,
        title: 'Location en cours',
        backgroundColor: context.tokens.surfaceMuted,
        children: (booking) => [
          _SummaryCard(booking),
          AppSpacing.gap20,
          _QuickActions(booking),
          AppSpacing.gap20,
          _Reminders(booking),
          AppSpacing.gap16,
          GhostButton(
            label: 'Voir la réservation',
            onPressed: () => context.push(AppRoutes.booking(booking.id)),
          ),
        ],
        actions: (booking) => PrimaryButton(
          label: 'Commencer l’état des lieux de retour',
          onPressed: booking.can(BookingAction.checkOut)
              ? () => context.push(AppRoutes.bookingInspection(booking.id, 'check-out'))
              : null,
        ),
      );
}

class _SummaryCard extends ConsumerWidget {
  const _SummaryCard(this.booking);

  final Booking booking;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final styles = context.textStyles;
    final onDark = context.colors.onInverseSurface;
    final muted = styles.bodySmall?.copyWith(color: context.colors.outline);
    final legend = styles.labelSmall?.copyWith(color: onDark);
    final vehicle = booking.vehicle;
    final progress = RentalProgress.of(booking, ref.watch(clockProvider)());
    return Container(
      padding: AppSpacing.screenPadding,
      decoration: BoxDecoration(color: context.colors.inverseSurface, borderRadius: AppRadii.borderL),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              VehicleThumbnail.rental(vehicle.mainPhotoUrl),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(vehicle.titleWithYear, style: styles.titleSmall?.copyWith(color: onDark)),
                    AppSpacing.gap2,
                    Text(
                      ['Remis par ${booking.owner.firstName}', ?vehicle.locationLabel].join(' · '),
                      style: muted,
                    ),
                  ],
                ),
              ),
            ],
          ),
          AppSpacing.gap12,
          Text('Retour prévu', style: muted),
          AppSpacing.gap2,
          Text(
            formatWeekdayTime(bookingWallClock(booking.endAt, vehicle.timezone)),
            style: styles.titleLarge?.copyWith(color: onDark),
          ),
          AppSpacing.gap12,
          ClipRRect(
            borderRadius: AppRadii.borderPlein,
            child: LinearProgressIndicator(
              value: progress.fraction,
              minHeight: AppSizes.rentalBarHeight,
              color: context.tokens.online,
              backgroundColor: AppColors.blanc16,
              borderRadius: AppRadii.borderPlein,
            ),
          ),
          AppSpacing.gap12,
          Row(
            children: [
              Expanded(child: Text(progress.dayLabel, style: legend)),
              Text(progress.remainingLabel, style: legend),
            ],
          ),
        ],
      ),
    );
  }
}

class _QuickActions extends StatelessWidget {
  const _QuickActions(this.booking);

  final Booking booking;

  @override
  Widget build(BuildContext context) {
    final owner = booking.owner.firstName;
    final place = booking.vehicle.place;
    final cards = [
      _QuickAction(
        icon: AppIcons.calendar,
        title: 'Prolonger',
        detail: 'Garder le véhicule plus longtemps',
        onTap: booking.can(BookingAction.requestChange)
            ? () => context.push(AppRoutes.bookingChange(booking.id))
            : null,
      ),
      _QuickAction(
        icon: AppIcons.alerte,
        isUrgent: true,
        title: 'Assistance',
        detail: 'Panne, accident, crevaison',
        onTap: () => context.push(AppRoutes.bookingAssistance(booking.id)),
      ),
      _QuickAction(
        icon: AppIcons.message,
        title: 'Écrire à $owner',
        // No average response time in the API.
        detail: 'Une question, un retard à signaler',
        onTap: () => context.push(AppRoutes.conversation(booking.id)),
      ),
      _QuickAction(
        icon: AppIcons.mapPin,
        title: 'Lieu de retour',
        detail: booking.vehicle.address ?? (place.isEmpty ? 'À convenir avec $owner' : place),
        onTap: () => context.push(AppRoutes.booking(booking.id)),
      ),
    ];
    Widget row(Widget left, Widget right) => Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [Expanded(child: left), AppSpacing.gap8, Expanded(child: right)],
        );
    return Column(children: [row(cards[0], cards[1]), AppSpacing.gap8, row(cards[2], cards[3])]);
  }
}

class _QuickAction extends StatelessWidget {
  const _QuickAction({
    required this.icon,
    required this.title,
    required this.detail,
    required this.onTap,
    this.isUrgent = false,
  });

  final String icon;
  final String title;
  final String detail;
  final VoidCallback? onTap;
  final bool isUrgent;

  @override
  Widget build(BuildContext context) => Material(
        color: context.colors.surface,
        clipBehavior: Clip.antiAlias,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderL,
          side: BorderSide(color: context.tokens.divider),
        ),
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(AppSpacing.s16 + AppSizes.borderWidth),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Align(
                  alignment: Alignment.centerLeft,
                  child: CircleAvatar(
                    radius: AppSizes.quickActionIcon / 2,
                    backgroundColor: isUrgent ? context.tokens.dangerSoft : context.tokens.neutralSoft,
                    child: AppIcon(icon, color: isUrgent ? context.tokens.danger : context.colors.onSurface),
                  ),
                ),
                AppSpacing.gap8,
                Text(title, style: context.textStyles.labelMedium),
                AppSpacing.gap8,
                Text(detail, style: context.textStyles.bodySmall),
              ],
            ),
          ),
        ),
      );
}

class _Reminders extends StatelessWidget {
  const _Reminders(this.booking);

  final Booking booking;

  @override
  Widget build(BuildContext context) => SectionCard(
        title: 'À savoir pour le retour',
        child: Column(
          children: [
            _Reminder(AppIcons.carburant, fuelReminder(booking.checkIn)),
            AppSpacing.gap12,
            _Reminder(AppIcons.compteur, mileageReminder(booking)),
            AppSpacing.gap12,
            // The tolerance and the late fee are not in the API.
            _Reminder(AppIcons.clock, 'Un retard ? Prévenez ${booking.owner.firstName} avant l’heure prévue.'),
          ],
        ),
      );
}

class _Reminder extends StatelessWidget {
  const _Reminder(this.icon, this.text);

  final String icon;
  final String text;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          AppIcon(icon, color: context.tokens.textMuted),
          const SizedBox(width: AppSpacing.s10),
          Expanded(
            child: Text(text, style: context.textStyles.bodyMedium?.copyWith(color: context.tokens.neutral)),
          ),
        ],
      );
}
