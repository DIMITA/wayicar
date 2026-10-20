import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../registration_controller.dart';

/// Asks a visitor to sign in before an action tied to an account
/// (favourites, saved searches, booking).
Future<void> promptSignIn(BuildContext context, {required String reason}) => showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (_) => SignInPrompt(reason: reason),
    );

class SignInPrompt extends ConsumerWidget {
  const SignInPrompt({super.key, required this.reason});

  final String reason;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    void open(String path) {
      final router = GoRouter.of(context);
      Navigator.of(context).pop();
      router.push(path);
    }

    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Connectez-vous', style: context.textStyles.headlineSmall),
            AppSpacing.gap8,
            Text(reason, style: context.textStyles.bodyLarge?.copyWith(color: context.tokens.textMuted)),
            AppSpacing.gap24,
            PrimaryButton(label: 'Se connecter', onPressed: () => open(AppRoutes.login)),
            AppSpacing.gap8,
            SecondaryButton(
              label: 'Créer un compte',
              onPressed: () {
                ref.read(registrationControllerProvider.notifier).reset();
                open(AppRoutes.registerPhone);
              },
            ),
          ],
        ),
      ),
    );
  }
}
