import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/models/app_user.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../registration_controller.dart';
import 'registration_steps.dart';

enum RoleChoice {
  driver('Conducteur', 'Je loue des véhicules.', {UserRole.driver}),
  owner('Propriétaire', 'Je mets mon véhicule en location.', {UserRole.owner}),
  both('Les deux', 'Je loue et je mets en location.', {UserRole.driver, UserRole.owner});

  const RoleChoice(this.label, this.description, this.roles);

  final String label;
  final String description;
  final Set<UserRole> roles;
}

class RegistrationRoleScreen extends ConsumerStatefulWidget {
  const RegistrationRoleScreen({super.key});

  @override
  ConsumerState<RegistrationRoleScreen> createState() => _RegistrationRoleScreenState();
}

class _RegistrationRoleScreenState extends ConsumerState<RegistrationRoleScreen> {
  RoleChoice? _choice;
  bool _sentBack = false;

  Future<void> _submit(RoleChoice choice) async {
    final step = await ref.read(registrationControllerProvider.notifier).submit(choice.roles);
    if (!mounted) return;
    if (step == null) return context.go(AppRoutes.registerDone);
    if (step == RegistrationStep.role) return;
    setState(() => _sentBack = true);
    context.go(routeForRegistrationStep(step));
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(registrationControllerProvider);
    final failure = _sentBack ? null : state.failure;
    final choice = _choice;
    return FormScreen(
      title: 'Créer un compte',
      content: [
        const StepHeading(
          title: 'Comment utiliserez-vous Wayicar ?',
          subtitle: 'Vous pourrez ajouter l’autre rôle plus tard depuis votre profil.',
        ),
        Column(
          children: [
            for (final option in RoleChoice.values) ...[
              _RoleCard(
                choice: option,
                selected: option == choice,
                onTap: () => setState(() => _choice = option),
              ),
              AppSpacing.gap8,
            ],
          ],
        ),
        if (failure != null) FailureMessage(failure.message),
      ],
      actions: [
        PrimaryButton(
          label: 'Créer mon compte',
          isLoading: state.isSubmitting,
          onPressed: choice == null ? null : () => _submit(choice),
        ),
      ],
    );
  }
}

class _RoleCard extends StatelessWidget {
  const _RoleCard({required this.choice, required this.selected, required this.onTap});

  final RoleChoice choice;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    return Semantics(
      selected: selected,
      inMutuallyExclusiveGroup: true,
      button: true,
      child: Material(
        color: selected ? context.tokens.brandSoft : colors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: AppRadii.borderL,
          side: BorderSide(
            color: selected ? colors.primary : colors.outlineVariant,
            width: selected ? AppSizes.focusBorderWidth : AppSizes.borderWidth,
          ),
        ),
        child: InkWell(
          borderRadius: AppRadii.borderL,
          onTap: onTap,
          child: Padding(
            padding: AppSpacing.screenPadding,
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(choice.label, style: context.textStyles.labelLarge),
                      AppSpacing.gap2,
                      Text(choice.description, style: context.textStyles.bodySmall),
                    ],
                  ),
                ),
                Icon(
                  selected ? Icons.radio_button_checked : Icons.radio_button_unchecked,
                  color: selected ? colors.primary : colors.outline,
                  size: AppSizes.iconL,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
