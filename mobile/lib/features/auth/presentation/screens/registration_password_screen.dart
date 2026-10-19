import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/utils/password_policy.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/password_fields.dart';
import '../registration_controller.dart';
import 'registration_steps.dart';

class RegistrationPasswordScreen extends ConsumerStatefulWidget {
  const RegistrationPasswordScreen({super.key});

  @override
  ConsumerState<RegistrationPasswordScreen> createState() => _RegistrationPasswordScreenState();
}

class _RegistrationPasswordScreenState extends ConsumerState<RegistrationPasswordScreen> {
  final _password = TextEditingController();
  final _confirmation = TextEditingController();

  @override
  void dispose() {
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(registrationControllerProvider);
    final check = PasswordPolicy.check(
      password: _password.text,
      confirmation: _confirmation.text,
      identity: PasswordIdentity(email: state.email, phone: state.phone),
    );
    final failure = state.failure;
    final showFailure =
        registrationErrorCodesByStep[RegistrationStep.password]!.contains(failure?.code);
    return FormScreen(
      title: 'Créer un compte',
      content: [
        const StepHeading(
          title: 'Choisissez un mot de passe',
          subtitle: 'Vous l’utiliserez avec votre numéro ou votre e-mail pour vous connecter.',
        ),
        NewPasswordFields(
          password: _password,
          confirmation: _confirmation,
          check: check,
          onChanged: () => setState(() {}),
        ),
        if (showFailure) FailureMessage(failure!.message),
      ],
      actions: [
        PrimaryButton(
          label: 'Continuer',
          onPressed: check.isValid
              ? () {
                  ref.read(registrationControllerProvider.notifier).savePassword(_password.text);
                  context.push(AppRoutes.registerIdentity);
                }
              : null,
        ),
      ],
    );
  }
}
