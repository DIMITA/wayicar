import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/utils/password_policy.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/password_fields.dart';
import '../account_security_controller.dart';

/// MFC-01D: change the password while signed in.
class ChangePasswordScreen extends ConsumerStatefulWidget {
  const ChangePasswordScreen({super.key});

  @override
  ConsumerState<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends ConsumerState<ChangePasswordScreen> {
  final _current = TextEditingController();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();

  @override
  void dispose() {
    _current.dispose();
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final done = await ref
        .read(accountSecurityControllerProvider.notifier)
        .changePassword(current: _current.text, next: _password.text);
    if (!done || !mounted) return;
    showMessage(context, 'Mot de passe modifié.');
    if (context.canPop()) context.pop();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(accountSecurityControllerProvider);
    final check = PasswordPolicy.check(password: _password.text, confirmation: _confirmation.text);
    final canSubmit = _current.text.isNotEmpty && check.isValid;
    final failure = state.failure;
    return FormScreen(
      title: 'Mot de passe',
      content: [
        const StepHeading(
          title: 'Modifier le mot de passe',
          subtitle: 'Vos autres appareils resteront connectés. Pour les déconnecter, '
              'utilisez « Se déconnecter de tous les appareils ».',
        ),
        AppTextField(
          label: 'Mot de passe actuel',
          controller: _current,
          isPassword: true,
          autofillHints: const [AutofillHints.password],
          textInputAction: TextInputAction.next,
          onChanged: (_) => setState(() {}),
        ),
        NewPasswordFields(
          passwordLabel: 'Nouveau mot de passe',
          password: _password,
          confirmation: _confirmation,
          check: check,
          onChanged: () => setState(() {}),
        ),
        if (failure != null) FailureMessage(failure.message),
      ],
      actions: [
        PrimaryButton(
          label: 'Modifier le mot de passe',
          isLoading: state.isSubmitting,
          onPressed: canSubmit ? _submit : null,
        ),
      ],
    );
  }
}
