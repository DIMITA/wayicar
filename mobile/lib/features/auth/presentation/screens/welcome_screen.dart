import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../registration_controller.dart';

/// Figma 02 · Bienvenue.
class WelcomeScreen extends ConsumerWidget {
  const WelcomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: AppSpacing.screenHorizontal,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                child: SingleChildScrollView(
                  padding: const EdgeInsets.only(top: AppSpacing.s8, bottom: AppSpacing.s24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const _Illustration(),
                      AppSpacing.gap24,
                      const _Pagination(),
                      AppSpacing.gap24,
                      Text(
                        'Louez la bonne voiture, près de chez vous',
                        style: context.textStyles.headlineMedium,
                      ),
                      AppSpacing.gap8,
                      Text(
                        'Des véhicules de particuliers et de professionnels vérifiés. '
                        'Vous réservez en discutant, vous payez par Mobile Money.',
                        style: context.textStyles.bodyLarge?.copyWith(color: context.tokens.textMuted),
                      ),
                    ],
                  ),
                ),
              ),
              PrimaryButton(
                label: 'Commencer',
                onPressed: () {
                  ref.read(registrationControllerProvider.notifier).reset();
                  context.push(AppRoutes.registerPhone);
                },
              ),
              AppSpacing.gap8,
              GhostButton(label: 'J’ai déjà un compte', onPressed: () => context.push(AppRoutes.login)),
              AppSpacing.gap8,
            ],
          ),
        ),
      ),
    );
  }
}

class _Illustration extends StatelessWidget {
  const _Illustration();

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: AppSizes.welcomeIllustrationHeight,
      child: Stack(
        fit: StackFit.expand,
        children: [
          ClipRRect(
            borderRadius: AppRadii.borderXl,
            child: Image.asset(
              AppImages.welcomeIllustration,
              fit: BoxFit.cover,
              semanticLabel: 'Un SUV garé devant une maison',
            ),
          ),
          const Positioned(
            top: AppSpacing.s16,
            left: AppSpacing.s16,
            right: AppSpacing.s16,
            child: ExcludeSemantics(
              child: Column(
                children: [
                  _Bubble(text: 'Bonjour ! La RAV4 est libre samedi ?', sent: false),
                  AppSpacing.gap8,
                  _Bubble(text: 'Oui, je vous la remets à Fidjrossè.', sent: true),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Drawn with three pages; Figma holds only the first one.
class _Pagination extends StatelessWidget {
  const _Pagination();

  static const _pages = 3;

  @override
  Widget build(BuildContext context) => ExcludeSemantics(
        child: Row(
          spacing: AppSizes.pageIndicatorGap,
          children: [
            for (var page = 0; page < _pages; page++)
              Container(
                width: page == 0 ? AppSizes.pageIndicatorActiveWidth : AppSizes.pageIndicatorHeight,
                height: AppSizes.pageIndicatorHeight,
                decoration: BoxDecoration(
                  color: page == 0 ? context.colors.primary : context.colors.outline,
                  borderRadius: AppRadii.borderPagination,
                ),
              ),
          ],
        ),
      );
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.text, required this.sent});

  final String text;
  final bool sent;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    return Align(
      alignment: sent ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        constraints: const BoxConstraints(
          maxWidth: AppSizes.chatBubbleTextWidth + 2 * AppSpacing.s16,
        ),
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
        decoration: BoxDecoration(
          color: sent ? colors.primary : colors.surface,
          borderRadius: sent ? AppRadii.bulleEnvoyee : AppRadii.bulleRecue,
          border: sent ? null : Border.all(color: colors.outlineVariant),
          boxShadow: context.tokens.floatingShadow,
        ),
        child: Text(
          text,
          style: context.textStyles.bodyMedium?.copyWith(
            color: sent ? colors.onPrimary : colors.onSurface,
          ),
        ),
      ),
    );
  }
}
