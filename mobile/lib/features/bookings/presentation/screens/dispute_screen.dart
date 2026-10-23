import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/choice_tile.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/booking_codes.dart';
import '../booking_detail_controller.dart';
import '../widgets/booking_widgets.dart';

const _descriptionMaxLength = 2000;

/// MFC-05H and MFC-11A: report a problem within 48 h of the return. The case
/// (evidence, exchanges, decision) is then followed in « Litiges ».
class DisputeScreen extends ConsumerStatefulWidget {
  const DisputeScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  ConsumerState<DisputeScreen> createState() => _DisputeScreenState();
}

class _DisputeScreenState extends ConsumerState<DisputeScreen> {
  final _description = TextEditingController();
  final _amount = TextEditingController();
  DisputeReason? _reason;
  String? _descriptionError;
  AppFailure? _failure;
  bool _sending = false;

  @override
  void dispose() {
    _description.dispose();
    _amount.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final reason = _reason;
    if (reason == null) return;
    if (_description.text.trim().isEmpty) {
      setState(() => _descriptionError = 'Décrivez le problème rencontré.');
      return;
    }
    final confirmed = await confirmAction(
      context,
      title: 'Signaler ce problème ?',
      message: 'La caution sera gelée le temps de l’examen par Wayicar.',
      confirmLabel: 'Signaler',
    );
    if (!confirmed || !mounted) return;
    setState(() {
      _sending = true;
      _descriptionError = null;
      _failure = null;
    });
    final failure = await ref
        .read(bookingDetailProvider(widget.bookingId).notifier)
        .openDispute(reason, _description.text, claimedAmount: int.tryParse(_amount.text));
    if (!mounted) return;
    if (failure == null) {
      showMessage(context, 'Litige ouvert. Ajoutez vos photos et pièces depuis le dossier.');
      leaveToBooking(context, widget.bookingId);
      return;
    }
    setState(() {
      _sending = false;
      _failure = failure;
    });
  }

  @override
  Widget build(BuildContext context) {
    final isOwner = ref.watch(bookingDetailProvider(widget.bookingId)).value?.booking.role == BookingRole.owner;
    return FormScreen(
      title: 'Signaler un problème',
      content: [
        const InfoNote(
          'Possible dans les 48 h qui suivent le retour du véhicule. '
          'La caution reste gelée jusqu’à la décision de Wayicar.',
        ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Type de problème', style: context.textStyles.titleMedium),
            AppSpacing.gap8,
            for (final reason in DisputeReason.values) ...[
              ChoiceTile(
                label: reason.label,
                selected: _reason == reason,
                onTap: () => setState(() => _reason = reason),
              ),
              AppSpacing.gap8,
            ],
          ],
        ),
        AppTextField(
          label: 'Description',
          hint: 'Ce qui s’est passé, quand, ce que vous avez constaté…',
          controller: _description,
          errorText: _descriptionError,
          maxLines: 6,
          minLines: 4,
          maxLength: _descriptionMaxLength,
          textCapitalization: TextCapitalization.sentences,
        ),
        if (isOwner)
          AppTextField(
            label: 'Montant réclamé (facultatif)',
            controller: _amount,
            keyboardType: TextInputType.number,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            suffix: const Text('FCFA'),
            helperText: 'Pris sur la caution si Wayicar vous donne raison.',
          ),
        if (_failure case final failure?) FailureMessage(failure.message),
      ],
      actions: [
        PrimaryButton(label: 'Signaler le problème', isLoading: _sending, onPressed: _reason == null ? null : _send),
      ],
    );
  }
}
