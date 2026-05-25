import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/router/routes.dart';
import '../../../listing/application/current_user_vehicles_provider.dart';
import '../../../listing/presentation/widgets/vehicle_card.dart';
import '../../../realtime/realtime_client.dart';
import '../../../realtime/realtime_provider.dart';

class MyListingsScreen extends ConsumerWidget {
  const MyListingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    ref.listen<AsyncValue<RealtimeEvent>>(
      realtimeEventsProvider,
      (prev, next) {
        next.whenData((evt) {
          if (evt.type != 'vehicle.statusChanged') return;
          ref.invalidate(currentUserVehiclesProvider);
          final isApproved = evt.status == 'approved';
          final message = isApproved
              ? "Ton annonce ${evt.summary ?? ''} a été approuvée 🎉"
              : "Ton annonce ${evt.summary ?? ''} a été refusée${evt.rejectReason != null ? ' — ${evt.rejectReason}' : ''}";
          ScaffoldMessenger.maybeOf(context)?.showSnackBar(
            SnackBar(
              content: Text(message),
              backgroundColor: isApproved ? Colors.green.shade700 : Colors.red.shade700,
            ),
          );
        });
      },
    );

    final vehicles = ref.watch(currentUserVehiclesProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Mes annonces')),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () async => ref.invalidate(currentUserVehiclesProvider),
          child: vehicles.when(
            loading: () => const Center(child: CircularProgressIndicator()),
            error: (e, _) => Center(
              child: Padding(padding: const EdgeInsets.all(24), child: Text('Erreur : $e')),
            ),
            data: (list) {
              if (list.isEmpty) {
                return ListView(
                  padding: const EdgeInsets.all(24),
                  children: [
                    const SizedBox(height: 80),
                    const Center(child: Icon(Icons.directions_car, size: 64, color: Colors.black26)),
                    const SizedBox(height: 16),
                    Text(
                      'Tu n\'as pas encore mis de véhicule en location. Ça prend ~5 min : photos, prix, calendrier.',
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.bodyLarge,
                    ),
                    const SizedBox(height: 24),
                    Center(
                      child: ElevatedButton(
                        onPressed: () => context.go(Routes.listingIntro),
                        child: const Text('+ Ajouter une voiture'),
                      ),
                    ),
                  ],
                );
              }
              final pendingCount = list.where((v) => v.status == 'pending').length;
              return ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: Text(
                      '${list.length} annonce${list.length == 1 ? '' : 's'}'
                      '${pendingCount > 0 ? ' · $pendingCount en attente' : ''}',
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                  ),
                  ...list.map((v) => VehicleCard(vehicle: v)),
                  const SizedBox(height: 8),
                  OutlinedButton(
                    onPressed: () => context.go(Routes.listingIntro),
                    child: const Text('+ Ajouter une voiture'),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}
