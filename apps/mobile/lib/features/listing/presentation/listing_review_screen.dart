import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/router/routes.dart';
import '../application/current_user_vehicles_provider.dart';
import '../application/listing_draft_controller.dart';
import '../data/listing_repository.dart';

class ListingReviewScreen extends ConsumerStatefulWidget {
  const ListingReviewScreen({super.key});
  @override
  ConsumerState<ListingReviewScreen> createState() => _State();
}

class _State extends ConsumerState<ListingReviewScreen> {
  bool _busy = false;
  String? _error;

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(listingDraftControllerProvider);
    if (draft == null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) context.go(Routes.home);
      });
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }

    final frontUrl = draft.photoUrls['front'];

    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: ListView(
            children: [
              Text('Récap de ton annonce', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 16),
              if (frontUrl != null) ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: Image.network(frontUrl, height: 180, width: double.infinity, fit: BoxFit.cover),
              ),
              const SizedBox(height: 12),
              Text('${draft.year ?? ''} ${draft.make ?? ''} ${draft.model ?? ''}', style: Theme.of(context).textTheme.titleLarge),
              Text('${draft.seats ?? '-'} places · ${draft.transmission ?? '-'} · ${draft.fuelType ?? '-'}'),
              Text('${draft.dailyPriceFcfa ?? '-'} F / jour', style: const TextStyle(fontWeight: FontWeight.w600)),
              if (draft.withDriverAvailable) Text('Avec chauffeur : ${draft.driverDailyPriceFcfa ?? '-'} F / jour'),
              const Divider(height: 32),
              Text('Lieu', style: Theme.of(context).textTheme.titleMedium),
              Text(draft.pickupAddress ?? ''),
              Text('Livraison : ${draft.deliveryRadiusKm} km'),
              const Divider(height: 32),
              Text('Règles', style: Theme.of(context).textTheme.titleMedium),
              Text('${draft.kmIncludedPerDay} km/jour inclus · ${draft.extraKmPriceFcfa} F/km supp'),
              Text('Fumeur : ${draft.smokingForbidden ? "interdit" : "autorisé"} · Animaux : ${draft.petsForbidden ? "interdits" : "autorisés"}'),
              if (draft.equipment.isNotEmpty) Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text('Équipements : ${draft.equipment.join(", ")}'),
              ),
              const Divider(height: 32),
              Text('${draft.blockedDates.length} date${draft.blockedDates.length == 1 ? '' : 's'} bloquée${draft.blockedDates.length == 1 ? '' : 's'}'),
              if (_error != null) Padding(
                padding: const EdgeInsets.only(top: 16),
                child: Container(
                  padding: const EdgeInsets.all(12),
                  color: Colors.red.shade50,
                  child: Text(_error!, style: TextStyle(color: Colors.red.shade900)),
                ),
              ),
              const SizedBox(height: 32),
              ElevatedButton(
                onPressed: _busy ? null : _submit,
                child: Text(_busy ? 'Envoi en cours…' : 'Soumettre l\'annonce'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _submit() async {
    final draft = ref.read(listingDraftControllerProvider);
    if (draft == null) return;
    setState(() { _busy = true; _error = null; });
    try {
      await ref.read(listingRepositoryProvider).createVehicle(draft);
      await ref.read(listingDraftControllerProvider.notifier).clear();
      ref.invalidate(currentUserVehiclesProvider);
      if (mounted) context.go(Routes.listingPending);
    } catch (_) {
      setState(() { _error = 'Connexion impossible — réessaye.'; _busy = false; });
    }
  }
}
