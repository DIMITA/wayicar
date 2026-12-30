import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/icon_field.dart';
import '../../../../shared/widgets/labelled_field.dart';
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
      backgroundColor: context.tokens.surfaceMuted,
      appBar: AppHeader(
        backgroundColor: context.tokens.surfaceMuted,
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
  late final _mileage = TextEditingController(text: _readMileage());
  late final _comment = TextEditingController(text: _savedComment);
  final _mileageFocus = FocusNode();
  final _commentFocus = FocusNode();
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
    _mileageFocus.addListener(_onMileageFocus);
    _commentFocus.addListener(() {
      if (!_commentFocus.hasFocus) unawaited(_saveComment());
    });
  }

  @override
  void didUpdateWidget(_InspectionBody old) {
    super.didUpdateWidget(old);
    if (!_mileageFocus.hasFocus && _mileageError == null) _mileage.text = _readMileage();
    if (!_commentFocus.hasFocus && _comment.text != _savedComment) _comment.text = _savedComment;
  }

  /// « 48 210 km » at rest, digits alone while typing.
  String _readMileage() => switch (widget.inspection.mileageKm) {
        final mileage? => '${formatThousands(mileage)}\u00a0km',
        null => '',
      };

  String get _savedComment => _inspection.notes[partyOf(widget.booking.role)] ?? '';

  void _onMileageFocus() {
    if (!_mileageFocus.hasFocus) {
      unawaited(_saveMileage());
    } else if (_editable) {
      _mileage.text = _typedMileage;
    }
  }

  String get _typedMileage => _mileage.text.replaceAll(RegExp('[^0-9]'), '');

  @override
  void dispose() {
    _mileage.dispose();
    _mileageFocus.dispose();
    _comment.dispose();
    _commentFocus.dispose();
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

  /// The last reading being sent: the button waits for it before judging.
  Future<AppFailure?>? _sendingReadings;

  Future<AppFailure?> _saveReadings(ReadingsUpdate update) => _sendingReadings = _controller.saveReadings(update);

  Future<void> _sendMileage() async {
    final typed = _typedMileage;
    if (typed.isEmpty) return;
    final error = validateMileage(typed);
    setState(() => _mileageError = error);
    if (error != null) return;
    final mileage = parseMileage(typed);
    if (mileage == _inspection.mileageKm) {
      if (!_mileageFocus.hasFocus) _mileage.text = _readMileage();
      return;
    }
    _show(await _saveReadings(ReadingsUpdate(mileageKm: mileage)));
  }

  Future<void> _saveComment() async {
    final comment = _comment.text.trim();
    if (!_editable || comment == _savedComment) return;
    _show(await _saveReadings(ReadingsUpdate(notes: comment)));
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
    // What was typed just before must reach the version being signed.
    await _saveMileage();
    await _saveComment();
    await _sendingReadings;
    if (!mounted) return;
    // Not rebuilt yet: the widget still holds the version before the save.
    final current = ref.read(inspectionProvider(widget.inspectionKey)).inspection ?? _inspection;
    if (progressOf(current) == InspectionProgress.toComplete) {
      setState(() => _signing = false);
      // A refused mileage already says why under its field.
      if (_mileageError == null) showMessage(context, missingSummary(current.missing));
      return;
    }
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
          subtitle: 'Vérifiez-le, puis validez-le à votre tour.',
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
    final readingsTitle = _phase == InspectionPhase.checkIn ? 'Relevés au départ' : 'Relevés au retour';
    final damageSubtitle = switch ((_phase, widget.booking.role)) {
      (InspectionPhase.checkIn, _) => 'Ce qui est noté maintenant ne vous sera pas reproché au retour.',
      (InspectionPhase.checkOut, BookingRole.owner) => 'Décrivez, photographiez et chiffrez les dégâts constatés.',
      _ => 'Notez tout dommage constaté au retour, photo à l’appui.',
    };
    final readingsLocked = !_editable || offline;
    return Column(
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
              _statusCard(),
              AppSpacing.gap20,
              Row(
                children: [
                  Expanded(child: Text('Photos du véhicule', style: context.textStyles.titleMedium)),
                  AppSpacing.gap8,
                  Text(
                    '${state.coveredZones} / ${zones.length}',
                    style: context.textStyles.labelMedium?.copyWith(color: context.tokens.textMuted),
                  ),
                ],
              ),
              AppSpacing.gap12,
              Text(
                'Faites le tour du véhicule. Les photos sont horodatées et partagées avec $_counterpart.',
                style: context.textStyles.bodySmall,
              ),
              AppSpacing.gap12,
              ZoneGrid(
                zones: zones,
                photos: _inspection.photosByZone,
                pending: pending,
                onTap: _editable || _inspection.photosByZone.isNotEmpty ? _onZone : null,
              ),
              for (final note in _uploadNotes()) ...[AppSpacing.gap8, note],
              AppSpacing.gap20,
              Text(readingsTitle, style: context.textStyles.titleMedium),
              AppSpacing.gap12,
              LabelledField(
                label: 'Kilométrage',
                errorText: _mileageError,
                child: TextField(
                  controller: _mileage,
                  focusNode: _mileageFocus,
                  readOnly: readingsLocked,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _mileageFocus.unfocus(),
                  style: context.textStyles.bodyLarge,
                  decoration: iconFieldDecoration(context, AppIcons.compteur, hint: 'Ex. : 48\u00a0210\u00a0km')
                      .withError(context, hasError: _mileageError != null),
                ),
              ),
              AppSpacing.gap12,
              LabelledField(
                label: 'Niveau de carburant',
                child: FuelLevelSelector(
                  selected: _inspection.fuelLevel,
                  withEmpty: _phase == InspectionPhase.checkOut,
                  onSelected: readingsLocked
                      ? null
                      : (level) async => _show(await _saveReadings(ReadingsUpdate(fuelLevel: level))),
                ),
              ),
              if (_editable) ...[
                AppSpacing.gap20,
                DamageEntryCard(
                  title: 'Signaler une rayure ou un choc',
                  subtitle: damageSubtitle,
                  onTap: offline ? null : _declareDamage,
                ),
              ],
              for (final damage in _inspection.damages) ...[
                AppSpacing.gap8,
                DamageTile(
                  damage: damage,
                  onWithdraw: damage.mine && _editable && !offline ? () => _withdraw(damage) : null,
                ),
              ],
              AppSpacing.gap20,
              _CommentField(
                controller: _comment,
                focusNode: _commentFocus,
                readOnly: readingsLocked,
                counterpart: _counterpart,
                theirs: _inspection.notes[widget.booking.role == BookingRole.owner
                    ? InspectionParty.renter
                    : InspectionParty.owner],
              ),
              // Not drawn in Figma: the accessories, and refusing the version signed by the other.
              AppSpacing.gap20,
              LabelledField(
                label: 'Clés, papiers et accessoires',
                child: AccessoryChips(
                  catalog: state.accessoryCatalog,
                  selected: _inspection.accessories,
                  onChanged: readingsLocked
                      ? null
                      : (accessories) async =>
                          _show(await _saveReadings(ReadingsUpdate(accessories: accessories))),
                ),
              ),
              if (_canRefuse) ...[
                AppSpacing.gap16,
                GhostButton(label: 'Signaler une erreur', onPressed: offline ? null : _refuse),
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
        ),
      ],
    );
  }

  bool get _canRefuse =>
      progressOf(_inspection) != InspectionProgress.validated &&
      counterpartSigned(_inspection, widget.booking.role) &&
      !_inspection.signedByMe;
}

/// « Commentaire (facultatif) » (Figma 17), kept apart for each party.
class _CommentField extends StatelessWidget {
  const _CommentField({
    required this.controller,
    required this.focusNode,
    required this.readOnly,
    required this.counterpart,
    required this.theirs,
  });

  static const _maxLength = 1000;

  final TextEditingController controller;
  final FocusNode focusNode;
  final bool readOnly;
  final String counterpart;
  final String? theirs;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          LabelledField(
            label: 'Commentaire (facultatif)',
            helperText: 'Joint à l’état des lieux et visible par $counterpart.',
            child: SizedBox(
              height: AppSizes.descriptionHeight,
              child: TextField(
                controller: controller,
                focusNode: focusNode,
                readOnly: readOnly,
                expands: true,
                maxLines: null,
                inputFormatters: [LengthLimitingTextInputFormatter(_maxLength)],
                textAlignVertical: TextAlignVertical.top,
                textCapitalization: TextCapitalization.sentences,
                style: context.textStyles.bodyLarge,
                decoration: const InputDecoration(
                  hintText: 'Ex. : siège arrière légèrement taché, roue de secours absente, deuxième clé non remise…',
                  hintMaxLines: 3,
                ),
              ),
            ),
          ),
          if (theirs case final theirs?) ...[
            AppSpacing.gap12,
            InfoNote('Commentaire de $counterpart : « $theirs »'),
          ],
        ],
      );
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
  });

  final Inspection inspection;
  final Booking booking;
  final InspectionPhase phase;
  final bool signing;
  final bool offline;

  /// Sends what was just typed, then signs or says what is missing.
  final VoidCallback onSign;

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
              AppIcon(AppIcons.check, size: AppSizes.iconS, color: context.colors.primary),
              const SizedBox(width: AppSpacing.s6),
              Flexible(
                child: Text(
                  '$counterpart a validé l’état des lieux',
                  style: context.textStyles.bodySmall?.copyWith(color: context.tokens.neutral),
                ),
              ),
            ],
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
          onPressed: switch (progress) {
            _ when offline || signing => null,
            InspectionProgress.toComplete => onSign,
            _ => inspection.canSign ? onSign : null,
          },
        ),
      ],
    ];
    return ActionBar(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: AppSpacing.s10,
        children: children,
      ),
    );
  }
}
