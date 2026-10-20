import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/network_photo.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../../auth/presentation/widgets/sign_in_prompt.dart';
import '../../data/search_providers.dart';
import '../../domain/favorites.dart';
import '../favorites_controller.dart';
import '../widgets/search_widgets.dart';

/// MFC-04F · Mes favoris, with the status of each vehicle.
class FavoritesScreen extends ConsumerWidget {
  const FavoritesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (!ref.watch(isSignedInProvider)) {
      return Scaffold(
        appBar: const AppHeader(title: 'Mes favoris'),
        body: _Message(
          title: 'Retrouvez vos coups de cœur',
          message: favoritesSignInReason,
          action: PrimaryButton(
            label: 'Se connecter',
            onPressed: () => promptSignIn(context, reason: favoritesSignInReason),
          ),
        ),
      );
    }
    final favorites = ref.watch(visibleFavoritesProvider);
    final pending = ref.watch(favoritesProvider.select((state) => state.pending.length));
    return Scaffold(
      appBar: const AppHeader(title: 'Mes favoris'),
      body: switch (favorites) {
        AsyncData(:final value) when value.isEmpty => _Message(
            title: 'Aucun favori pour l’instant',
            message: 'Touchez le cœur d’un véhicule pour le retrouver ici.',
            action: SecondaryButton(label: 'Explorer les véhicules', onPressed: () => context.go(AppRoutes.explore)),
          ),
        AsyncData(:final value) => RefreshIndicator(
            onRefresh: () async {
              await ref.read(favoritesProvider.notifier).sync();
              await ref.read(favoriteListProvider.notifier).refresh();
            },
            child: ListView.separated(
              padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s8, AppSpacing.screenMargin, AppSpacing.s24),
              itemCount: value.length + 1,
              separatorBuilder: (_, _) => AppSpacing.gap12,
              itemBuilder: (context, index) {
                if (index == 0) {
                  return pending == 0
                      ? const SizedBox.shrink()
                      : const InfoNote('Des changements faits hors ligne seront envoyés dès le retour du réseau.');
                }
                return _FavoriteCard(entry: value[index - 1]);
              },
            ),
          ),
        AsyncError(:final error) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(favoriteListProvider),
          ),
        _ => const LoadingView(),
      },
    );
  }
}

class _Message extends StatelessWidget {
  const _Message({required this.title, required this.message, required this.action});

  final String title;
  final String message;
  final Widget action;

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: AppSpacing.screenPadding,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.favorite_border, size: AppSizes.avatar / 2, color: context.colors.primary),
              AppSpacing.gap16,
              Text(title, style: context.textStyles.headlineSmall, textAlign: TextAlign.center),
              AppSpacing.gap8,
              Text(message, style: context.textStyles.bodyMedium, textAlign: TextAlign.center),
              AppSpacing.gap24,
              action,
            ],
          ),
        ),
      );
}

class _FavoriteCard extends StatelessWidget {
  const _FavoriteCard({required this.entry});

  final FavoriteEntry entry;

  @override
  Widget build(BuildContext context) {
    final price = entry.dailyPrice;
    return Material(
      color: context.colors.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: AppRadii.borderL, side: BorderSide(color: context.tokens.divider)),
      child: InkWell(
        onTap: () => context.push(AppRoutes.catalogVehicle(entry.vehicleId)),
        child: Row(
          children: [
            NetworkPhoto(url: entry.mainPhotoUrl, height: AppSizes.mapCardPhoto, width: AppSizes.mapCardPhoto),
            AppSpacing.gap12,
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: AppSpacing.s8),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    StatusBadge(label: entry.status.label, tone: entry.status.tone),
                    AppSpacing.gap4,
                    Text(entry.title, style: context.textStyles.titleMedium, maxLines: 1, overflow: TextOverflow.ellipsis),
                    if (entry.placeLabel.isNotEmpty) Text(entry.placeLabel, style: context.textStyles.bodySmall),
                    Wrap(
                      spacing: AppSpacing.s8,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        if (price != null)
                          Text.rich(TextSpan(children: [
                            TextSpan(text: formatFcfa(price), style: context.textStyles.labelMedium),
                            TextSpan(text: ' / jour', style: context.textStyles.bodySmall),
                          ])),
                        RatingLabel(average: entry.ratingAverage, count: entry.ratingCount),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            FavoriteButton(vehicleId: entry.vehicleId, onPhoto: false),
          ],
        ),
      ),
    );
  }
}
