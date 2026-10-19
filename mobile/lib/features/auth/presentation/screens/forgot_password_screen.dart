import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../forgot_password_controller.dart';

/// MFC-01D-F02, first step: the answer never reveals whether the account exists.
class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _identifier = TextEditingController();

  @override
  void dispose() {
    _identifier.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final sent = await ref.read(forgotPasswordControllerProvider.notifier).requestReset(_identifier.text);
    if (sent && mounted) context.push(AppRoutes.resetPassword);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(forgotPasswordControllerProvider);
    final failure = state.failure;
    return FormScreen(
      title: 'Mot de passe oublié',
      content: [
        const StepHeading(
          title: 'Réinitialisez votre mot de passe',
          subtitle: 'Indiquez votre téléphone ou votre adresse e-mail. '
              'Nous vous enverrons un code de vérification.',
        ),
        AppTextField(
          label: 'Téléphone ou e-mail',
          controller: _identifier,
          keyboardType: TextInputType.emailAddress,
          autofillHints: const [AutofillHints.username],
          textInputAction: TextInputAction.done,
          onChanged: (_) => setState(() {}),
        ),
        if (failure != null) FailureMessage(failure.message),
      ],
      actions: [
        PrimaryButton(
          label: 'Recevoir un code',
          isLoading: state.isSubmitting,
          onPressed: _identifier.text.trim().isEmpty ? null : _submit,
        ),
      ],
    );
  }
}
