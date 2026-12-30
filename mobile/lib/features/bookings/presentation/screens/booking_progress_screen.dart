import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../core/utils/remaining_time.dart';
import '../../../../shared/models/status_tone.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/deadline_countdown.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/icon_note.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../../shared/widgets/step_list.dart';
import '../../../../shared/widgets/summary_rows.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_rules.dart';
import '../booking_detail_controller.dart';

/// How often the answer of the owner is looked for while the screen is open.
final ownerAnswerPollIntervalProvider = Provider<Duration?>((ref) => const Duration(seconds: 30));

/// Figma 08b then 08c · The request sent, then accepted by the owner.
class BookingProgressScreen extends ConsumerStatefulWidget {
  const BookingProgressScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  ConsumerState<BookingProgressScreen> createState() => _BookingProgressScreenState();
}

class _BookingProgressScreenState extends ConsumerState<BookingProgressScreen> {
  late final AppLifecycleListener _lifecycle;
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    _lifecycle = AppLifecycleListener(onResume: _refresh);
    if (ref.read(ownerAnswerPollIntervalProvider) case final interval?) {
      _poll = Timer.periodic(interval, (_) => _refresh());
    }
  }

  @override
  void dispose() {
    _poll?.cancel();
    _lifecycle.dispose();
    super.dispose();
  }

  void _refresh() => unawaited(ref.read(bookingDetailProvider(widget.bookingId).notifier).refresh());

  @override
  Widget build(BuildContext context) {
    final detail = ref.watch(bookingDetailProvider(widget.bookingId));
    final booking = detail.value?.booking;
    return Scaffold(
      appBar: AppHeader(
        title: switch (booking?.status) {
          BookingStatus.pendingOwner => 'Demande envoyée',
          BookingStatus.pendingPayment => 'Demande acceptée',
          _ => 'Réservation',
        },
      ),
      body: switch (detail) {
        AsyncValue(value: BookingDetail(:final booking)) => switch (booking.status) {
            BookingStatus.pendingOwner => _Sent(booking: booking),
            BookingStatus.pendingPayment => _Accepted(booking: booking),
            _ => _Moved(booking: booking),
          },
        AsyncValue(:final error?) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(bookingDetailProvider(widget.bookingId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

String _until(WidgetRef ref, Booking booking) {
  final deadline = activeDeadline(booking);
  if (deadline == null) return 'l’échéance';
  final timezone = booking.vehicle.timezone;
  return formatUntil(bookingWallClock(deadline, timezone), bookingWallClock(ref.read(clockProvider)(), timezone));
}

/// Figma 08b.
class _Sent extends ConsumerWidget {
  const _Sent({required this.booking});

  final Booking booking;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final owner = booking.owner.firstName;
    final until = _until(ref, booking);
    return PinnedActions(
      actions: [
        SecondaryButton(label: 'Écrire à $owner', onPressed: () => context.push(AppRoutes.conversation(booking.id))),
        GhostButton(label: 'Voir mes réservations', onPressed: () => context.go(AppRoutes.bookings)),
      ],
      children: [
        const StatusIllustration(icon: AppIcons.clock),
        AppSpacing.gap24,
        CentredHeading(
          title: 'Demande envoyée à $owner',
          message: '$owner a jusqu’à $until pour répondre. Vous recevrez une notification et un SMS.',
        ),
        AppSpacing.gap24,
        StepList([
          const StepItem('Demande envoyée', StepProgress.done),
          // Figma shows an average answer time the API does not give.
          StepItem('Accord de $owner', StepProgress.current, detail: 'Réponse attendue avant $until'),
          StepItem('Paiement de ${formatFcfa(amountToPay(booking))}', StepProgress.todo),
          const StepItem('Réservation confirmée', StepProgress.todo),
        ]),
        AppSpacing.gap24,
        IconNote(
          'Sans réponse avant $until, la demande est annulée. Vous n’avez rien payé.',
          icon: AppIcons.info,
        ),
      ],
    );
  }
}

/// Figma 08c.
class _Accepted extends ConsumerWidget {
  const _Accepted({required this.booking});

  final Booking booking;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final owner = booking.owner.firstName;
    final deadline = booking.deadlines.payment;
    final amount = formatFcfa(amountToPay(booking));
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: AppSpacing.screenPadding,
            children: [
              Row(
                children: [
                  _OwnerInitial(owner),
                  AppSpacing.gap12,
                  const StatusBadge(label: 'Acceptée', tone: StatusTone.success),
                ],
              ),
              AppSpacing.gap20,
              StepHeading(
                title: '$owner a accepté votre demande',
                subtitle: 'Payez pour confirmer. Passé le délai, le véhicule est remis en location '
                    'et vous n’êtes pas débité.',
              ),
              if (deadline != null) ...[
                AppSpacing.gap20,
                DeadlineCountdown(
                  deadline: deadline,
                  text: (remaining) =>
                      'À payer avant ${_until(ref, booking)} - il reste ${formatRemainingShort(remaining)}',
                ),
              ],
              AppSpacing.gap20,
              _Summary(booking: booking, amount: amount),
            ],
          ),
        ),
        ActionBar(
          child: PrimaryButton(
            label: 'Payer $amount',
            onPressed: () => context.push(AppRoutes.bookingPayment(booking.id)),
          ),
        ),
      ],
    );
  }
}

class _OwnerInitial extends StatelessWidget {
  const _OwnerInitial(this.name);

  final String name;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: CircleAvatar(
          radius: AppSizes.bookingAvatar / 2,
          backgroundColor: context.tokens.brandSoft,
          child: Text(
            name.isEmpty ? '' : name[0].toUpperCase(),
            style: context.textStyles.titleSmall?.copyWith(color: context.colors.onPrimaryContainer),
          ),
        ),
      );
}

/// « Récapitulatif » (Figma 08c).
class _Summary extends StatelessWidget {
  const _Summary({required this.booking, required this.amount});

  final Booking booking;
  final String amount;

  @override
  Widget build(BuildContext context) {
    final vehicle = booking.vehicle;
    final period = formatCompactPeriod(
      bookingWallClock(booking.startAt, vehicle.timezone),
      bookingWallClock(booking.endAt, vehicle.timezone),
    );
    final place = vehicle.locationLabel ?? vehicle.city;
    return SectionCard(
      child: Column(
        children: [
          Row(
            children: [
              VehicleThumbnail.small(vehicle.mainPhotoUrl),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(vehicle.titleWithYear, style: context.textStyles.labelMedium),
                    AppSpacing.gap2,
                    Text(
                      [period, if (place != null) 'remise à $place'].join(' · '),
                      style: context.textStyles.bodySmall,
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppSpacing.s10),
          const Divider(),
          const SizedBox(height: AppSpacing.s10),
          SummaryRow.total('À payer', amount),
        ],
      ),
    );
  }
}

/// Refused, expired, paid meanwhile: not drawn in Figma.
class _Moved extends StatelessWidget {
  const _Moved({required this.booking});

  final Booking booking;

  @override
  Widget build(BuildContext context) => PinnedActions(
        actions: [
          PrimaryButton(label: 'Voir la réservation', onPressed: () => context.go(AppRoutes.booking(booking.id))),
        ],
        children: [
          const StatusIllustration(icon: AppIcons.info),
          AppSpacing.gap24,
          CentredHeading(title: booking.status.label, message: statusGuidance(booking)),
        ],
      );
}
