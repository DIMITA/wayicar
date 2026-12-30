import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_icons.dart';
import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';

/// Shown while `main` opens the local storage, before the real app exists.
class StartupApp extends StatelessWidget {
  const StartupApp({super.key});

  @override
  Widget build(BuildContext context) => MaterialApp(
        debugShowCheckedModeBanner: false,
        theme: AppTheme.light(),
        home: const StartupScreen(),
      );
}

/// Figma 01 · Démarrage (45:160).
class StartupScreen extends StatelessWidget {
  const StartupScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: context.colors.surface,
        body: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                // Shrinks rather than overflows on a small phone.
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Column(
                    children: [
                      SvgPicture.asset(
                        AppImages.logoVertical,
                        width: AppSizes.startupLogoWidth,
                        height: AppSizes.startupLogoHeight,
                        semanticsLabel: 'Wayicar',
                      ),
                      AppSpacing.gap24,
                      Text(
                        'Allez plus loin, en toute confiance.',
                        style: context.textStyles.bodyLarge?.copyWith(color: context.tokens.textMuted),
                      ),
                    ],
                  ),
                ),
              ),
              const Padding(padding: EdgeInsets.only(bottom: AppSpacing.s48), child: _LoadingDots()),
            ],
          ),
        ),
      );
}

/// « Chargement » (45:182). Still, as drawn: Figma defines no animation.
class _LoadingDots extends StatelessWidget {
  const _LoadingDots();

  @override
  Widget build(BuildContext context) => Semantics(
        label: 'Chargement',
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          spacing: AppSpacing.s8,
          children: [
            for (var i = 0; i < 3; i++)
              Container(
                width: AppSizes.startupDot,
                height: AppSizes.startupDot,
                decoration: const BoxDecoration(color: AppColors.vert500, shape: BoxShape.circle),
              ),
          ],
        ),
      );
}
