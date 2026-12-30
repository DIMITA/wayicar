import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/review_rules.dart';
import '../review_controllers.dart';
import 'review_widgets.dart';

/// Figma 18 « Avis »: « Comment s’est passée la location ? » and five stars that open the review
/// with the tapped rating. Hidden when the review cannot be written any more.
class RateRentalPrompt extends ConsumerWidget {
  const RateRentalPrompt({super.key, required this.bookingId, required this.counterpart});

  final String bookingId;

  /// First name of the other party.
  final String counterpart;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final reviews = ref.watch(bookingReviewsProvider(bookingId)).value;
    if (reviews == null) return const SizedBox.shrink();
    if (reviews.submitted) {
      return Text('Merci, votre avis est envoyé.', style: context.textStyles.bodyMedium);
    }
    if (!reviews.canWrite) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Comment s’est passée la location ?', style: context.textStyles.titleMedium),
        AppSpacing.gap12,
        StarRating(
          value: reviews.mine?.rating,
          label: 'Noter la location',
          onChanged: (rating) => context.push(AppRoutes.bookingReview(bookingId, rating: rating)),
        ),
        AppSpacing.gap24,
        PrimaryButton(
          label: 'Noter $counterpart',
          onPressed: () => context.push(AppRoutes.bookingReview(bookingId)),
        ),
      ],
    );
  }
}

/// Vehicle sheet (ECR-08): the reputation and the latest reviews, real data only.
class VehicleReviewsSection extends ConsumerWidget {
  const VehicleReviewsSection({super.key, required this.vehicleId});

  static const shown = 3;

  final String vehicleId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final page = ref.watch(vehicleReviewsProvider(vehicleId)).value;
    if (page == null) return const SizedBox.shrink();
    final items = page.page.items.take(shown).toList();
    return SectionCard(
      title: 'Avis des locataires',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ReputationSummary(reputation: page.reputation),
          if (items.isEmpty)
            Text('Soyez le premier à louer ce véhicule et à le noter.', style: context.textStyles.bodySmall)
          else
            for (final review in items) ...[AppSpacing.gap12, ReviewCard(review: review)],
          if (page.page.total > shown) ...[
            AppSpacing.gap8,
            Text('${countLabel(page.page.total)} au total', style: context.textStyles.bodySmall),
          ],
        ],
      ),
    );
  }
}

/// Figma 14 « Statistiques »: rentals, average rating and cancellations of the signed-in user.
class ProfileStats extends ConsumerWidget {
  const ProfileStats({super.key, required this.isOwner});

  final bool isOwner;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final reviews = ref.watch(myReviewsProvider).value;
    if (reviews == null) return const SizedBox.shrink();
    final reputation = isOwner && reviews.asOwner.count > 0 ? reviews.asOwner : reviews.asRenter;
    final tiles = [
      ('${reviews.rentals}', reviews.rentals > 1 ? 'locations' : 'location'),
      (averageLabel(reputation.average), 'note moyenne'),
      ('${reviews.cancellations}', reviews.cancellations > 1 ? 'annulations' : 'annulation'),
    ];
    return InkWell(
      onTap: () => context.push(AppRoutes.myReviews),
      child: Row(
        children: [
          for (var i = 0; i < tiles.length; i++) ...[
            if (i > 0) AppSpacing.gap8,
            Expanded(
              child: Container(
                padding: const EdgeInsets.all(AppSpacing.s12),
                decoration: BoxDecoration(
                  color: context.colors.surface,
                  borderRadius: AppRadii.borderM,
                  border: Border.all(color: context.tokens.divider),
                ),
                child: Column(
                  children: [
                    Text(tiles[i].$1, style: context.textStyles.titleLarge, maxLines: 1),
                    AppSpacing.gap2,
                    Text(
                      tiles[i].$2,
                      style: context.textStyles.bodySmall,
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
