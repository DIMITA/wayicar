import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/review_models.dart';
import '../review_controllers.dart';
import '../widgets/review_widgets.dart';

/// ECR-15 « Avis et réputation » (MFC-10E): reputation as owner and as driver, reviews to give,
/// received and given.
class MyReviewsScreen extends ConsumerWidget {
  const MyReviewsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final reviews = ref.watch(myReviewsProvider);
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: const AppHeader(title: 'Avis et réputation'),
        body: switch (reviews) {
          AsyncValue(:final value?) => RefreshIndicator(
            onRefresh: () => ref.refresh(myReviewsProvider.future),
            child: _Content(reviews: value),
          ),
          AsyncValue(:final error?) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(myReviewsProvider),
          ),
          _ => const LoadingView(),
        },
      ),
    );
  }
}

class _Content extends StatelessWidget {
  const _Content({required this.reviews});

  final MyReviews reviews;

  @override
  Widget build(BuildContext context) {
    return NestedScrollView(
      headerSliverBuilder: (context, _) => [
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s16, AppSpacing.screenMargin, 0),
          sliver: SliverList.list(
            children: [
              if (reviews.asOwner.count > 0 || reviews.asOwner.badges.isNotEmpty) ...[
                SectionCard(
                  child: ReputationSummary(reputation: reviews.asOwner, title: 'Comme propriétaire'),
                ),
                AppSpacing.gap12,
              ],
              SectionCard(
                child: ReputationSummary(reputation: reviews.asRenter, title: 'Comme conducteur'),
              ),
              AppSpacing.gap8,
            ],
          ),
        ),
        SliverToBoxAdapter(
          child: TabBar(
            isScrollable: true,
            tabAlignment: TabAlignment.start,
            tabs: [
              Tab(text: 'À donner (${reviews.pending.length})'),
              Tab(text: 'Reçus (${reviews.received.length})'),
              Tab(text: 'Donnés (${reviews.given.length})'),
            ],
          ),
        ),
      ],
      body: TabBarView(
        children: [
          _ReviewList(
            reviews: reviews.pending,
            empty: 'Aucun avis en attente : merci d’avoir noté vos locations.',
            builder: (review) => _PendingTile(review: review),
          ),
          _ReviewList(
            reviews: reviews.received,
            empty: 'Vous n’avez pas encore reçu d’avis.',
            builder: (review) => ReviewCard(
              review: review,
              actions: [
                if (review.canRespond && review.bookingId != null)
                  TextButton(
                    onPressed: () => context.push(AppRoutes.bookingReview(review.bookingId!)),
                    child: const Text('Répondre'),
                  ),
              ],
            ),
          ),
          _ReviewList(
            reviews: reviews.given,
            empty: 'Vous n’avez pas encore donné d’avis.',
            builder: (review) => ReviewCard(
              review: review,
              trailing: review.bookingId == null
                  ? null
                  : IconButton(
                      tooltip: 'Ouvrir',
                      icon: const Icon(Icons.chevron_right),
                      onPressed: () => context.push(AppRoutes.bookingReview(review.bookingId!)),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ReviewList extends StatelessWidget {
  const _ReviewList({required this.reviews, required this.empty, required this.builder});

  final List<Review> reviews;
  final String empty;
  final Widget Function(Review review) builder;

  @override
  Widget build(BuildContext context) {
    if (reviews.isEmpty) {
      return ListView(
        padding: AppSpacing.screenPadding,
        children: [Text(empty, style: context.textStyles.bodyMedium, textAlign: TextAlign.center)],
      );
    }
    return ListView.separated(
      padding: AppSpacing.screenPadding,
      itemCount: reviews.length,
      separatorBuilder: (_, _) => AppSpacing.gap12,
      itemBuilder: (_, index) => builder(reviews[index]),
    );
  }
}

class _PendingTile extends StatelessWidget {
  const _PendingTile({required this.review});

  final Review review;

  @override
  Widget build(BuildContext context) {
    final deadline = review.deadline;
    return SectionCard(
      child: Material(
        type: MaterialType.transparency,
        child: ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text('Notez ${review.subjectName ?? 'votre location'}'),
          subtitle: deadline == null ? null : Text('Avant le ${formatShortDate(deadline.toLocal())}'),
          trailing: const Icon(Icons.chevron_right),
          onTap: review.bookingId == null ? null : () => context.push(AppRoutes.bookingReview(review.bookingId!)),
        ),
      ),
    );
  }
}
