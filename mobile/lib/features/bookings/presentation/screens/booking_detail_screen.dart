import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/clock.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/amount_row.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/deadline_countdown.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/offline_copy_note.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../contracts/domain/contract_rules.dart';
import '../../../contracts/presentation/contract_controllers.dart';
import '../../../contracts/presentation/widgets/contract_widgets.dart';
import '../../../vehicles/domain/vehicle_codes.dart';
import '../../domain/booking.dart';
import '../../domain/booking_codes.dart';
import '../../domain/booking_delivery.dart';
import '../../domain/booking_rules.dart';
import '../booking_detail_controller.dart';
import '../widgets/booking_widgets.dart';
import '../widgets/decision_sheets.dart';
import '../../../vehicles/presentation/widgets/tracker_access_list.dart';

/// ECR-09 · Suivi d'une réservation (MFC-05G): status, deadline, price,
/// handover, changes, and the actions the API offers (`actions`).
class BookingDetailScreen extends ConsumerStatefulWidget {
  const BookingDetailScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  ConsumerState<BookingDetailScreen> createState() => _BookingDetailScreenState();
}

class _BookingDetailScreenState extends ConsumerState<BookingDetailScreen> {
  late final AppLifecycleListener _lifecycle;

  BookingDetailController get _controller => ref.read(bookingDetailProvider(widget.bookingId).notifier);

  @override
  void initState() {
    super.initState();
    // Back from the Mobile Money app: the payment may be confirmed by now.
    _lifecycle = AppLifecycleListener(onResume: () => _controller.refresh());
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    super.dispose();
  }

  Future<void> _refresh() async {
    ref.invalidate(bookingContractProvider(widget.bookingId));
    final failure = await _controller.refresh();
    if (failure != null && mounted) showMessage(context, failure.message);
  }

  @override
  Widget build(BuildContext context) {
    final detail = ref.watch(bookingDetailProvider(widget.bookingId));
    return Scaffold(
      appBar: AppHeader(
        title: 'Réservation',
        actions: [
          IconButton(
            tooltip: 'Historique',
            icon: const AppIcon(AppIcons.clock),
            onPressed: () => context.push(AppRoutes.bookingHistory(widget.bookingId)),
          ),
        ],
      ),
      body: switch (detail) {
        AsyncData(:final value) => RefreshIndicator(onRefresh: _refresh, child: _Body(detail: value)),
        AsyncError(:final error) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(bookingDetailProvider(widget.bookingId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.detail});

  final BookingDetail detail;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final booking = detail.booking;
    final owner = booking.role == BookingRole.owner;
    final deadline = activeDeadline(booking);
    return ListView(
      padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s32),
      physics: const AlwaysScrollableScrollPhysics(),
      children: [
        if (detail.savedAt case final savedAt?) ...[OfflineCopyNote(savedAt: savedAt), AppSpacing.gap16],
        SectionCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(booking.vehicle.title, style: context.textStyles.titleLarge),
              Text('Réf. ${booking.reference}', style: context.textStyles.bodySmall),
              AppSpacing.gap8,
              Align(alignment: Alignment.centerLeft, child: BookingStatusBadge(booking.status)),
              AppSpacing.gap12,
              Text(statusGuidance(booking), style: context.textStyles.bodyMedium),
              if (deadline != null) ...[
                AppSpacing.gap12,
                DeadlineCountdown(
                  deadline: deadline,
                  label: booking.status == BookingStatus.pendingOwner ? 'Réponse attendue sous' : 'Paiement attendu sous',
                ),
              ],
              if (booking.role == BookingRole.renter &&
                  paymentPhaseOf(booking) == PaymentPhase.awaitingConfirmation) ...[
                AppSpacing.gap12,
                const InfoNote('Paiement en attente de confirmation sur votre téléphone.'),
              ],
            ],
          ),
        ),
        AppSpacing.gap16,
        _Actions(booking: booking),
        AppSpacing.gap16,
        if (hasContract(booking.status)) ...[BookingContractCard(bookingId: booking.id), AppSpacing.gap16],
        SectionCard(
          title: 'Dates et lieu',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AmountRow('Départ', formatDateTime(bookingWallClock(booking.startAt, booking.vehicle.timezone))),
              AmountRow('Retour', formatDateTime(bookingWallClock(booking.endAt, booking.vehicle.timezone))),
              if (timezoneNotice(
                    booking.vehicle.timezone,
                    city: booking.vehicle.city,
                    phoneOffset: ref.watch(phoneUtcOffsetProvider),
                  )
                  case final notice?)
                Text(notice, style: context.textStyles.bodySmall),
              AmountRow('Durée', '${booking.days} jour${booking.days > 1 ? 's' : ''}'),
              if (booking.options.isNotEmpty) AmountRow('Options', booking.options.map(optionLabel).join(', ')),
              if (booking.vehicle.place.isNotEmpty) AmountRow('Quartier', booking.vehicle.place),
              if (booking.vehicle.address case final address?) AmountRow('Adresse de remise', address),
              if (booking.vehicle.plateNumber case final plate?) AmountRow('Immatriculation', plate),
              if (booking.vehicle.handoverStartTime != null && booking.vehicle.handoverEndTime != null)
                AmountRow('Remise et retour', 'entre ${booking.vehicle.handoverStartTime} et ${booking.vehicle.handoverEndTime}'),
              if (!owner && booking.vehicle.address == null) ...[
                AppSpacing.gap8,
                Text(
                  'L’adresse exacte et l’immatriculation vous sont communiquées après le paiement.',
                  style: context.textStyles.bodySmall,
                ),
              ],
            ],
          ),
        ),
        if (booking.delivery case final delivery?) ...[
          AppSpacing.gap16,
          _DeliverySection(booking: booking, delivery: delivery),
        ],
        AppSpacing.gap16,
        SectionCard(
          title: owner ? 'Locataire : ${booking.renter.firstName}' : 'Propriétaire : ${booking.owner.firstName}',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (booking.renterMessage case final message? when message.isNotEmpty)
                _Message(author: owner ? booking.renter.firstName : 'Vous', text: message),
              if (booking.ownerMessage case final message? when message.isNotEmpty)
                _Message(author: owner ? 'Vous' : booking.owner.firstName, text: message),
              if ((booking.renterMessage ?? '').isEmpty && (booking.ownerMessage ?? '').isEmpty)
                Text('Aucun message pour cette réservation.', style: context.textStyles.bodySmall),
            ],
          ),
        ),
        if (booking.trackerConsentAt != null) ...[
          AppSpacing.gap16,
          BookingTrackerCard(bookingId: booking.id),
        ],
        if (booking.changes.isNotEmpty) ...[
          AppSpacing.gap16,
          SectionCard(
            title: 'Modifications',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final item in booking.changes.reversed) ...[
                  _ChangeTile(booking: booking, change: item),
                  if (item != booking.changes.first) const Divider(),
                ],
              ],
            ),
          ),
        ],
        if (booking.checkIn != null || booking.checkOut != null) ...[
          AppSpacing.gap16,
          SectionCard(
            title: 'Relevés',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (booking.checkIn case final state?) _HandoverSummary(title: 'Départ', state: state),
                if (booking.checkOut case final state?) _HandoverSummary(title: 'Retour', state: state),
              ],
            ),
          ),
        ],
        AppSpacing.gap16,
        SectionCard(
          title: 'Prix',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              PriceBreakdown(price: booking.price, days: booking.days),
              if (owner && booking.price.ownerPayoutAmount != null) ...[
                if (booking.price.commissionAmount case final commission?)
                  AmountRow('Commission Wayicar (${booking.price.commissionPercent ?? 0} %)', '-${formatFcfa(commission)}'),
                AmountRow('Revenu prévu', formatFcfa(booking.price.ownerPayoutAmount!), emphasised: true),
              ],
              if (booking.payments.paidAmount > 0) AmountRow('Payé', formatFcfa(booking.payments.paidAmount)),
              if (booking.payments.refundPendingAmount > 0)
                AmountRow('Remboursement en cours', formatFcfa(booking.payments.refundPendingAmount)),
              if (booking.payments.refundedAmount > 0)
                AmountRow('Remboursé', formatFcfa(booking.payments.refundedAmount)),
              if (booking.deposit.amount > 0 && booking.payments.paidAmount > 0)
                AmountRow('Caution', depositStatusLabel(booking.deposit.status)),
              // What was actually collected, refunded and owed (MFC-06F).
              if (booking.payments.paidAmount > 0) ...[
                AppSpacing.gap8,
                GhostButton(
                  label: 'Voir le bilan financier',
                  onPressed: () => context.push(AppRoutes.bookingFinances(booking.id)),
                ),
              ],
            ],
          ),
        ),
        AppSpacing.gap16,
        SectionCard(title: 'Annulation', child: CancellationPolicyView(policy: booking.cancellationPolicy)),
      ],
    );
  }
}

/// WF-35: the owner announces the arrival, the renter confirms the delivery.
class _DeliverySection extends ConsumerWidget {
  const _DeliverySection({required this.booking, required this.delivery});

  final Booking booking;
  final BookingDelivery delivery;

  Future<void> _run(
    BuildContext context,
    Future<AppFailure?> Function() call, {
    required String title,
    required String message,
    required String label,
    required String done,
  }) async {
    if (!await confirmAction(context, title: title, message: message, confirmLabel: label) || !context.mounted) return;
    final failure = await call();
    if (context.mounted) showMessage(context, failure?.message ?? done);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final online = !ref.watch(isOfflineProvider);
    final notifier = ref.read(bookingDetailProvider(booking.id).notifier);
    final owner = booking.role == BookingRole.owner;
    final confirmed = booking.status == BookingStatus.confirmed;
    return SectionCard(
      title: 'Livraison',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AmountRow('Lieu', delivery.kind.label),
          if (delivery.address case final address?) AmountRow('Adresse', address),
          AmountRow('Distance', '${delivery.distanceKm} km'),
          AmountRow('Frais de livraison', formatFcfa(delivery.fee)),
          AmountRow('Suivi', delivery.status.label),
          if (owner && delivery.address == null)
            Text('L’adresse vous est communiquée après le paiement.', style: context.textStyles.bodySmall),
          if (confirmed && owner && delivery.status == DeliveryStatus.planned) ...[
            AppSpacing.gap12,
            PrimaryButton(
              label: 'Je suis arrivé',
              onPressed: online
                  ? () => _run(
                        context,
                        notifier.announceDelivery,
                        title: 'Annoncer votre arrivée',
                        message: 'Le locataire est prévenu que le véhicule l’attend.',
                        label: 'Prévenir le locataire',
                        done: 'Le locataire est prévenu.',
                      )
                  : null,
            ),
          ],
          if (confirmed && !owner && delivery.status == DeliveryStatus.arrived) ...[
            AppSpacing.gap12,
            PrimaryButton(
              label: 'Confirmer la livraison',
              onPressed: online
                  ? () => _run(
                        context,
                        notifier.confirmDelivery,
                        title: 'Confirmer la livraison',
                        message: 'Le véhicule est devant vous. L’état des lieux de départ reste à faire.',
                        label: 'Confirmer',
                        done: 'Livraison confirmée.',
                      )
                  : null,
            ),
          ],
        ],
      ),
    );
  }
}

class _Message extends StatelessWidget {
  const _Message({required this.author, required this.text});

  final String author;
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: AppSpacing.s8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(author, style: context.textStyles.labelMedium),
            Text(text, style: context.textStyles.bodyMedium),
          ],
        ),
      );
}

class _HandoverSummary extends StatelessWidget {
  const _HandoverSummary({required this.title, required this.state});

  final String title;
  final Handover state;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: AppSpacing.s8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(title, style: context.textStyles.labelLarge),
            AmountRow('Kilométrage', '${state.mileageKm} km'),
            AmountRow('Carburant ou batterie', fuelLabelOfPercent(state.fuelLevelPercent)),
            Text('État des lieux validé par les deux parties', style: context.textStyles.bodySmall),
          ],
        ),
      );
}

class _ChangeTile extends ConsumerWidget {
  const _ChangeTile({required this.booking, required this.change});

  final Booking booking;
  final BookingChange change;

  Future<void> _answer(BuildContext context, WidgetRef ref, {required bool accept}) async {
    final confirmed = await confirmAction(
      context,
      title: accept ? 'Accepter la modification' : 'Refuser la modification',
      message: accept
          ? 'Les nouvelles dates s’appliqueront après le paiement éventuel du supplément.'
          : 'La réservation garde ses dates actuelles.',
      confirmLabel: accept ? 'Accepter' : 'Refuser',
      isDestructive: !accept,
    );
    if (!confirmed || !context.mounted) return;
    final notifier = ref.read(bookingDetailProvider(booking.id).notifier);
    final failure = accept ? await notifier.acceptChange(change.id) : await notifier.refuseChange(change.id);
    if (!context.mounted) return;
    showMessage(context, failure?.message ?? (accept ? 'Modification acceptée.' : 'Modification refusée.'));
  }

  Future<void> _withdraw(BuildContext context, WidgetRef ref) async {
    final confirmed = await confirmAction(
      context,
      title: 'Retirer la demande',
      message: 'La réservation garde ses dates actuelles. Un supplément déjà payé vous sera remboursé.',
      confirmLabel: 'Retirer',
      isDestructive: true,
    );
    if (!confirmed || !context.mounted) return;
    final failure = await ref.read(bookingDetailProvider(booking.id).notifier).withdrawChange(change.id);
    if (!context.mounted) return;
    showMessage(context, failure?.message ?? 'Demande de modification retirée.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final online = !ref.watch(isOfflineProvider);
    final deadline = switch (change.status) {
      ChangeStatus.pendingApproval => change.responseDeadline,
      ChangeStatus.pendingPayment => change.paymentDeadline,
      _ => null,
    };
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: AppSpacing.s8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(change.kind.label, style: context.textStyles.labelLarge),
          AppSpacing.gap4,
          Align(
            alignment: Alignment.centerLeft,
            child: StatusBadge(label: change.status.label, tone: change.status.tone),
          ),
          AppSpacing.gap4,
          Text(
            'Avant : ${bookingPeriodLabel(change.previousStartAt, change.previousEndAt, timezone: booking.vehicle.timezone)}',
            style: context.textStyles.bodySmall,
          ),
          Text(
            'Demandé : ${bookingPeriodLabel(change.startAt, change.endAt, timezone: booking.vehicle.timezone)}',
            style: context.textStyles.bodyMedium,
          ),
          Text(changeAmountLabel(change), style: context.textStyles.labelMedium),
          if (change.message case final message? when message.isNotEmpty)
            Text('« $message »', style: context.textStyles.bodySmall),
          if (deadline != null) ...[AppSpacing.gap8, DeadlineCountdown(deadline: deadline)],
          if (change.can(ChangeAction.pay)) ...[
            AppSpacing.gap8,
            PrimaryButton(
              label: 'Payer le supplément de ${formatFcfa(change.chargeAmount)}',
              onPressed: online ? () => context.push(AppRoutes.bookingPayment(booking.id, changeId: change.id)) : null,
            ),
          ],
          if (change.can(ChangeAction.accept)) ...[
            AppSpacing.gap8,
            PrimaryButton(
              label: 'Accepter la modification',
              onPressed: online ? () => _answer(context, ref, accept: true) : null,
            ),
          ],
          if (change.can(ChangeAction.refuse)) ...[
            AppSpacing.gap8,
            DangerButton(
              label: 'Refuser la modification',
              onPressed: online ? () => _answer(context, ref, accept: false) : null,
            ),
          ],
          if (change.can(ChangeAction.withdraw)) ...[
            AppSpacing.gap8,
            SecondaryButton(
              label: 'Retirer la demande',
              onPressed: online ? () => _withdraw(context, ref) : null,
            ),
          ],
        ],
      ),
    );
  }
}

/// The buttons of `actions`, in the order of the life cycle.
class _Actions extends ConsumerWidget {
  const _Actions({required this.booking});

  final Booking booking;

  Future<void> _decide(BuildContext context, WidgetRef ref, {required bool accept}) async {
    final decision = await showDecisionSheet(context, accept: accept);
    if (decision == null || !context.mounted) return;
    final notifier = ref.read(bookingDetailProvider(booking.id).notifier);
    final failure = accept
        ? await notifier.accept(message: decision.message)
        : await notifier.refuse(reason: decision.reason, message: decision.message);
    if (!context.mounted) return;
    showMessage(context, failure?.message ?? (accept ? 'Demande acceptée.' : 'Demande refusée.'));
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final offline = ref.watch(isOfflineProvider);
    VoidCallback? online(VoidCallback action) => offline ? null : action;
    final id = booking.id;
    final buttons = <Widget>[
      if (booking.can(BookingAction.accept))
        PrimaryButton(label: 'Accepter la demande', onPressed: online(() => _decide(context, ref, accept: true))),
      if (booking.can(BookingAction.pay))
        PrimaryButton(
          label: 'Payer ${formatFcfa(amountToPay(booking))}',
          onPressed: online(() => context.push(AppRoutes.bookingPayment(id))),
        ),
      if (booking.can(BookingAction.checkIn))
        PrimaryButton(
          label: 'Faire l’état des lieux de départ',
          onPressed: online(() => context.push(AppRoutes.bookingInspection(id, 'check-in'))),
        ),
      if (booking.can(BookingAction.checkOut))
        PrimaryButton(
          label: 'Faire l’état des lieux de retour',
          onPressed: online(() => context.push(AppRoutes.bookingInspection(id, 'check-out'))),
        ),
      if (booking.checkedOutAt != null)
        SecondaryButton(
          label: 'Voir le bilan du retour',
          onPressed: () => context.push(AppRoutes.bookingReturn(id)),
        ),
      if (booking.checkedOutAt != null)
        SecondaryButton(
          label: 'Avis sur la location',
          onPressed: () => context.push(AppRoutes.bookingReview(id)),
        ),
      if (booking.can(BookingAction.requestChange))
        SecondaryButton(
          label: booking.role == BookingRole.owner ? 'Proposer une prolongation' : 'Modifier ou prolonger',
          onPressed: online(() => context.push(AppRoutes.bookingChange(id))),
        ),
      if (booking.can(BookingAction.openDispute))
        SecondaryButton(
          label: 'Signaler un problème',
          onPressed: online(() => context.push(AppRoutes.bookingDispute(id))),
        ),
      if (booking.disputeOpenedAt != null)
        SecondaryButton(
          label: booking.status == BookingStatus.disputed ? 'Suivre le litige' : 'Voir le litige',
          onPressed: () => context.push(AppRoutes.disputesOfBooking(id)),
        ),
      if (booking.can(BookingAction.refuse))
        DangerButton(label: 'Refuser la demande', onPressed: online(() => _decide(context, ref, accept: false))),
      if (booking.can(BookingAction.cancel))
        DangerButton(
          label: 'Annuler la réservation',
          onPressed: online(() => context.push(AppRoutes.bookingCancel(id))),
        ),
    ];
    if (buttons.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (offline) ...[
          const InfoNote('Connexion requise pour agir sur cette réservation. Rien n’est envoyé hors ligne.'),
          AppSpacing.gap12,
        ],
        for (var i = 0; i < buttons.length; i++) ...[if (i > 0) AppSpacing.gap8, buttons[i]],
      ],
    );
  }
}

