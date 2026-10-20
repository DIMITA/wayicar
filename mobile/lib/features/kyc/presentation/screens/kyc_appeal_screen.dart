import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../domain/kyc_requirements.dart';
import '../kyc_controller.dart';
import '../kyc_presentation.dart';
import '../kyc_requirements_controller.dart';
import '../widgets/kyc_cards.dart';

/// MFC-02H: contest a refusal (POST /me/kyc/appeal).
class KycAppealScreen extends ConsumerStatefulWidget {
  const KycAppealScreen({super.key});

  static const maxLength = 1000;

  @override
  ConsumerState<KycAppealScreen> createState() => _KycAppealScreenState();
}

class _KycAppealScreenState extends ConsumerState<KycAppealScreen> {
  final _message = TextEditingController();
  bool _sending = false;
  AppFailure? _failure;

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    setState(() {
      _sending = true;
      _failure = null;
    });
    final failure = await ref.read(kycControllerProvider.notifier).appeal(_message.text);
    if (!mounted) return;
    setState(() {
      _sending = false;
      _failure = failure;
    });
    if (failure != null) return;
    showMessage(context, 'Recours envoyé. Nous vous informerons de la décision par SMS et e-mail.');
    if (context.canPop()) context.pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final file = ref.watch(kycControllerProvider).value;
    final failure = _failure;
    final deadline = file?.appeal.deadline;
    final rejection = file?.rejection;
    return FormScreen(
      title: 'Contester le refus',
      content: [
        const StepHeading(
          title: 'Expliquez votre situation',
          subtitle: 'Un administrateur réexaminera votre dossier avec votre explication.',
        ),
        if (rejection != null)
          KycNote(tone: KycTone.danger, title: 'Motif du refus', message: rejection.message),
        InfoNote(appealLimitsLabel(ref.watch(currentKycRequirementsProvider), deadline: deadline)),
        AppTextField(
          label: 'Votre explication',
          controller: _message,
          hint: 'Ex. : mon nom est écrit différemment sur mon permis car…',
          helperText: '10 caractères minimum.',
          maxLines: 6,
          minLines: 4,
          maxLength: KycAppealScreen.maxLength,
          textCapitalization: TextCapitalization.sentences,
        ),
        const InfoNote('Les documents refusés et ceux que vous avez déposés depuis seront réexaminés '
            'avec votre recours.'),
        if (failure != null) FailureMessage(failure.message),
      ],
      actions: [PrimaryButton(label: 'Envoyer mon recours', isLoading: _sending, onPressed: _send)],
    );
  }
}

/// « Un seul recours est possible, dans les 30 jours suivant le refus (jusqu’au 18/11/2026). »
String appealLimitsLabel(KycRequirements requirements, {DateTime? deadline}) {
  final count = requirements.appealMaxCount;
  final how = count <= 1 ? 'Un seul recours est possible' : '$count recours sont possibles';
  final until = deadline == null ? '' : ' (jusqu’au ${formatShortDate(deadline.toLocal())})';
  return '$how, dans les ${requirements.appealWindowDays} jours suivant le refus$until.';
}
