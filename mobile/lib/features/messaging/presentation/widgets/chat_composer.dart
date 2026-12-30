import 'package:flutter/material.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/feedback.dart';
import '../conversation_screen.dart';

/// « Saisie » (Figma 13b).
class ChatComposer extends StatelessWidget {
  const ChatComposer({super.key});

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(
          color: context.colors.surface,
          border: Border(top: BorderSide(color: context.tokens.divider)),
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              AppSpacing.s8,
              AppSpacing.s8 + AppSizes.borderWidth,
              AppSpacing.s16,
              0,
            ),
            child: Row(
              children: [
                ChatIconButton(
                  icon: AppIcons.plus,
                  label: 'Joindre un fichier',
                  onPressed: () => showComingSoon(context),
                ),
                AppSpacing.gap8,
                Expanded(
                  child: Container(
                    height: AppSizes.minTouchTarget,
                    padding: AppSpacing.screenHorizontal,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: context.tokens.neutralSoft, borderRadius: AppRadii.borderPlein),
                    child: TextField(
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => showComingSoon(context),
                      style: context.textStyles.bodyMedium,
                      decoration: InputDecoration.collapsed(
                        hintText: 'Écrire un message…',
                        hintStyle: context.textStyles.bodyMedium?.copyWith(color: context.tokens.textMuted),
                      ),
                    ),
                  ),
                ),
                AppSpacing.gap8,
                Tooltip(
                  message: 'Message vocal',
                  child: Material(
                    color: context.colors.primary,
                    shape: const CircleBorder(),
                    child: InkWell(
                      customBorder: const CircleBorder(),
                      onTap: () => showComingSoon(context),
                      child: SizedBox.square(
                        dimension: AppSizes.minTouchTarget,
                        child: Center(child: AppIcon(AppIcons.micro, color: context.colors.onPrimary)),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
}
