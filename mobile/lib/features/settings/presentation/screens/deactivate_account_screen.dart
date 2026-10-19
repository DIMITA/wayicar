import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../account_security_controller.dart';

/// MFC-01E: deactivation, confirmed by the password. The router returns to
/// the welcome screen once the session ends.
class DeactivateAccountScreen extends ConsumerStatefulWidget {
  const DeactivateAccountScreen({super.key});

  @override
  ConsumerState<DeactivateAccountScreen> createState() => _DeactivateAccountScreenState();
}

class _DeactivateAccountScreenState extends ConsumerState<DeactivateAccountScreen> {
  final _password = TextEditingController();

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final confirmed = await confirmAction(
      context,
      title: 'Désactiver votre compte ?',
      message: 'Vous serez déconnecté et votre profil ne sera plus visible.',
      confirmLabel: 'Désactiver',
      isDestructive: true,
    );
    if (!confirmed) return;
    await ref.read(accountSecurityControllerProvider.notifier).deactivate(_password.text);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(accountSecurityControllerProvider);
    final failure = state.failure;
    return FormScreen(
      title: 'Désactiver mon compte',
      content: [
        const StepHeading(
          title: 'Désactiver votre compte',
          subtitle: 'Votre profil et vos annonces ne seront plus visibles et vous ne pourrez plus '
              'vous connecter. Les réservations en cours doivent être terminées avant.',
        ),
        AppTextField(
          label: 'Mot de passe',
          controller: _password,
          isPassword: true,
          autofillHints: const [AutofillHints.password],
          helperText: 'Confirmez avec votre mot de passe.',
          onChanged: (_) => setState(() {}),
        ),
        if (failure != null) FailureMessage(failure.message),
      ],
      actions: [
        DangerButton(
          label: 'Désactiver mon compte',
          isLoading: state.isSubmitting,
          onPressed: _password.text.isEmpty ? null : _submit,
        ),
      ],
    );
  }
}
