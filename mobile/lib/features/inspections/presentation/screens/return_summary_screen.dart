import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/models/status_tone.dart' as shared;
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../../shared/widgets/step_list.dart';
import '../../../../shared/widgets/tone_note.dart';
import '../../../bookings/domain/booking.dart';
import '../../../bookings/domain/booking_codes.dart';
import '../../../bookings/domain/booking_rules.dart';
import '../../../bookings/presentation/booking_detail_controller.dart';
import '../../../bookings/presentation/widgets/booking_widgets.dart';
import '../../../reviews/presentation/widgets/review_entry_points.dart';
import '../../domain/inspection.dart';
import '../../domain/inspection_rules.dart';
import '../return_summary_controller.dart';
import '../widgets/inspection_widgets.dart';

/// Screens 18 « Retour du véhicule », 26 « Retour avec frais » and 27
/// « Dommage signalé »: comparison, damages, fees and deposit, with the
/// renter's answer to the fees (MFC-08D, MFC-08E, D-056).
class ReturnSummaryScreen extends ConsumerWidget {
  const ReturnSummaryScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final summary = ref.watch(returnSummaryProvider(bookingId));
    final booking = ref.watch(bookingDetailProvider(bookingId)).value?.booking;
    final report = summary.value?.report;
    final isDamage = report != null && isDamageClaim(report);
    final background = isDamage ? context.tokens.surfaceMuted : context.colors.surface;
    return Scaffold(
      backgroundColor: background,
      appBar: AppHeader(title: isDamage ? 'Dommage signalé' : 'Retour du véhicule', backgroundColor: background),
      body: switch ((summary, booking)) {
        (AsyncData(:final value), final Booking booking) when value.report != null =>
          _Summary(overview: value, report: value.report!, booking: booking),
        (AsyncData(), final Booking _) => ErrorView(
            message: 'Le bilan sera disponible après l’état des lieux de retour.',
            onRetry: () => ref.invalidate(returnSummaryProvider(bookingId)),
          ),
        (AsyncError(:final error), _) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(returnSummaryProvider(bookingId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _Summary extends ConsumerStatefulWidget {
  const _Summary({required this.overview, required this.report, required this.booking});

  final InspectionOverview overview;
  final InspectionReport report;
  final Booking booking;

  @override
  ConsumerState<_Summary> createState() => _SummaryState();
}

class _SummaryState extends ConsumerState<_Summary> {
  bool _answering = false;

  InspectionReport get _report => widget.report;

  Booking get _booking => widget.booking;

  bool get _renter => _booking.role == BookingRole.renter;

  String _date(DateTime instant) => formatDateTime(bookingWallClock(instant, _booking.vehicle.timezone));

  Future<void> _accept() async {
    final confirmed = await confirmAction(
      context,
      title: 'Accepter les frais',
      message: _acceptMessage(),
      confirmLabel: 'Accepter',
    );
    if (!confirmed || !mounted) return;
    await _answer(() => ref.read(returnSummaryProvider(_booking.id).notifier).accept(), 'Frais acceptés.');
    if (!mounted || !_hasNow(ClaimStatus.accepted) || _report.outstandingAmount == 0) return;
    await context.push(AppRoutes.bookingFeesPayment(_booking.id));
  }

  String _acceptMessage() => [
        if (_report.retainedAmount > 0) '${formatFcfa(_report.retainedAmount)} seront retenus sur votre caution.',
        if (_report.refundedAmount > 0) 'Le reste vous est remboursé.',
        if (_report.outstandingAmount > 0) '${formatFcfa(_report.outstandingAmount)} restent à régler par Mobile Money.',
      ].join(' ');

  Future<void> _contest() async {
    final reason = await showReasonSheet(
      context,
      title: 'Contester les frais',
      message: 'La médiation Wayicar tranche sous 72\u00a0h. Vous ajoutez ensuite vos photos au dossier.',
      confirmLabel: 'Contester',
      hint: 'Le réservoir était déjà à moitié au départ…',
    );
    if (reason == null || !mounted) return;
    await _answer(
      () => ref.read(returnSummaryProvider(_booking.id).notifier).contest(reason),
      'Contestation envoyée. Ajoutez vos photos au dossier.',
    );
    if (!mounted || !_hasNow(ClaimStatus.contested)) return;
    await context.push(AppRoutes.bookingDispute(_booking.id));
  }

  /// Read from the provider: this widget is only rebuilt at the next frame.
  bool _hasNow(ClaimStatus status) =>
      ref.read(returnSummaryProvider(_booking.id)).value?.report?.claim?.status == status;

  Future<void> _answer(Future<AppFailure?> Function() call, String success) async {
    setState(() => _answering = true);
    final failure = await call();
    if (!mounted) return;
    setState(() => _answering = false);
    showMessage(context, failure?.message ?? success);
  }

  StatusCard _status() {
    final checkedOut = widget.overview.checkOut?.validatedAt;
    final claim = _report.claim;
    final fees = _report.lines.length;
    return switch (claim?.status) {
      null => StatusCard(
          large: true,
          title: 'Location terminée',
          subtitle: [
            if (checkedOut != null) formatWeekdayTime(bookingWallClock(checkedOut, _booking.vehicle.timezone)),
            ?_booking.vehicle.locationLabel,
          ].join(' · '),
        ),
      ClaimStatus.pendingResponse => StatusCard(
          large: true,
          tone: StatusTone.warning,
          title: 'Location terminée',
          subtitle: '$fees frais à vérifier avant la clôture',
        ),
      ClaimStatus.accepted => const StatusCard(large: true, title: 'Frais acceptés', subtitle: 'Location clôturée'),
      ClaimStatus.contested => const StatusCard(
          large: true,
          tone: StatusTone.warning,
          title: 'Frais contestés',
          subtitle: 'Médiation Wayicar sous 72 h',
        ),
      ClaimStatus.expired => const StatusCard(
          large: true,
          tone: StatusTone.warning,
          title: 'Frais appliqués',
          subtitle: 'Sans réponse dans le délai, la retenue a été appliquée.',
        ),
    };
  }

  int _covered(Inspection? inspection) {
    final photos = inspection?.photosByZone.keys.toSet() ?? const {};
    return widget.overview.requiredZones.where(photos.contains).length;
  }

  @override
  Widget build(BuildContext context) {
    final canRespond = _report.claim?.canRespond ?? false;
    return SafeArea(
      top: false,
      // The bar goes under the home indicator, the content does not.
      bottom: !canRespond,
      child: Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.screenMargin,
              AppSpacing.s8,
              AppSpacing.screenMargin,
              AppSpacing.s24,
            ),
            children: [
              for (final (index, section) in _sections().indexed) ...[if (index > 0) AppSpacing.gap20, section],
              if (!canRespond) ...[
                AppSpacing.gap8,
                SecondaryButton(
                  label: 'Retour à la réservation',
                  onPressed: () => leaveToBooking(context, _booking.id),
                ),
              ],
            ],
          ),
        ),
        if (canRespond) ActionBar(child: _answers()),
      ],
      ),
    );
  }

  /// Figma has the renter pay the fees; a decision has them withheld from the
  /// deposit first (D-001), so only what it does not cover is to pay.
  Widget _answers() {
    final offline = ref.watch(isOfflineProvider);
    final accept = offline || _answering ? null : _accept;
    final contest = offline || _answering ? null : _contest;
    final toPay = _report.outstandingAmount;
    if (isDamageClaim(_report)) {
      return Column(
        children: [
          SecondaryButton(
            label: toPay > 0 ? 'Accepter et payer ${formatFcfa(toPay)}' : 'Accepter le montant',
            onPressed: accept,
          ),
          AppSpacing.gap8,
          SecondaryButton(label: 'Contester avec mes photos', onPressed: contest),
        ],
      );
    }
    return Column(
      children: [
        PrimaryButton(
          label: toPay > 0 ? 'Valider et payer ${formatFcfa(toPay)}' : 'Valider les frais',
          isLoading: _answering,
          onPressed: accept,
        ),
        AppSpacing.gap8,
        GhostButton(label: 'Je conteste ces frais', onPressed: contest),
      ],
    );
  }

  List<Widget> _sections() {
    final claim = _report.claim;
    final checkOut = widget.overview.checkOut;
    final damages = checkOut?.damages ?? const <InspectionDamage>[];
    final isDamage = isDamageClaim(_report);
    final feeLines = _report.lines;
    return [
      if (isDamage && claim?.status == ClaimStatus.pendingResponse)
        _DamageNotice(title: _damageTitle(damages), text: _deadlineText() ?? 'Votre réponse est attendue.')
      else ...[
        _status(),
        if (_deadlineText() case final text?) _Notice(text),
      ],
      if (!isDamage)
        ComparisonTable(
          report: _report,
          photoCount: (_covered(widget.overview.checkIn), _covered(checkOut)),
          includedKm: _booking.includedKm,
        ),
      if (feeLines.isEmpty && damages.isEmpty) _NoDamage(ownerName: _booking.owner.firstName),
      for (final damage in damages) _DamageComparison(damage: damage, overview: widget.overview, booking: _booking),
      if (isDamage)
        _ClaimedAmount(report: _report, isRenter: _renter)
      else if (feeLines.isNotEmpty)
        SectionCard(
          title: 'Frais supplémentaires',
          titleGap: AppSpacing.s10,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: AppSpacing.s10,
            children: [
              for (final line in feeLines) FeeRow(claimLineLabel(line, damages), formatFcfa(line.amount)),
              const Divider(),
              FeeRow('Total des frais', formatFcfa(_report.totalAmount), emphasised: true),
            ],
          ),
        ),
      if (isDamage && claim != null) StepList.card(_steps(damages, claim)),
      if (feeLines.isNotEmpty && !isDamage && _report.outstandingAmount > 0) _FeesPayment(report: _report, isRenter: _renter),
      if (feeLines.isEmpty || (isDamage ? _report.outstandingAmount == 0 : _report.retainedAmount > 0))
        _Closing(report: _report, booking: _booking, date: _date),
      if (_report.outstandingAmount > 0 && claim?.status != ClaimStatus.pendingResponse)
        _Notice(
          '${formatFcfa(_report.outstandingAmount)} restent dus au-delà de la caution. '
          'Le support Wayicar ${_renter ? 'vous contactera' : 'contactera le locataire'}.',
        ),
      if (claim?.contestReason case final reason?) InfoNote('Motif de la contestation : « $reason »'),
      RateRentalPrompt(bookingId: _booking.id, counterpart: _booking.counterpart.firstName),
    ];
  }

  String _damageTitle(List<InspectionDamage> damages) {
    final byOwner = damages.isEmpty || damages.first.declaredBy == InspectionParty.owner;
    final author = byOwner ? _booking.owner.firstName : _booking.renter.firstName;
    return '$author signale un dommage';
  }

  String? _deadlineText() {
    final claim = _report.claim;
    if (claim == null || claim.status != ClaimStatus.pendingResponse) return null;
    final deadline = claim.deadline;
    if (deadline == null) return null;
    final by = formatDeadline(bookingWallClock(deadline, _booking.vehicle.timezone));
    return _renter
        ? 'Répondez avant le $by. Sans réponse, le montant sera considéré comme accepté.'
        : '${_booking.renter.firstName} a jusqu’au $by pour répondre. '
            'Sans réponse, le montant sera considéré comme accepté.';
  }

  List<StepItem> _steps(List<InspectionDamage> damages, ReturnClaim claim) {
    final signedAt = widget.overview.checkOut?.validatedAt;
    final photos = damages.fold(0, (count, damage) => count + damage.mediaIds.length);
    final isPending = claim.status == ClaimStatus.pendingResponse;
    final isContested = claim.status == ClaimStatus.contested;
    return [
      StepItem(
        'Signalement de ${_booking.owner.firstName}',
        StepProgress.done,
        detail: [
          if (signedAt != null) _date(signedAt),
          if (photos > 0) '$photos photo${photos > 1 ? 's' : ''}',
        ].join(' · '),
      ),
      StepItem(
        _renter ? 'Votre réponse' : 'Réponse de ${_booking.renter.firstName}',
        isPending ? StepProgress.current : StepProgress.done,
      ),
      StepItem(
        'Médiation Wayicar sous 72\u00a0h',
        isContested ? StepProgress.current : StepProgress.todo,
        detail: isContested ? null : 'Seulement en cas de contestation',
      ),
      const StepItem('Décision de Wayicar et paiement', StepProgress.todo),
    ];
  }
}

class _Notice extends StatelessWidget {
  const _Notice(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => ToneNote(text, icon: AppIcons.clock, tone: shared.StatusTone.warning);
}

/// « Délai » (Figma 27).
class _DamageNotice extends StatelessWidget {
  const _DamageNotice({required this.title, required this.text});

  final String title;
  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
        decoration: BoxDecoration(color: context.tokens.warningSoft, borderRadius: AppRadii.borderM),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: context.textStyles.labelMedium?.copyWith(color: context.tokens.warning)),
            AppSpacing.gap4,
            Text(text, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.neutral)),
          ],
        ),
      );
}

/// « Constat » (Figma 18).
class _NoDamage extends StatelessWidget {
  const _NoDamage({required this.ownerName});

  final String ownerName;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
        decoration: BoxDecoration(color: context.tokens.brandSoft, borderRadius: AppRadii.borderM),
        child: Row(
          children: [
            AppIcon(AppIcons.shieldCheck, color: context.colors.onPrimaryContainer),
            const SizedBox(width: AppSpacing.s10),
            Expanded(
              child: Text(
                'Aucun nouveau dommage constaté par $ownerName.',
                style: context.textStyles.labelMedium?.copyWith(color: context.colors.onPrimaryContainer),
              ),
            ),
          ],
        ),
      );
}

/// Figma 27: the photos of departure and return side by side, then the words
/// of the one who reports. The red circle of the frame is not in the API.
class _DamageComparison extends StatelessWidget {
  const _DamageComparison({required this.damage, required this.overview, required this.booking});

  final InspectionDamage damage;
  final InspectionOverview overview;
  final Booking booking;

  @override
  Widget build(BuildContext context) {
    final author = damage.declaredBy == InspectionParty.owner ? booking.owner.firstName : booking.renter.firstName;
    final before = overview.checkIn?.photosByZone[damage.zone];
    final after = damage.mediaIds.isEmpty ? null : overview.checkOut?.mediaById(damage.mediaIds.first);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('${damage.type.label} · ${damage.zone.label}', style: context.textStyles.titleMedium),
        AppSpacing.gap8,
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: _DatedPhoto('Départ', before, timezone: booking.vehicle.timezone)),
            AppSpacing.gap8,
            Expanded(child: _DatedPhoto('Retour', after, timezone: booking.vehicle.timezone)),
          ],
        ),
        AppSpacing.gap20,
        Container(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
          decoration: BoxDecoration(
            color: context.colors.surface,
            borderRadius: AppRadii.bulleRecue,
            border: Border.all(color: context.tokens.divider),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(author, style: context.textStyles.labelSmall),
              AppSpacing.gap4,
              Text(damage.description, style: context.textStyles.bodyMedium),
            ],
          ),
        ),
      ],
    );
  }
}

class _DatedPhoto extends StatelessWidget {
  const _DatedPhoto(this.label, this.media, {required this.timezone});

  final String label;
  final InspectionMedia? media;
  final String? timezone;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ClipRRect(
            borderRadius: AppRadii.borderM,
            child: media == null
                ? Container(height: AppSizes.damagePhotoHeight, color: context.tokens.neutralSoft)
                : PrivatePhoto(url: media!.url, height: AppSizes.damagePhotoHeight, semanticLabel: label),
          ),
          const SizedBox(height: AppSpacing.s6),
          Text(
            [label, if (media?.receivedAt case final at?) formatShortDay(bookingWallClock(at, timezone))].join(' · '),
            style: context.textStyles.labelSmall?.copyWith(color: context.tokens.neutral),
          ),
        ],
      );
}

/// « Montant demandé » (Figma 27).
class _ClaimedAmount extends StatelessWidget {
  const _ClaimedAmount({required this.report, required this.isRenter});

  final InspectionReport report;
  final bool isRenter;

  @override
  Widget build(BuildContext context) => SectionCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            FeeRow('Montant demandé', formatFcfa(report.totalAmount), amountStyle: context.textStyles.labelLarge),
            const SizedBox(height: AppSpacing.s10),
            Text(_text(), style: context.textStyles.bodySmall),
          ],
        ),
      );

  String _text() {
    if (!isRenter) return 'Ce montant vous revient si le locataire l’accepte ou ne répond pas.';
    if (report.outstandingAmount == 0) return 'Si vous acceptez, ce montant est retenu sur votre caution.';
    if (report.retainedAmount == 0) {
      return 'Si vous acceptez, vous le réglez par Mobile Money via notre partenaire de paiement.';
    }
    return 'Si vous acceptez, ${formatFcfa(report.retainedAmount)} sont retenus sur votre caution et vous réglez '
        'le reste par Mobile Money.';
  }
}

/// « Paiement des frais » (Figma 26).
class _FeesPayment extends StatelessWidget {
  const _FeesPayment({required this.report, required this.isRenter});

  final InspectionReport report;
  final bool isRenter;

  @override
  Widget build(BuildContext context) => _GreyBox(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Paiement des frais', style: context.textStyles.titleMedium),
            const SizedBox(height: AppSpacing.s10),
            Text(
              isRenter
                  ? 'Après votre validation, vous réglez ${formatFcfa(report.outstandingAmount)} par Mobile Money, '
                      'via notre partenaire de paiement.'
                  : 'Le locataire règle ${formatFcfa(report.outstandingAmount)} par Mobile Money.',
              style: context.textStyles.bodySmall?.copyWith(color: context.tokens.neutral),
            ),
          ],
        ),
      );
}

/// « Clôture » (Figma 18): what becomes of the deposit, when there is one.
class _Closing extends StatelessWidget {
  const _Closing({required this.report, required this.booking, required this.date});

  static const _releaseDelay = Duration(hours: 48);

  final InspectionReport report;
  final Booking booking;
  final String Function(DateTime) date;

  bool get _isRenter => booking.role == BookingRole.renter;

  @override
  Widget build(BuildContext context) {
    final hasDeposit = report.depositAmount > 0;
    return _GreyBox(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AppIcon(AppIcons.wallet, size: AppSizes.iconL, color: context.colors.onSurface),
          AppSpacing.gap12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(hasDeposit ? _depositTitle : 'Rien de plus à payer', style: context.textStyles.labelLarge),
                AppSpacing.gap4,
                if (report.retainedAmount > 0) ...[
                  FeeRow('Retenu pour les frais', '−${formatFcfa(report.retainedAmount)}'),
                  AppSpacing.gap4,
                  FeeRow(_isRenter ? 'Remboursé' : 'Rendu au locataire', formatFcfa(report.refundedAmount), emphasised: true),
                  AppSpacing.gap4,
                ],
                Text(
                  hasDeposit ? _depositNote : _closedNote,
                  style: context.textStyles.bodySmall?.copyWith(color: context.tokens.neutral),
                ),
                if (report.claim == null) ...[
                  AppSpacing.gap4,
                  const Align(
                    alignment: Alignment.centerLeft,
                    child: StatusBadge(label: 'Clôturée', tone: shared.StatusTone.neutral),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  String get _depositTitle => '${_isRenter ? 'Votre caution' : 'Caution'} de ${formatFcfa(report.depositAmount)}';

  String get _closedNote => 'Location clôturée sans frais supplémentaires. '
      '${_isRenter ? '${booking.owner.firstName} est payé' : 'Vous êtes payé'} par notre partenaire de paiement.';

  String get _depositNote {
    final checkedOut = booking.checkedOutAt;
    return switch (report.claim?.status) {
      null when checkedOut != null =>
        'Remboursée au plus tard le ${date(checkedOut.add(_releaseDelay))}, sans contestation.',
      ClaimStatus.pendingResponse => _isRenter ? 'Sous 48\u00a0h après votre validation.' : 'Après la réponse du locataire.',
      ClaimStatus.contested => 'Bloquée jusqu’à la décision de la médiation.',
      _ => 'Remboursement en cours.',
    };
  }
}

class _GreyBox extends StatelessWidget {
  const _GreyBox({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
        padding: AppSpacing.screenPadding,
        decoration: BoxDecoration(color: context.tokens.surfaceMuted, borderRadius: AppRadii.borderL),
        child: child,
      );
}
