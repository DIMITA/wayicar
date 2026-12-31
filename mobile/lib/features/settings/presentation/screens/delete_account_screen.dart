import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../account_security_controller.dart';

/// MFC-12M: final deletion, confirmed by the password. The router returns to
/// the welcome screen once the session ends.
class DeleteAccountScreen extends ConsumerStatefulWidget {
  const DeleteAccountScreen({super.key});

  @override
  ConsumerState<DeleteAccountScreen> createState() => _DeleteAccountScreenState();
}

class _DeleteAccountScreenState extends ConsumerState<DeleteAccountScreen> {
  final _password = TextEditingController();

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final confirmed = await confirmAction(
      context,
      title: 'Supprimer votre compte ?',
      message: 'Cette action est définitive : votre compte ne pourra pas être rétabli.',
      confirmLabel: 'Supprimer définitivement',
      isDestructive: true,
    );
    if (!confirmed) return;
    await ref.read(accountSecurityControllerProvider.notifier).deleteAccount(_password.text);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(accountSecurityControllerProvider);
    final failure = state.failure;
    return FormScreen(
      title: 'Supprimer mon compte',
      content: [
        const StepHeading(
          title: 'Supprimer votre compte',
          subtitle: 'Votre identité, vos documents et vos annonces seront effacés. Les pièces comptables et '
              'les contrats sont conservés le temps imposé par la loi. Terminez d’abord vos locations et vos versements.',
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
          label: 'Supprimer mon compte',
          isLoading: state.isSubmitting,
          onPressed: _password.text.isEmpty ? null : _submit,
        ),
      ],
    );
  }
}
