import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../registration_controller.dart';

class RegistrationIdentityScreen extends ConsumerStatefulWidget {
  const RegistrationIdentityScreen({super.key});

  @override
  ConsumerState<RegistrationIdentityScreen> createState() => _RegistrationIdentityScreenState();
}

class _RegistrationIdentityScreenState extends ConsumerState<RegistrationIdentityScreen> {
  late final _firstName = TextEditingController(text: ref.read(registrationControllerProvider).firstName);
  late final _lastName = TextEditingController(text: ref.read(registrationControllerProvider).lastName);

  @override
  void dispose() {
    _firstName.dispose();
    _lastName.dispose();
    super.dispose();
  }

  bool get _isComplete => _firstName.text.trim().isNotEmpty && _lastName.text.trim().isNotEmpty;

  @override
  Widget build(BuildContext context) {
    return FormScreen(
      title: 'Créer un compte',
      content: [
        const StepHeading(
          title: 'Comment vous appelez-vous ?',
          subtitle: 'Indiquez vos nom et prénom tels qu’ils figurent sur votre pièce d’identité.',
        ),
        Column(
          children: [
            AppTextField(
              label: 'Prénom',
              controller: _firstName,
              autofillHints: const [AutofillHints.givenName],
              textCapitalization: TextCapitalization.words,
              textInputAction: TextInputAction.next,
              onChanged: (_) => setState(() {}),
            ),
            AppSpacing.gap16,
            AppTextField(
              label: 'Nom',
              controller: _lastName,
              autofillHints: const [AutofillHints.familyName],
              textCapitalization: TextCapitalization.words,
              textInputAction: TextInputAction.done,
              onChanged: (_) => setState(() {}),
            ),
          ],
        ),
      ],
      actions: [
        PrimaryButton(
          label: 'Continuer',
          onPressed: _isComplete
              ? () {
                  ref
                      .read(registrationControllerProvider.notifier)
                      .saveIdentity(firstName: _firstName.text, lastName: _lastName.text);
                  context.push(AppRoutes.registerTerms);
                }
              : null,
        ),
      ],
    );
  }
}
