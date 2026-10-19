import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/utils/email_validator.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../registration_controller.dart';
import 'registration_steps.dart';

class RegistrationEmailScreen extends ConsumerStatefulWidget {
  const RegistrationEmailScreen({super.key});

  @override
  ConsumerState<RegistrationEmailScreen> createState() => _RegistrationEmailScreenState();
}

class _RegistrationEmailScreenState extends ConsumerState<RegistrationEmailScreen> {
  late final _email = TextEditingController(text: ref.read(registrationControllerProvider).email);
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  void _submit() {
    final error = validateEmail(_email.text);
    setState(() => _error = error);
    if (error != null) return;
    ref.read(registrationControllerProvider.notifier).saveEmail(_email.text);
    context.push(AppRoutes.registerPassword);
  }

  @override
  Widget build(BuildContext context) {
    final failure = ref.watch(registrationControllerProvider.select((s) => s.failure));
    final apiError = registrationErrorCodesByStep[RegistrationStep.email]!.contains(failure?.code)
        ? failure!.message
        : null;
    return FormScreen(
      title: 'Créer un compte',
      content: [
        const StepHeading(
          title: 'Votre adresse e-mail',
          subtitle: 'Elle sert à vous envoyer vos reçus et à sécuriser votre compte.',
        ),
        AppTextField(
          label: 'Adresse e-mail',
          controller: _email,
          hint: 'nom@exemple.com',
          keyboardType: TextInputType.emailAddress,
          autofillHints: const [AutofillHints.email],
          textInputAction: TextInputAction.done,
          errorText: _error ?? apiError,
          onChanged: (_) => setState(() => _error = null),
          onSubmitted: (_) => _submit(),
        ),
      ],
      actions: [
        PrimaryButton(
          label: 'Continuer',
          onPressed: _email.text.trim().isEmpty ? null : _submit,
        ),
      ],
    );
  }
}
