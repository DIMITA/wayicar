import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_shadows.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/network_photo.dart';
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
    final color = favorite ? context.tokens.danger : context.colors.onSurface;
    Future<void> toggle() async {
      final feedback = await ref.read(favoritesProvider.notifier).toggle(vehicleId);
      if (!context.mounted) return;
      if (feedback.needsSignIn) return promptSignIn(context, reason: favoritesSignInReason);
      if (feedback.message case final message?) showMessage(context, message);
    }

    final icon = Icon(favorite ? Icons.favorite : Icons.favorite_border, size: AppSizes.iconM, color: color);
    return Semantics(
      button: true,
      toggled: favorite,
      label: favorite ? 'Retirer des favoris' : 'Ajouter aux favoris',
      excludeSemantics: true,
      child: InkResponse(
        onTap: toggle,
        radius: AppSizes.minTouchTarget / 2,
        child: SizedBox.square(
          dimension: AppSizes.minTouchTarget,
          child: Center(
            child: onPhoto
                ? Container(
                    width: AppSizes.photoButton,
                    height: AppSizes.photoButton,
                    decoration: BoxDecoration(color: context.tokens.photoButton, shape: BoxShape.circle),
                    alignment: Alignment.center,
                    child: icon,
                  )
                : icon,
          ),
        ),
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

/// « ★ 4,6 (9) », or the absence of reviews said in words.
class RatingLabel extends StatelessWidget {
  const RatingLabel({super.key, required this.average, required this.count});

  final double? average;
  final int count;

  @override
  Widget build(BuildContext context) {
    final rating = average;
    if (rating == null) return Text('Pas encore d’avis', style: context.textStyles.bodySmall);
    return Semantics(
      label: 'Note ${formatRating(rating)} sur 5, $count avis',
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.star_rounded, size: AppSizes.iconS, color: context.tokens.star),
          AppSpacing.gap2,
          Text(formatRating(rating), style: context.textStyles.labelMedium),
          AppSpacing.gap2,
          Text('($count)', style: context.textStyles.bodySmall),
        ],
      ),
    );
  }
}

/// Soft pill laid on the photo: « Nouveau », « Promotion »…
class BadgePill extends StatelessWidget {
  const BadgePill(this.label, {super.key, this.highlighted = false});

  final String label;
  final bool highlighted;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s8, vertical: AppSpacing.s2),
        decoration: BoxDecoration(
          color: highlighted ? context.colors.primary : context.tokens.photoButton,
          borderRadius: AppRadii.borderPlein,
        ),
        child: Text(
          label,
          style: context.textStyles.labelSmall?.copyWith(
            color: highlighted ? context.colors.onPrimary : context.colors.onSurface,
            fontWeight: FontWeight.w600,
          ),
        ),
      );
}

/// « 35 000 FCFA / jour » and, with dates, the total for the period.
class PriceLine extends StatelessWidget {
  const PriceLine({super.key, required this.dailyPrice, this.period});

  final int dailyPrice;
  final PeriodPrice? period;

  @override
  Widget build(BuildContext context) {
    final total = period;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text.rich(TextSpan(children: [
          TextSpan(text: formatFcfa(dailyPrice), style: context.tokens.price),
          TextSpan(text: ' / jour', style: context.textStyles.bodySmall),
        ])),
        if (total != null)
          Text(
            '${formatFcfa(total.totalAmount)} pour ${total.days} jour${total.days > 1 ? 's' : ''}',
            style: context.textStyles.labelMedium?.copyWith(color: context.tokens.textMuted),
          ),
      ],
    );
  }
}

/// Figma « Carte véhicule » for a search result: photo, badges, heart,
/// title, rating, place and distance, specs, price for the period.
class ResultCard extends StatelessWidget {
  const ResultCard({super.key, required this.result, required this.onTap});

  final VehicleResult result;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final place = [
      if (result.placeLabel.isNotEmpty) result.placeLabel,
      if (result.distanceKm case final km?) formatDistanceKm(km),
    ].join(' · ');
    return Material(
      color: context.colors.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: AppRadii.borderL, side: BorderSide(color: context.tokens.divider)),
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
                  right: AppSizes.minTouchTarget + AppSpacing.s12,
                  child: Wrap(
                    spacing: AppSpacing.s4,
                    runSpacing: AppSpacing.s4,
                    children: [
                      for (final badge in result.badges)
                        BadgePill(badge.label, highlighted: badge == ListingBadge.promotion),
                    ],
                  ),
                ),
                Positioned(
                  top: AppSpacing.s4,
                  right: AppSpacing.s4,
                  child: FavoriteButton(vehicleId: result.id),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(AppSpacing.s16, AppSpacing.s12, AppSpacing.s8, AppSpacing.s8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.only(right: AppSpacing.s8),
                    child: Row(
                      children: [
                        Expanded(child: Text(result.title, style: context.textStyles.titleMedium)),
                        RatingLabel(average: result.ratingAverage, count: result.ratingCount),
                      ],
                    ),
                  ),
                  if (place.isNotEmpty) ...[AppSpacing.gap4, Text(place, style: context.textStyles.bodySmall)],
                  if (result.specs.isNotEmpty) ...[
                    AppSpacing.gap2,
                    Text(result.specs, style: context.textStyles.bodySmall),
                  ],
                  AppSpacing.gap8,
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(child: PriceLine(dailyPrice: result.dailyPrice, period: result.period)),
                      CompareToggle(vehicleId: result.id),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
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
