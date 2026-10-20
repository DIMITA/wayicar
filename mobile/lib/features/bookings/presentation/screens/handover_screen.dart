import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../../contracts/presentation/widgets/contract_widgets.dart';
import '../../domain/booking.dart';
import '../../domain/booking_repository.dart';
import '../../domain/booking_rules.dart';
import '../booking_detail_controller.dart';
import '../widgets/booking_widgets.dart';

enum HandoverStep {
  checkIn('check-in', 'Check-in', 'départ'),
  checkOut('check-out', 'Check-out', 'retour');

  const HandoverStep(this.path, this.title, this.moment);

  final String path;
  final String title;
  final String moment;

  static HandoverStep fromPath(String? path) => path == checkOut.path ? checkOut : checkIn;
}

/// API refusals that name a missing prerequisite (MFC-05E, MFC-07, MFC-08).
const _prerequisiteCodes = {'CHECK_IN_NOT_OPEN', _contractNotSigned, 'INSPECTION_INCOMPLETE'};

const _contractNotSigned = 'CONTRACT_NOT_SIGNED';

/// MFC-05E · Check-in / check-out: one party enters mileage and fuel, the
/// other confirms the same values (or proposes others).
class HandoverScreen extends ConsumerWidget {
  const HandoverScreen({super.key, required this.bookingId, required this.step});

  final String bookingId;
  final HandoverStep step;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final detail = ref.watch(bookingDetailProvider(bookingId));
    return Scaffold(
      appBar: AppHeader(title: step.title),
      body: switch (detail) {
        AsyncData(:final value) => _HandoverForm(booking: value.booking, step: step),
        AsyncError(:final error) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(bookingDetailProvider(bookingId)),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _HandoverForm extends ConsumerStatefulWidget {
  const _HandoverForm({required this.booking, required this.step});

  final Booking booking;
  final HandoverStep step;

  @override
  ConsumerState<_HandoverForm> createState() => _HandoverFormState();
}

class _HandoverFormState extends ConsumerState<_HandoverForm> {
  static const _fuelStep = 5;

  late final Handover? _state = widget.step == HandoverStep.checkIn ? widget.booking.checkIn : widget.booking.checkOut;
  late final HandoverProgress _progress = handoverProgressFor(_state, widget.booking.role);
  late final _mileage = TextEditingController(text: _state == null ? '' : '${_state.mileageKm}');
  final _notes = TextEditingController();
  late int _fuel = _state?.fuelLevelPercent ?? 50;
  bool _damage = false;
  String? _mileageError;
  AppFailure? _failure;
  bool _sending = false;

  @override
  void dispose() {
    _mileage.dispose();
    _notes.dispose();
    super.dispose();
  }

  List<HandoverRequirement>? get _requirements => widget.step == HandoverStep.checkIn
      ? widget.booking.checkInRequirements
      : widget.booking.checkOutRequirements;

  bool get _blocked => unmetRequirements(_requirements ?? const []).isNotEmpty;

  bool get _sameAsProposal =>
      _state != null && parseMileage(_mileage.text) == _state.mileageKm && _fuel == _state.fuelLevelPercent;

  Future<void> _send() async {
    final error = validateMileage(_mileage.text);
    setState(() {
      _mileageError = error;
      _failure = null;
    });
    if (error != null) return;
    setState(() => _sending = true);
    final readings = HandoverReadings(
      mileageKm: parseMileage(_mileage.text)!,
      fuelLevelPercent: _fuel,
      notes: _notes.text,
      damageReported: widget.step == HandoverStep.checkOut ? _damage : null,
    );
    final notifier = ref.read(bookingDetailProvider(widget.booking.id).notifier);
    final failure =
        widget.step == HandoverStep.checkIn ? await notifier.checkIn(readings) : await notifier.checkOut(readings);
    if (!mounted) return;
    if (failure == null) {
      showMessage(
        context,
        _progress == HandoverProgress.toConfirm && _sameAsProposal
            ? 'Relevés validés.'
            : 'Relevés envoyés. ${widget.booking.counterpart.firstName} doit les valider.',
      );
      leaveToBooking(context, widget.booking.id);
      return;
    }
    setState(() {
      _sending = false;
      _failure = failure;
    });
  }

  String get _intro => switch (_progress) {
        HandoverProgress.toConfirm =>
          '${widget.booking.counterpart.firstName} a saisi les relevés de ${widget.step.moment} ci-dessous. '
              'Vérifiez-les sur le véhicule : validez-les tels quels ou corrigez-les.',
        HandoverProgress.waitingOther =>
          'Vous avez déjà envoyé ces relevés. ${widget.booking.counterpart.firstName} doit les valider ; '
              'vous pouvez encore les corriger.',
        _ => 'Relevez le kilométrage et le niveau de carburant (ou de batterie) au ${widget.step.moment}. '
            '${widget.booking.counterpart.firstName} devra valider les mêmes valeurs.',
      };

  @override
  Widget build(BuildContext context) {
    final proposedNote = _state?.notes[_state.proposedBy];
    final submitLabel = _progress == HandoverProgress.toConfirm && _sameAsProposal
        ? 'Valider les relevés'
        : 'Envoyer les relevés';
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, AppSpacing.s24),
            children: [
              Text(_intro, style: context.textStyles.bodyMedium),
              if (proposedNote != null && proposedNote.isNotEmpty) ...[
                AppSpacing.gap12,
                InfoNote('Remarque de ${widget.booking.counterpart.firstName} : $proposedNote'),
              ],
              if (_requirements case final requirements? when requirements.isNotEmpty) ...[
                AppSpacing.gap12,
                _Requirements(booking: widget.booking, step: widget.step, requirements: requirements),
              ] else if (widget.step == HandoverStep.checkIn) ...[
                AppSpacing.gap12,
                const InfoNote(
                  'Le check-in exige le contrat signé et l’état des lieux de départ. '
                  'S’il manque un élément, Wayicar vous l’indique.',
                ),
              ],
              AppSpacing.gap24,
              AppTextField(
                label: 'Kilométrage (km)',
                controller: _mileage,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                errorText: _mileageError,
                onChanged: (_) => setState(() {}),
              ),
              AppSpacing.gap24,
              Text('Carburant ou batterie : $_fuel %', style: context.textStyles.labelMedium),
              Slider(
                value: _fuel.toDouble(),
                max: 100,
                divisions: 100 ~/ _fuelStep,
                label: '$_fuel %',
                semanticFormatterCallback: (value) => '${value.round()} %',
                onChanged: (value) => setState(() => _fuel = value.round()),
              ),
              AppSpacing.gap16,
              AppTextField(
                label: 'Remarques (facultatif)',
                controller: _notes,
                maxLines: 3,
                maxLength: 1000,
                textCapitalization: TextCapitalization.sentences,
              ),
              if (widget.step == HandoverStep.checkOut)
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _damage,
                  onChanged: (value) => setState(() => _damage = value ?? false),
                  title: const Text('Je signale un dommage'),
                  subtitle: const Text('Un litige sera ouvert à la clôture et la caution gelée.'),
                ),
              if (_failure case final failure?) ...[
                AppSpacing.gap16,
                FailureMessage(failure.message),
                if (_prerequisiteCodes.contains(failure.code)) ...[
                  AppSpacing.gap8,
                  Text('Ce pré-requis doit être rempli avant le check-in.', style: context.textStyles.bodySmall),
                ],
                if (failure.code == _contractNotSigned) ...[
                  AppSpacing.gap8,
                  OpenBlockingContractButton(bookingId: widget.booking.id),
                ],
              ],
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s8),
            child: PrimaryButton(label: submitLabel, isLoading: _sending, onPressed: _blocked ? null : _send),
          ),
        ),
      ],
    );
  }
}


/// The conditions of the step, sent by the API, before any attempt.
class _Requirements extends StatelessWidget {
  const _Requirements({required this.booking, required this.step, required this.requirements});

  final Booking booking;
  final HandoverStep step;
  final List<HandoverRequirement> requirements;

  @override
  Widget build(BuildContext context) => SectionCard(
    title: 'Avant le ${step.title.toLowerCase()}',
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final requirement in requirements) ...[
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                requirement.met ? Icons.check_circle_outline : Icons.radio_button_unchecked,
                size: AppSizes.iconM,
                color: requirement.met ? context.colors.primary : context.tokens.warning,
              ),
              AppSpacing.gap8,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(requirement.message, style: context.textStyles.bodyMedium),
                    if (!requirement.met)
                      if (requirement.availableAt case final at?)
                        Text(
                          'Possible à partir du ${formatDateTime(bookingWallClock(at, booking.vehicle.timezone))}.',
                          style: context.textStyles.bodySmall,
                        ),
                  ],
                ),
              ),
            ],
          ),
          if (!requirement.met && requirement.code == HandoverRequirement.contractSigned) ...[
            AppSpacing.gap8,
            OpenBlockingContractButton(bookingId: booking.id),
          ],
          AppSpacing.gap8,
        ],
      ],
    ),
  );
}
