import 'package:flutter/material.dart';

import '../../core/theme/app_spacing.dart';
import '../../core/utils/password_policy.dart';
import 'app_text_field.dart';
import 'password_checklist.dart';

/// New password + confirmation with the live checklist below.
class NewPasswordFields extends StatelessWidget {
  const NewPasswordFields({
    super.key,
    required this.password,
    required this.confirmation,
    required this.check,
    required this.onChanged,
    this.passwordLabel = 'Mot de passe',
  });

  final TextEditingController password;
  final TextEditingController confirmation;
  final PasswordCheck check;
  final VoidCallback onChanged;
  final String passwordLabel;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AppTextField(
          label: passwordLabel,
          controller: password,
          isPassword: true,
          autofillHints: const [AutofillHints.newPassword],
          textInputAction: TextInputAction.next,
          onChanged: (_) => onChanged(),
        ),
        AppSpacing.gap16,
        AppTextField(
          label: 'Confirmation du mot de passe',
          controller: confirmation,
          isPassword: true,
          autofillHints: const [AutofillHints.newPassword],
          textInputAction: TextInputAction.done,
          onChanged: (_) => onChanged(),
        ),
        AppSpacing.gap16,
        PasswordChecklist(check: check),
      ],
    );
  }
}
