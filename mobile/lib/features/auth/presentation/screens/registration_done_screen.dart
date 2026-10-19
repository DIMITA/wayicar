import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/form_screen.dart';

class RegistrationDoneScreen extends StatelessWidget {
  const RegistrationDoneScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return FormScreen(
      title: 'Bienvenue',
      showBack: false,
      content: [
        Center(
          child: CircleAvatar(
            radius: AppSizes.avatar / 2,
            backgroundColor: context.tokens.brandSoft,
            child: AppIcon(AppIcons.shieldCheck, size: AppSizes.avatar / 2, color: context.colors.primary),
          ),
        ),
        const StepHeading(
          title: 'Votre compte est créé',
          subtitle: 'Bienvenue sur Wayicar. Avant votre première réservation, vous devrez '
              'vérifier votre identité. Vous pourrez le faire depuis votre profil.',
        ),
      ],
      actions: [
        PrimaryButton(
          label: 'Découvrir les véhicules',
          onPressed: () => context.go(AppRoutes.home),
        ),
      ],
    );
  }
}
