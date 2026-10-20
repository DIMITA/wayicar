import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/config/app_config.dart';
import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/password_policy.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/otp_input.dart';
import '../../../../shared/widgets/password_fields.dart';
import '../../../../shared/widgets/resend_countdown.dart';
import '../forgot_password_controller.dart';

/// MFC-01D-F02, second step: code + new password.
class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({super.key});

  static const successMessage = 'Mot de passe modifié. Connectez-vous avec le nouveau.';

  @override
  ConsumerState<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  static const _codeLength = 6;

  final _code = TextEditingController();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();

  @override
  void initState() {
    super.initState();
    _code.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _code.dispose();
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final done = await ref
        .read(forgotPasswordControllerProvider.notifier)
        .reset(code: _code.text, newPassword: _password.text);
    if (!done || !mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(const SnackBar(content: Text(ResetPasswordScreen.successMessage)));
    context.go(AppRoutes.login);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(forgotPasswordControllerProvider);
    final identifier = state.identifier ?? '';
    final check = PasswordPolicy.check(
      password: _password.text,
      confirmation: _confirmation.text,
      identity: identifier.contains('@')
          ? PasswordIdentity(email: identifier)
          : PasswordIdentity(phone: identifier),
    );
    final canSubmit = _code.text.length == _codeLength && check.isValid;
    final failure = state.failure;
    final neutralMessage = state.neutralMessage;
    return FormScreen(
      title: 'Mot de passe oublié',
      content: [
        const StepHeading(title: 'Choisissez un nouveau mot de passe'),
        if (neutralMessage != null)
          InfoNote(neutralMessage, icon: AppIcon(AppIcons.info, color: context.tokens.info)),
        OtpInput(controller: _code, onCompleted: (_) {}),
        ResendCountdown(
          cooldown: AppConfig.otpResendCooldown,
          onResend: () async {
            await ref.read(forgotPasswordControllerProvider.notifier).requestReset(identifier);
            return ref.read(forgotPasswordControllerProvider).failure?.retryAfter;
          },
        ),
        NewPasswordFields(
          passwordLabel: 'Nouveau mot de passe',
          password: _password,
          confirmation: _confirmation,
          check: check,
          onChanged: () => setState(() {}),
        ),
        if (failure != null) FailureMessage(failureMessageWithDelay(failure)),
      ],
      actions: [
        PrimaryButton(
          label: 'Réinitialiser le mot de passe',
          isLoading: state.isSubmitting,
          onPressed: canSubmit ? _submit : null,
        ),
      ],
    );
  }
}
