import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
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
    return Scaffold(
      appBar: const AppHeader(title: 'Retour du véhicule'),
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
      message: '${formatFcfa(_report.retainedAmount)} seront retenus sur votre caution. Le reste vous est remboursé.',
      confirmLabel: 'Accepter',
    );
    if (!confirmed || !mounted) return;
    await _answer(() => ref.read(returnSummaryProvider(_booking.id).notifier).accept(), 'Frais acceptés.');
  }

  Future<void> _contest() async {
    final reason = await showReasonSheet(
      context,
      title: 'Contester les frais',
      message: 'Votre caution reste bloquée pendant la médiation Wayicar, sous 72 h.',
      confirmLabel: 'Contester',
      hint: 'Le réservoir était déjà à moitié au départ…',
    );
    if (reason == null || !mounted) return;
    await _answer(
      () => ref.read(returnSummaryProvider(_booking.id).notifier).contest(reason),
      'Contestation envoyée. Wayicar vous recontacte sous 72 h.',
    );
  }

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
          subtitle: checkedOut == null ? null : _date(checkedOut),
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
    final claim = _report.claim;
    final checkOut = widget.overview.checkOut;
    final damages = checkOut?.damages ?? const <InspectionDamage>[];
    final offline = ref.watch(isOfflineProvider);
    final canRespond = claim?.canRespond ?? false;
    final ownerName = _booking.owner.firstName;
    final sections = <Widget>[
      _status(),
      if (claim?.status == ClaimStatus.pendingResponse && claim?.deadline != null)
        _Notice(
          _renter
              ? 'Répondez avant le ${_date(claim!.deadline!)}. Sans réponse, la retenue sera appliquée.'
              : '${_booking.renter.firstName} a jusqu’au ${_date(claim!.deadline!)} pour répondre. '
                  'Sans réponse, la retenue sera appliquée.',
        ),
      SectionCard(
        child: ComparisonTable(
          report: _report,
          photoCount: (_covered(widget.overview.checkIn), _covered(checkOut)),
        ),
      ),
      if (damages.isEmpty)
        Row(
          children: [
            AppIcon(AppIcons.shieldCheck, size: AppSizes.iconM, color: context.colors.primary),
            AppSpacing.gap12,
            Expanded(
              child: Text('Aucun nouveau dommage constaté par $ownerName.', style: context.textStyles.bodyMedium),
            ),
          ],
        )
      else
        for (final damage in damages)
          _DamageComparison(damage: damage, overview: widget.overview, booking: _booking, date: _date),
      if (_report.lines.isNotEmpty)
        SectionCard(
          title: 'Frais supplémentaires',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final line in _report.lines) FeeRow(claimLineLabel(line, damages), formatFcfa(line.amount)),
              const Divider(),
              FeeRow('Total des frais', formatFcfa(_report.totalAmount), emphasised: true),
            ],
          ),
        ),
      if (_report.depositAmount > 0) _DepositCard(report: _report, booking: _booking, date: _date),
      if (_report.outstandingAmount > 0)
        _Notice(
          'Les frais dépassent la caution : ${formatFcfa(_report.outstandingAmount)} restent dus. '
          'Le support Wayicar ${_renter ? 'vous' : 'le locataire'} contactera.',
        ),
      if (claim?.contestReason case final reason?) InfoNote('Motif de la contestation : « $reason »'),
      RateRentalPrompt(bookingId: _booking.id),
    ];
    return SafeArea(
      top: false,
      child: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.screenMargin,
                AppSpacing.s16,
                AppSpacing.screenMargin,
                AppSpacing.s24,
              ),
              children: [
                for (var i = 0; i < sections.length; i++) ...[if (i > 0) AppSpacing.gap16, sections[i]],
              ],
            ),
          ),
          ActionBar(
            children: canRespond
                ? [
                    PrimaryButton(
                      label: 'Accepter les frais',
                      isLoading: _answering,
                      onPressed: offline || _answering ? null : _accept,
                    ),
                    SecondaryButton(label: 'Contester les frais', onPressed: offline || _answering ? null : _contest),
                  ]
                : [
                    PrimaryButton(label: 'Retour à la réservation', onPressed: () => leaveToBooking(context, _booking.id)),
                  ],
          ),
        ],
      ),
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(AppSpacing.s12),
        decoration: BoxDecoration(color: context.tokens.warningSoft, borderRadius: AppRadii.borderM),
        child: Text(text, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.warning)),
      );
}

/// Screen 27: the damage, departure and return photos side by side, and the
/// owner's words.
class _DamageComparison extends StatelessWidget {
  const _DamageComparison({required this.damage, required this.overview, required this.booking, required this.date});

  final InspectionDamage damage;
  final InspectionOverview overview;
  final Booking booking;
  final String Function(DateTime) date;

  @override
  Widget build(BuildContext context) {
    final before = overview.checkIn?.photosByZone[damage.zone];
    final after = damage.mediaIds.isEmpty ? null : overview.checkOut?.mediaById(damage.mediaIds.first);
    final author = damage.declaredBy == InspectionParty.owner ? booking.owner.firstName : booking.renter.firstName;
    Widget photo(String label, InspectionMedia? media) => Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ClipRRect(
                borderRadius: AppRadii.borderS,
                child: media == null
                    ? Container(height: AppSizes.damagePhotoHeight, color: context.tokens.surfaceMuted)
                    : PrivatePhoto(url: media.url, height: AppSizes.damagePhotoHeight, semanticLabel: label),
              ),
              AppSpacing.gap4,
              Text(
                [label, if (media?.receivedAt case final at?) date(at)].join(' · '),
                style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
              ),
            ],
          ),
        );
    return SectionCard(
      title: '${damage.type.label} · ${damage.zone.label}',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [photo('Départ', before), AppSpacing.gap8, photo('Retour', after)],
          ),
          AppSpacing.gap12,
          Text(author, style: context.textStyles.labelLarge),
          AppSpacing.gap2,
          Text(damage.description, style: context.textStyles.bodyMedium),
          if (damage.estimatedAmount case final amount?) ...[
            AppSpacing.gap8,
            FeeRow('Montant demandé', formatFcfa(amount), emphasised: true),
          ],
        ],
      ),
    );
  }
}

/// The deposit: what is kept for the fees and what goes back (screen 26).
class _DepositCard extends StatelessWidget {
  const _DepositCard({required this.report, required this.booking, required this.date});

  final InspectionReport report;
  final Booking booking;
  final String Function(DateTime) date;

  static const _releaseDelay = Duration(hours: 48);

  @override
  Widget build(BuildContext context) {
    final renter = booking.role == BookingRole.renter;
    final title = renter ? 'Votre caution de ${formatFcfa(report.depositAmount)}' : 'Caution de ${formatFcfa(report.depositAmount)}';
    final checkedOut = booking.checkedOutAt;
    final note = switch (report.claim?.status) {
      null when checkedOut != null => 'Remboursée au plus tard le ${date(checkedOut.add(_releaseDelay))}, sans contestation.',
      ClaimStatus.pendingResponse => renter ? 'Sous 48 h après votre validation.' : 'Après la réponse du locataire.',
      ClaimStatus.contested => 'Bloquée jusqu’à la décision de la médiation.',
      _ => 'Remboursement en cours.',
    };
    return SectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              AppIcon(AppIcons.wallet, size: AppSizes.iconL, color: context.colors.primary),
              AppSpacing.gap12,
              Expanded(child: Text(title, style: context.textStyles.labelLarge)),
            ],
          ),
          AppSpacing.gap8,
          if (report.retainedAmount > 0) ...[
            FeeRow('Retenu pour les frais', '−${formatFcfa(report.retainedAmount)}'),
            FeeRow(renter ? 'Remboursé' : 'Rendu au locataire', formatFcfa(report.refundedAmount), emphasised: true),
          ],
          Text(note, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted)),
        ],
      ),
    );
  }
}
