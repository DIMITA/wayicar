import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_shadows.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/network_photo.dart';
import '../../../../shared/widgets/round_icon_button.dart';
import '../../../auth/presentation/widgets/sign_in_prompt.dart';
import '../../domain/search_results.dart';
import '../compare_controller.dart';
import '../favorites_controller.dart';

const favoritesSignInReason =
    'Connectez-vous pour enregistrer vos favoris et les retrouver sur tous vos appareils.';

/// Heart laid on a photo (MFC-04F). Visitors are invited to sign in.
class FavoriteButton extends ConsumerWidget {
  const FavoriteButton({super.key, required this.vehicleId, this.onPhoto = true});

  final String vehicleId;

  /// Round light background, to stay readable on any photo.
  final bool onPhoto;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final favorite = ref.watch(favoritesProvider.select((state) => state.contains(vehicleId)));
    Future<void> toggle() async {
      final feedback = await ref.read(favoritesProvider.notifier).toggle(vehicleId);
      if (!context.mounted) return;
      if (feedback.needsSignIn) return promptSignIn(context, reason: favoritesSignInReason);
      if (feedback.message case final message?) showMessage(context, message);
    }

    final icon = favorite
        ? Icon(Icons.favorite, size: AppSizes.iconM, color: context.tokens.danger)
        : AppIcon(AppIcons.heart, color: context.colors.onSurface);
    final label = favorite ? 'Retirer des favoris' : 'Ajouter aux favoris';
    if (onPhoto) {
      return RoundIconButton(
        label: label,
        icon: AppIcons.heart,
        toggled: favorite,
        floating: true,
        onPressed: toggle,
        child: icon,
      );
    }
    return Semantics(
      button: true,
      toggled: favorite,
      label: label,
      excludeSemantics: true,
      onTap: toggle,
      child: InkResponse(
        onTap: toggle,
        radius: AppSizes.minTouchTarget / 2,
        child: SizedBox.square(dimension: AppSizes.minTouchTarget, child: Center(child: icon)),
      ),
    );
  }
}

/// « Comparer » action of a card or of the sheet (MFC-04E).
class CompareToggle extends ConsumerWidget {
  const CompareToggle({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final added = ref.watch(compareProvider.select((ids) => ids.contains(vehicleId)));
    return TextButton.icon(
      onPressed: () {
        final outcome = ref.read(compareProvider.notifier).toggle(vehicleId);
        showMessage(context, outcome.message);
      },
      icon: Icon(added ? Icons.check : Icons.compare_arrows, size: AppSizes.iconS),
      label: Text(added ? 'Comparé' : 'Comparer'),
    );
  }
}

/// « ★ 4,6 (9) », or the absence of reviews said in words. Without [count],
/// the average alone.
class RatingLabel extends StatelessWidget {
  const RatingLabel({super.key, required this.average, this.count, this.starSize = AppSizes.iconS});

  final double? average;
  final int? count;
  final double starSize;

  @override
  Widget build(BuildContext context) {
    final rating = average;
    if (rating == null) return Text('Pas encore d’avis', style: context.textStyles.bodySmall);
    final value = formatRating(rating);
    return Semantics(
      label: ['Note $value sur 5', if (count != null) '$count avis'].join(', '),
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          AppIcon(AppIcons.star, size: starSize, color: context.tokens.star),
          AppSpacing.gap4,
          Text(
            count == null ? value : '$value ($count)',
            style: context.textStyles.labelSmall?.copyWith(color: context.colors.onSurface),
          ),
        ],
      ),
    );
  }
}

/// White pill laid on the photo (Figma « Étiquette », 40:158).
class BadgePill extends StatelessWidget {
  const BadgePill(this.label, {super.key, this.icon});

  final String label;
  final String? icon;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.fromLTRB(AppSpacing.s8, AppSpacing.s4, AppSpacing.s10, AppSpacing.s4),
        decoration: BoxDecoration(color: context.colors.surface, borderRadius: AppRadii.borderPlein),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon case final icon?) ...[
              AppIcon(icon, size: AppSizes.iconXs, color: context.colors.primary),
              AppSpacing.gap4,
            ],
            Text(label, style: context.textStyles.labelSmall?.copyWith(color: context.colors.onSurface)),
          ],
        ),
      );
}

/// Figma « Carte véhicule » (40:147) for a search result.
class ResultCard extends StatelessWidget {
  const ResultCard({super.key, required this.result, required this.onTap});

  final VehicleResult result;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(borderRadius: AppRadii.borderL, boxShadow: context.tokens.cardShadow),
        child: Material(
          color: context.colors.surface,
          clipBehavior: Clip.antiAlias,
          borderRadius: AppRadii.borderL,
          child: InkWell(
            onTap: onTap,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Stack(
                  children: [
                    NetworkPhoto(url: result.mainPhotoUrl),
                    Positioned(
                      top: AppSpacing.s12,
                      left: AppSpacing.s12,
                      right: AppSizes.minTouchTarget + AppSpacing.s24,
                      child: Wrap(
                        spacing: AppSpacing.s4,
                        runSpacing: AppSpacing.s4,
                        children: [
                          // The KYC is required to list a vehicle: always true.
                          const BadgePill('Propriétaire vérifié', icon: AppIcons.shieldCheck),
                          for (final badge in result.badges) BadgePill(badge.label),
                        ],
                      ),
                    ),
                    Positioned(
                      top: AppSpacing.s12,
                      right: AppSpacing.s12,
                      child: FavoriteButton(vehicleId: result.id),
                    ),
                  ],
                ),
                Padding(padding: const EdgeInsets.all(AppSpacing.s16), child: _ResultDetails(result: result)),
              ],
            ),
          ),
        ),
      );
}

/// « Contenu » (40:163).
class _ResultDetails extends StatelessWidget {
  const _ResultDetails({required this.result});

  final VehicleResult result;

  @override
  Widget build(BuildContext context) {
    final place = [
      if (result.placeLabel.isNotEmpty) result.placeLabel,
      if (result.distanceKm case final km?) formatDistanceKm(km),
    ].join(' · ');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: AppSpacing.s8,
      children: [
        Row(
          children: [
            Expanded(child: Text(result.title, style: context.textStyles.titleMedium)),
            AppSpacing.gap8,
            RatingLabel(average: result.ratingAverage, count: result.ratingCount),
          ],
        ),
        if (place.isNotEmpty)
          Row(
            children: [
              AppIcon(AppIcons.mapPin, size: AppSizes.iconS, color: context.tokens.textMuted),
              AppSpacing.gap4,
              Flexible(child: Text(place, style: context.textStyles.bodySmall)),
            ],
          ),
        Wrap(
          spacing: AppSpacing.s16,
          runSpacing: AppSpacing.s4,
          children: [
            if (result.seats case final seats?) _Spec(icon: AppIcons.places, label: '$seats places'),
            if (result.transmission case final transmission?) _Spec(icon: AppIcons.boite, label: transmission.label),
            if (result.airConditioned) const _Spec(icon: AppIcons.clim, label: 'Climatisée'),
          ],
        ),
        const Divider(),
        _ResultPrice(result: result),
      ],
    );
  }
}

class _Spec extends StatelessWidget {
  const _Spec({required this.icon, required this.label});

  final String icon;
  final String label;

  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          AppIcon(icon, size: AppSizes.iconS, color: context.tokens.textMuted),
          AppSpacing.gap4,
          Text(label, style: context.textStyles.labelSmall?.copyWith(color: context.tokens.neutral)),
        ],
      );
}

/// « 35 000 FCFA / jour » and, with dates, the total of the stay.
class _ResultPrice extends StatelessWidget {
  const _ResultPrice({required this.result});

  final VehicleResult result;

  @override
  Widget build(BuildContext context) => Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        spacing: AppSpacing.s4,
        children: [
          Text(formatFcfa(result.dailyPrice), style: context.tokens.price),
          Text('/ jour', style: context.textStyles.bodySmall),
          if (result.period case final period?)
            Expanded(
              child: Text(
                '${formatFcfa(period.totalAmount)} au total',
                style: context.textStyles.bodySmall,
                textAlign: TextAlign.end,
              ),
            ),
        ],
      );
}

/// Pinned at the bottom while vehicles wait to be compared.
class CompareBar extends ConsumerWidget {
  const CompareBar({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final count = ref.watch(compareProvider.select((ids) => ids.length));
    if (count == 0) return const SizedBox.shrink();
    final ready = count >= minCompared;
    return DecoratedBox(
      decoration: BoxDecoration(color: context.colors.surface, boxShadow: AppShadows.barreBasse),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.screenMargin, vertical: AppSpacing.s8),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  ready
                      ? '$count véhicules à comparer'
                      : '1 véhicule sélectionné : ajoutez-en un autre pour comparer',
                  style: context.textStyles.bodyMedium,
                ),
              ),
              AppSpacing.gap12,
              SizedBox(
                width: AppSizes.compareColumn,
                child: PrimaryButton(
                  label: 'Comparer',
                  onPressed: ready ? () => context.push(AppRoutes.compare) : null,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// « Hors ligne : résultats du 20 oct. à 10h15 » above an offline copy.
class OfflineCopyNote extends StatelessWidget {
  const OfflineCopyNote({super.key, required this.label});

  final String label;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
        decoration: BoxDecoration(color: context.tokens.warningSoft, borderRadius: AppRadii.borderM),
        child: Row(
          children: [
            Icon(Icons.cloud_off, size: AppSizes.iconS, color: context.tokens.warning),
            AppSpacing.gap8,
            Expanded(
              child: Text(label, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.warning)),
            ),
          ],
        ),
      );
}
