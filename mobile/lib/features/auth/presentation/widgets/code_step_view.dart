import 'package:flutter/material.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/phone_number_validator.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/otp_input.dart';
import '../../../../shared/widgets/resend_countdown.dart';

/// SMS code step (Figma 04), shared by sign-up and SMS login.
class CodeStepView extends StatefulWidget {
  const CodeStepView({
    super.key,
    required this.phone,
    required this.onCompleted,
    required this.onResend,
    required this.onChangeNumber,
    required this.isSubmitting,
    this.errorMessage,
  });

  /// E.164 number the code was sent to.
  final String? phone;
  final ValueChanged<String> onCompleted;
  /// Returns the wait imposed by the API when the resend is refused.
  final Future<Duration?> Function() onResend;
  final VoidCallback onChangeNumber;
  final bool isSubmitting;
  final String? errorMessage;

  @override
  State<CodeStepView> createState() => _CodeStepViewState();
}

class _CodeStepViewState extends State<CodeStepView> {
  final _code = TextEditingController();

  @override
  void didUpdateWidget(CodeStepView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.errorMessage != null && widget.errorMessage != oldWidget.errorMessage) _code.clear();
  }

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final phone = widget.phone;
    return FormScreen(
      title: 'Vérification',
      content: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            StepHeading(
              title: 'Entrez le code reçu',
              subtitle: phone == null
                  ? 'Code à 6 chiffres envoyé par SMS.'
                  : 'Code à 6 chiffres envoyé par SMS au ${formatPhoneForDisplay(phone)}.',
            ),
            InlineLink(label: 'Modifier le numéro', onPressed: widget.onChangeNumber),
            AppSpacing.gap8,
            OtpInput(
              controller: _code,
              enabled: !widget.isSubmitting,
              errorText: widget.errorMessage,
              onCompleted: widget.onCompleted,
            ),
          ],
        ),
        if (widget.isSubmitting) const LinearProgressIndicator(semanticsLabel: 'Vérification en cours'),
        ResendCountdown(cooldown: AppConfig.otpResendCooldown, onResend: widget.onResend),
        InfoNote(
          'La vérification se lance dès que le 6ᵉ chiffre est saisi.',
          icon: AppIcon(AppIcons.info, color: context.tokens.info),
        ),
      ],
      actions: [GhostButton(label: 'Recevoir plutôt sur WhatsApp', onPressed: () => showComingSoon(context))],
    );
  }
}
