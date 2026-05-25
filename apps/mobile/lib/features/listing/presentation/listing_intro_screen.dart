import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/router/routes.dart';
import '../application/listing_draft_controller.dart';

class ListingIntroScreen extends ConsumerWidget {
  const ListingIntroScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final draft = ref.watch(listingDraftControllerProvider);
    final hasDraft = draft != null;

    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 16),
              Text('Mettre une voiture en location', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 12),
              Text(
                hasDraft
                    ? 'Tu as un brouillon en cours. Tu peux le reprendre ou recommencer à zéro.'
                    : '~5 min. On te guide étape par étape : photos, prix, calendrier.',
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const Spacer(),
              if (hasDraft) ...[
                ElevatedButton(
                  onPressed: () {
                    final step = draft.currentStep;
                    final route = switch (step) {
                      'specs' => Routes.listingSpecs,
                      'equipment' => Routes.listingEquipment,
                      'photos' => Routes.listingPhotos,
                      'pricing' => Routes.listingPricing,
                      'availability' => Routes.listingAvailability,
                      'review' => Routes.listingReview,
                      _ => Routes.listingBasics,
                    };
                    context.go(route);
                  },
                  child: const Text('Reprendre le brouillon'),
                ),
                const SizedBox(height: 12),
                OutlinedButton(
                  onPressed: () async {
                    await ref.read(listingDraftControllerProvider.notifier).clear();
                    if (context.mounted) context.go(Routes.listingBasics);
                  },
                  child: const Text('Recommencer à zéro'),
                ),
              ] else
                ElevatedButton(
                  onPressed: () => context.go(Routes.listingBasics),
                  child: const Text('Démarrer'),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
