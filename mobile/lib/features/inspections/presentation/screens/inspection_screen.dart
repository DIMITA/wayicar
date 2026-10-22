import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../bookings/domain/booking.dart';
import '../../../bookings/domain/booking_codes.dart';
import '../../../bookings/domain/booking_rules.dart';
import '../../../bookings/presentation/booking_detail_controller.dart';
import '../../../bookings/presentation/widgets/booking_widgets.dart';
import '../../../contracts/presentation/widgets/contract_widgets.dart';
import '../../domain/inspection.dart';
import '../../domain/inspection_rules.dart';
import '../../domain/inspections_repository.dart';
import '../inspection_controller.dart';
import '../widgets/damage_sheet.dart';
import '../widgets/inspection_widgets.dart';

/// Screen 17 « Remise du véhicule », and its return counterpart: guided
/// photos, readings, damages, then the validation of both parties, which
/// starts or ends the rental (MFC-08A, MFC-08B).
class InspectionScreen extends ConsumerStatefulWidget {
  const InspectionScreen({super.key, required this.bookingId, required this.phase});

  final String bookingId;
  final InspectionPhase phase;

  @override
  ConsumerState<InspectionScreen> createState() => _InspectionScreenState();
}

class _InspectionScreenState extends ConsumerState<InspectionScreen> {
  InspectionKey get _key => (bookingId: widget.bookingId, phase: widget.phase);

  @override
  void initState() {
    super.initState();
    unawaited(Future.microtask(() => ref.read(inspectionProvider(_key).notifier).load()));
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(inspectionProvider(_key));
    final booking = ref.watch(bookingDetailProvider(widget.bookingId)).value?.booking;
    // Photos taken offline leave as soon as the network is back (D-057).
    ref.listen(isOfflineProvider, (wasOffline, offline) {
      if (wasOffline == true && !offline) unawaited(ref.read(inspectionProvider(_key).notifier).uploadQueue());
    });
    final inspection = state.inspection;
    return Scaffold(
      appBar: AppHeader(
        title: widget.phase == InspectionPhase.checkIn ? 'Remise du véhicule' : 'Restitution du véhicule',
      ),
      body: switch ((inspection, booking)) {
        (final Inspection inspection, final Booking booking) =>
          _InspectionBody(inspectionKey: _key, state: state, inspection: inspection, booking: booking),
        _ when state.loadFailure != null => _Blocked(
            failure: state.loadFailure!,
            bookingId: widget.bookingId,
            onRetry: () => ref.read(inspectionProvider(_key).notifier).load(),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

/// The inspection cannot open yet (MFC-05E prerequisites): says why and,
/// for an unsigned contract, leads to the document to sign.
class _Blocked extends StatelessWidget {
  const _Blocked({required this.failure, required this.bookingId, required this.onRetry});

  static const _contractNotSigned = 'CONTRACT_NOT_SIGNED';

  final AppFailure failure;
  final String bookingId;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => ListView(
        padding: AppSpacing.screenPadding,
        children: [
          StatusCard(title: 'État des lieux pas encore possible', subtitle: failure.message, tone: StatusTone.warning),
          AppSpacing.gap16,
          if (failure.code == _contractNotSigned) ...[
            OpenBlockingContractButton(bookingId: bookingId),
            AppSpacing.gap8,
          ],
          GhostButton(label: 'Réessayer', onPressed: onRetry),
        ],
      );
}

class _InspectionBody extends ConsumerStatefulWidget {
  const _InspectionBody({
    required this.inspectionKey,
    required this.state,
    required this.inspection,
    required this.booking,
  });

  final InspectionKey inspectionKey;
  final InspectionState state;
  final Inspection inspection;
  final Booking booking;

  @override
  ConsumerState<_InspectionBody> createState() => _InspectionBodyState();
}

class _InspectionBodyState extends ConsumerState<_InspectionBody> {
  late final _mileage = TextEditingController(text: widget.inspection.mileageKm?.toString() ?? '');
  final _mileageFocus = FocusNode();
  String? _mileageError;
  bool _signing = false;

  InspectionController get _controller => ref.read(inspectionProvider(widget.inspectionKey).notifier);

  Inspection get _inspection => widget.inspection;

  InspectionPhase get _phase => widget.inspectionKey.phase;

  String get _counterpart => widget.booking.counterpart.firstName;

  bool get _editable => _inspection.canEdit;

  @override
  void initState() {
    super.initState();
    _mileageFocus.addListener(() {
      if (!_mileageFocus.hasFocus) unawaited(_saveMileage());
    });
  }

  @override
  void didUpdateWidget(_InspectionBody old) {
    super.didUpdateWidget(old);
    final mileage = _inspection.mileageKm?.toString() ?? '';
    if (!_mileageFocus.hasFocus && _mileage.text != mileage) _mileage.text = mileage;
  }

  @override
  void dispose() {
    _mileage.dispose();
    _mileageFocus.dispose();
    super.dispose();
  }

  void _show(AppFailure? failure, [String? success]) {
    if (!mounted) return;
    if (failure != null) {
      showMessage(context, failure.message);
    } else if (success != null) {
      showMessage(context, success);
    }
  }

  /// Shared by the focus loss and the validation, so the value is sent once.
  Future<void>? _savingMileage;

  Future<void> _saveMileage() => _savingMileage ??= _sendMileage().whenComplete(() => _savingMileage = null);

  Future<void> _sendMileage() async {
    if (_mileage.text.isEmpty || parseMileage(_mileage.text) == _inspection.mileageKm) return;
    final error = validateMileage(_mileage.text);
    setState(() => _mileageError = error);
    if (error != null) return;
    _show(await _controller.saveReadings(ReadingsUpdate(mileageKm: parseMileage(_mileage.text))));
  }

  Future<void> _onZone(InspectionZone zone) async {
    final photo = _inspection.photosByZone[zone];
    if (photo == null && !_editable) return;
    if (photo != null) {
      if (!photo.mine || !_editable) {
        await _preview(photo);
        return;
      }
      final replace = await confirmAction(
        context,
        title: 'Reprendre la photo',
        message: 'La photo « ${zone.label} » sera remplacée par une nouvelle.',
        confirmLabel: 'Reprendre',
      );
      if (!replace || !mounted) return;
      final failure = await _controller.removeMedia(photo.id);
      if (failure != null) return _show(failure);
    }
    _show(await _controller.capture(zone));
  }

  Future<void> _preview(InspectionMedia photo) => showDialog<void>(
        context: context,
        builder: (context) => Dialog(
          clipBehavior: Clip.antiAlias,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              PrivatePhoto(url: photo.url, semanticLabel: 'Photo ${photo.zone.label}'),
              Padding(
                padding: const EdgeInsets.all(AppSpacing.s12),
                child: Text(
                  [
                    photo.zone.label,
                    if (photo.receivedAt case final at?)
                      formatDateTime(bookingWallClock(at, widget.booking.vehicle.timezone)),
                  ].join(' · '),
                  style: context.textStyles.bodySmall,
                ),
              ),
            ],
          ),
        ),
      );

  Future<void> _declareDamage() async {
    final draft = await showDamageSheet(
      context,
      photos: _inspection.media.where((item) => item.isPhoto).toList(),
      withAmount: _phase == InspectionPhase.checkOut && widget.booking.role == BookingRole.owner,
      takePhoto: _controller.captureForDamage,
    );
    if (draft == null || !mounted) return;
    _show(await _controller.declareDamage(draft), 'Dommage signalé à $_counterpart.');
  }

  Future<void> _withdraw(InspectionDamage damage) async {
    final confirmed = await confirmAction(
      context,
      title: 'Retirer ce dommage',
      message: '« ${damage.description} » ne figurera plus sur l’état des lieux.',
      confirmLabel: 'Retirer',
    );
    if (confirmed && mounted) _show(await _controller.withdrawDamage(damage.id));
  }

  Future<void> _sign() async {
    setState(() => _signing = true);
    // A mileage typed just before must reach the version being signed.
    await _saveMileage();
    if (!mounted) return;
    final failure = await _controller.sign();
    if (!mounted) return;
    setState(() => _signing = false);
    if (failure != null) return _show(failure);
    final validated = ref.read(inspectionProvider(widget.inspectionKey)).inspection?.status.locked ?? false;
    if (!validated) return _show(null, 'État des lieux validé. $_counterpart doit le valider à son tour.');
    if (_phase == InspectionPhase.checkIn) {
      _show(null, 'État des lieux validé : la location commence.');
      leaveToBooking(context, widget.booking.id);
    } else {
      _show(null, 'Retour enregistré.');
      context.pushReplacement(AppRoutes.bookingReturn(widget.booking.id));
    }
  }

  Future<void> _refuse() async {
    final reason = await showReasonSheet(
      context,
      title: 'Signaler une erreur',
      message: 'Les validations sont effacées. Corrigez l’état des lieux ensemble avant de le valider.',
      confirmLabel: 'Envoyer',
    );
    if (reason != null && mounted) _show(await _controller.refuse(reason), 'Votre remarque est envoyée à $_counterpart.');
  }

  Widget _statusCard() {
    final timezone = widget.booking.vehicle.timezone;
    return switch (progressOf(_inspection)) {
      InspectionProgress.validated => StatusCard(
          title: 'État des lieux validé',
          subtitle: [
            'Par vous et $_counterpart',
            if (_inspection.validatedAt case final at?) formatDateTime(bookingWallClock(at, timezone)),
          ].join(' · '),
        ),
      InspectionProgress.refused => StatusCard(
          title: _inspection.refusal?.party == partyOf(widget.booking.role)
              ? 'Vous avez signalé une erreur'
              : '$_counterpart a signalé une erreur',
          subtitle: _inspection.refusal?.reason,
          tone: StatusTone.warning,
        ),
      _ when counterpartSigned(_inspection, widget.booking.role) => StatusCard(
          title: '$_counterpart a validé l’état des lieux',
          subtitle: 'Vérifiez-le sur le véhicule, puis validez-le à votre tour.',
        ),
      _ => StatusCard(
          title: 'Faites le tour du véhicule avec $_counterpart',
          subtitle: 'Toute modification efface les validations déjà données.',
          tone: StatusTone.neutral,
        ),
    };
  }

  List<Widget> _uploadNotes() {
    final state = widget.state;
    final count = state.queue.length;
    return [
      if (count > 0) ...[
        InfoNote(
          state.uploading
              ? 'Envoi de $count photo${count > 1 ? 's' : ''}… ${(state.progress * 100).round()} %'
              : '$count photo${count > 1 ? 's' : ''} en attente d’envoi. '
                  '${count > 1 ? 'Elles partiront' : 'Elle partira'} dès le retour du réseau.',
        ),
        if (!state.uploading) GhostButton(label: 'Réessayer l’envoi', onPressed: _controller.uploadQueue),
      ],
      if (state.failure case final failure? when !failure.isNetwork)
        Text(failure.message, style: context.textStyles.bodySmall?.copyWith(color: context.colors.error)),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final state = widget.state;
    final zones = state.requiredZones;
    final pending = {for (final photo in state.queue) photo.zone: photo.path};
    final offline = ref.watch(isOfflineProvider);
    final tokens = context.tokens;
    final readingsTitle = _phase == InspectionPhase.checkIn ? 'Relevés au départ' : 'Relevés au retour';
    final damageSubtitle = switch ((_phase, widget.booking.role)) {
      (InspectionPhase.checkIn, _) => 'Ce qui est noté maintenant ne vous sera pas reproché au retour.',
      (InspectionPhase.checkOut, BookingRole.owner) => 'Décrivez, photographiez et chiffrez les dégâts constatés.',
      _ => 'Notez tout dommage constaté au retour, photo à l’appui.',
    };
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
                _statusCard(),
                AppSpacing.gap24,
                Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Expanded(child: Text('Photos du véhicule', style: context.textStyles.titleLarge)),
                    AppSpacing.gap8,
                    Text('${state.coveredZones} / ${zones.length}', style: context.textStyles.labelLarge),
                  ],
                ),
                AppSpacing.gap4,
                Text(
                  'Faites le tour du véhicule. Les photos sont horodatées et partagées avec $_counterpart.',
                  style: context.textStyles.bodySmall?.copyWith(color: tokens.textMuted),
                ),
                AppSpacing.gap12,
                ZoneGrid(
                  zones: zones,
                  photos: _inspection.photosByZone,
                  pending: pending,
                  onTap: _editable || _inspection.photosByZone.isNotEmpty ? _onZone : null,
                ),
                for (final note in _uploadNotes()) ...[AppSpacing.gap8, note],
                AppSpacing.gap24,
                Text(readingsTitle, style: context.textStyles.titleLarge),
                AppSpacing.gap12,
                AppTextField(
                  controller: _mileage,
                  label: 'Kilométrage',
                  hint: '48 210',
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  suffix: const Text('km'),
                  errorText: _mileageError,
                  readOnly: !_editable || offline,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _mileageFocus.unfocus(),
                  focusNode: _mileageFocus,
                ),
                AppSpacing.gap16,
                Text('Niveau de carburant', style: context.textStyles.labelLarge),
                AppSpacing.gap8,
                FuelLevelSelector(
                  selected: _inspection.fuelLevel,
                  onSelected: !_editable || offline
                      ? null
                      : (level) async => _show(await _controller.saveReadings(ReadingsUpdate(fuelLevel: level))),
                ),
                AppSpacing.gap16,
                Text('Clés, papiers et accessoires', style: context.textStyles.labelLarge),
                AppSpacing.gap8,
                AccessoryChips(
                  catalog: state.accessoryCatalog,
                  selected: _inspection.accessories,
                  onChanged: !_editable || offline
                      ? null
                      : (accessories) async =>
                          _show(await _controller.saveReadings(ReadingsUpdate(accessories: accessories))),
                ),
                AppSpacing.gap24,
                if (_editable)
                  DamageEntryCard(
                    title: 'Signaler une rayure ou un choc',
                    subtitle: damageSubtitle,
                    onTap: offline ? null : _declareDamage,
                  ),
                for (final damage in _inspection.damages) ...[
                  AppSpacing.gap8,
                  DamageTile(
                    damage: damage,
                    onWithdraw: damage.mine && _editable && !offline ? () => _withdraw(damage) : null,
                  ),
                ],
              ],
            ),
          ),
          _ActionBar(
            inspection: _inspection,
            booking: widget.booking,
            phase: _phase,
            signing: _signing,
            offline: offline,
            onSign: _sign,
            onRefuse: _refuse,
          ),
        ],
      ),
    );
  }
}

/// Bottom bar of screen 17: the other party's validation, then the action.
class _ActionBar extends StatelessWidget {
  const _ActionBar({
    required this.inspection,
    required this.booking,
    required this.phase,
    required this.signing,
    required this.offline,
    required this.onSign,
    required this.onRefuse,
  });

  final Inspection inspection;
  final Booking booking;
  final InspectionPhase phase;
  final bool signing;
  final bool offline;
  final VoidCallback onSign;
  final VoidCallback onRefuse;

  @override
  Widget build(BuildContext context) {
    final counterpart = booking.counterpart.firstName;
    final progress = progressOf(inspection);
    final children = <Widget>[
      if (progress == InspectionProgress.validated)
        PrimaryButton(
          label: phase == InspectionPhase.checkIn ? 'Retour à la réservation' : 'Voir le bilan du retour',
          onPressed: phase == InspectionPhase.checkIn
              ? () => leaveToBooking(context, booking.id)
              : () => context.push(AppRoutes.bookingReturn(booking.id)),
        )
      else ...[
        if (counterpartSigned(inspection, booking.role))
          Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.check, size: AppSizes.iconS, color: context.colors.primary),
              AppSpacing.gap4,
              Flexible(
                child: Text(
                  '$counterpart a validé l’état des lieux',
                  style: context.textStyles.bodySmall,
                  textAlign: TextAlign.center,
                ),
              ),
            ],
          ),
        if (progress == InspectionProgress.toComplete)
          Text(
            missingSummary(inspection.missing),
            style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
            textAlign: TextAlign.center,
          ),
        if (progress == InspectionProgress.waitingOther)
          Text(
            'En attente de la validation de $counterpart.',
            style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
            textAlign: TextAlign.center,
          ),
        if (offline)
          Text(
            'Connexion requise pour valider : la validation est horodatée par Wayicar.',
            style: context.textStyles.bodySmall?.copyWith(color: context.tokens.textMuted),
            textAlign: TextAlign.center,
          ),
        PrimaryButton(
          label: signLabel(phase, booking.role),
          isLoading: signing,
          onPressed: inspection.canSign && !offline && !signing ? onSign : null,
        ),
        if (counterpartSigned(inspection, booking.role) && !inspection.signedByMe)
          GhostButton(label: 'Signaler une erreur', onPressed: offline ? null : onRefuse),
      ],
    ];
    return ActionBar(children: children);
  }
}
