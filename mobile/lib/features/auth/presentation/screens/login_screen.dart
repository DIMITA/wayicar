import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../login_controller.dart';

/// Password login (MFC-01C). The router leaves this screen once signed in.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _identifier = TextEditingController();
  final _password = TextEditingController();

  @override
  void dispose() {
    _identifier.dispose();
    _password.dispose();
    super.dispose();
  }

  bool get _isComplete => _identifier.text.trim().isNotEmpty && _password.text.isNotEmpty;

  void _submit() => ref
      .read(loginControllerProvider.notifier)
      .login(identifier: _identifier.text, password: _password.text);

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(loginControllerProvider);
    final failure = state.failure;
    return FormScreen(
      title: 'Connexion',
      content: [
        const StepHeading(
          title: 'Bon retour parmi nous',
          subtitle: 'Connectez-vous avec votre numéro de téléphone ou votre adresse e-mail.',
        ),
        AutofillGroup(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AppTextField(
                label: 'Téléphone ou e-mail',
                controller: _identifier,
                hint: '01 97 12 34 56',
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [AutofillHints.username],
                textInputAction: TextInputAction.next,
                onChanged: (_) => setState(() {}),
              ),
              AppSpacing.gap16,
              AppTextField(
                label: 'Mot de passe',
                controller: _password,
                isPassword: true,
                autofillHints: const [AutofillHints.password],
                textInputAction: TextInputAction.done,
                onChanged: (_) => setState(() {}),
                onSubmitted: (_) => _isComplete ? _submit() : null,
              ),
              Align(
                alignment: Alignment.centerRight,
                child: GhostButton(
                  label: 'Mot de passe oublié ?',
                  expand: false,
                  onPressed: () => context.push(AppRoutes.forgotPassword),
                ),
              ),
            ],
          ),
        ),
        if (failure != null) FailureMessage(loginFailureMessage(failure)),
      ],
      actions: [
        PrimaryButton(
          label: 'Se connecter',
          isLoading: state.isSubmitting,
          onPressed: _isComplete ? _submit : null,
        ),
        SecondaryButton(
          label: 'Recevoir un code par SMS',
          onPressed: () => context.push(AppRoutes.loginSms),
        ),
      ],
    );
  }
}
