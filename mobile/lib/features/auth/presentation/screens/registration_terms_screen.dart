import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../registration_controller.dart';
import 'registration_steps.dart';

class RegistrationTermsScreen extends ConsumerWidget {
  const RegistrationTermsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(registrationControllerProvider);
    final controller = ref.read(registrationControllerProvider.notifier);
    final accepted = state.termsAccepted;
    final failure = state.failure;
    final showFailure = registrationErrorCodesByStep[RegistrationStep.terms]!.contains(failure?.code);
    return FormScreen(
      title: 'Créer un compte',
      content: [
        const StepHeading(
          title: 'Conditions d’utilisation',
          subtitle: 'Wayicar met en relation des propriétaires et des conducteurs vérifiés. '
              'Pour créer votre compte, vous devez accepter nos conditions.',
        ),
        Semantics(
          checked: accepted,
          child: InkWell(
            onTap: () => controller.acceptTerms(!accepted),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Checkbox(value: accepted, onChanged: (value) => controller.acceptTerms(value ?? false)),
                AppSpacing.gap8,
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(top: AppSpacing.s12),
                    child: Text(
                      'J’accepte les Conditions générales d’utilisation et la Politique de '
                      'confidentialité de Wayicar.',
                      style: context.textStyles.bodyMedium,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        if (!accepted)
          Text(
            'Cochez la case pour continuer.',
            style: context.textStyles.bodySmall,
          ),
        if (showFailure) FailureMessage(failure!.message),
      ],
      actions: [
        PrimaryButton(
          label: 'Accepter et continuer',
          onPressed: accepted ? () => context.push(AppRoutes.registerRole) : null,
        ),
      ],
    );
  }
}
