import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/menu_card.dart';
import '../widgets/booking_scaffold.dart';

/// Figma 22 · Assistance. The interface only: no assistance number nor
/// position sharing exists yet, and the screen does not pretend otherwise.
class AssistanceScreen extends StatelessWidget {
  const AssistanceScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  Widget build(BuildContext context) => BookingScaffold(
        bookingId: bookingId,
        title: 'Assistance',
        backgroundColor: context.colors.surface,
        children: (booking) => [
          const _Emergency(),
          AppSpacing.gap20,
          Text('Que se passe-t-il ?', style: context.textStyles.titleLarge),
          AppSpacing.gap20,
          MenuCard(rows: [
            _Situation(
              icon: AppIcons.alerte,
              title: 'Accident',
              detail: 'Choc avec un autre véhicule ou un obstacle',
              onTap: () => context.push(AppRoutes.bookingAccident(bookingId)),
            ),
            for (final (icon, title, detail) in const [
              (AppIcons.car, 'Panne', 'Le véhicule ne démarre plus ou s’est arrêté'),
              (AppIcons.compteur, 'Crevaison', 'Pneu crevé ou à plat'),
              (AppIcons.cle, 'Clés perdues ou bloquées', 'Clés introuvables ou enfermées dans le véhicule'),
              (AppIcons.shieldCheck, 'Vol ou effraction', 'Véhicule volé ou forcé'),
            ])
              _Situation(icon: icon, title: title, detail: detail, onTap: () => showComingSoon(context)),
          ]),
          AppSpacing.gap20,
          const _PositionNote(),
        ],
        actions: (booking) => Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            PrimaryButton(label: 'Appeler l’assistance Wayicar', onPressed: () => showComingSoon(context)),
            AppSpacing.gap8,
            GhostButton(
              label: 'Prévenir ${booking.counterpart.firstName}',
              onPressed: () => context.push(AppRoutes.conversation(bookingId)),
            ),
          ],
        ),
      );
}

class _Emergency extends StatelessWidget {
  const _Emergency();

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
        decoration: BoxDecoration(color: context.tokens.dangerSoft, borderRadius: AppRadii.borderM),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AppIcon(AppIcons.alerte, size: AppSizes.menuIcon, color: context.tokens.danger),
            AppSpacing.gap12,
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Quelqu’un est blessé ?',
                    style: context.textStyles.labelMedium?.copyWith(color: context.tokens.danger),
                  ),
                  AppSpacing.gap2,
                  Text(
                    'Appelez d’abord les secours, puis revenez ici.',
                    style: context.textStyles.bodySmall?.copyWith(color: context.tokens.neutral),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
}

class _Situation extends StatelessWidget {
  const _Situation({required this.icon, required this.title, required this.detail, required this.onTap});

  final String icon;
  final String title;
  final String detail;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(AppSpacing.s16, AppSpacing.s14, AppSpacing.s12, AppSpacing.s14),
          child: Row(
            children: [
              AppIcon(icon, size: AppSizes.menuIcon, color: context.colors.onSurface),
              AppSpacing.gap12,
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title, style: context.textStyles.titleSmall),
                    AppSpacing.gap2,
                    Text(detail, style: context.textStyles.bodySmall),
                  ],
                ),
              ),
              AppSpacing.gap12,
              AppIcon(AppIcons.chevronRight, color: context.tokens.iconMuted),
            ],
          ),
        ),
      );
}

class _PositionNote extends StatelessWidget {
  const _PositionNote();

  @override
  Widget build(BuildContext context) => Row(
        children: [
          AppIcon(AppIcons.mapPin, size: AppSizes.iconLine, color: context.tokens.info),
          AppSpacing.gap8,
          Expanded(
            child: Text(
              'Votre position n’est pas partagée : indiquez où vous êtes à votre interlocuteur.',
              style: context.textStyles.bodySmall?.copyWith(color: context.tokens.info),
            ),
          ),
        ],
      );
}
