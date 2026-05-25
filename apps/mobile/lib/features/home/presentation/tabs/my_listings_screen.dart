import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/router/routes.dart';
import '../../../../core/theme/colors.dart';
import '../../../../shared/widgets/cp_header.dart';
import '../../../listing/application/current_user_vehicles_provider.dart';
import '../../../listing/presentation/widgets/vehicle_card.dart';
import '../../../realtime/realtime_client.dart';
import '../../../realtime/realtime_provider.dart';

class MyListingsScreen extends ConsumerWidget {
  const MyListingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // ── Realtime snackbar — UNTOUCHED ────────────────────────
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
              backgroundColor:
                  isApproved ? CpColors.sage : CpColors.terraDeep,
            ),
          );
        });
      },
    );

    final vehicles = ref.watch(currentUserVehiclesProvider);

    return Scaffold(
      backgroundColor: CpColors.paper,
      body: SafeArea(
        child: vehicles.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (e, _) => Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Text('Erreur : $e'),
            ),
          ),
          data: (list) {
            // ── Header subtitle ───────────────────────────────
            final count = list.length;
            final pendingCount = list.where((v) => v.status == 'pending').length;
            final pendingHint =
                pendingCount > 0 ? ' · $pendingCount en attente' : '';
            final subtitle =
                '$count annonce${count != 1 ? 's' : ''}$pendingHint';

            if (list.isEmpty) {
              // ── Empty state ─────────────────────────────────
              return Column(
                children: [
                  CpHeader(title: 'Mes annonces', subtitle: subtitle),
                  Expanded(
                    child: ListView(
                      padding: const EdgeInsets.all(24),
                      children: [
                        const SizedBox(height: 60),
                        const Center(
                          child: Icon(
                            Icons.directions_car,
                            size: 64,
                            color: CpColors.cocoa3,
                          ),
                        ),
                        const SizedBox(height: 16),
                        Text(
                          'Tu n\'as pas encore mis de véhicule en location.'
                          ' Ça prend ~5 min : photos, prix, calendrier.',
                          textAlign: TextAlign.center,
                          style: Theme.of(context)
                              .textTheme
                              .bodyLarge
                              ?.copyWith(color: CpColors.cocoa3),
                        ),
                        const SizedBox(height: 24),
                        Center(
                          child: ElevatedButton(
                            onPressed: () => context.go(Routes.listingIntro),
                            child: const Text('+ Ajouter une voiture'),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              );
            }

            // ── List state ──────────────────────────────────
            return Column(
              children: [
                CpHeader(title: 'Mes annonces', subtitle: subtitle),
                Expanded(
                  child: RefreshIndicator(
                    onRefresh: () async =>
                        ref.invalidate(currentUserVehiclesProvider),
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                      children: [
                        ...list.map((v) => VehicleCard(vehicle: v)),
                        const SizedBox(height: 8),
                        OutlinedButton(
                          onPressed: () => context.go(Routes.listingIntro),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(
                              color: CpColors.cocoa,
                              width: 1.5,
                            ),
                            shape: const StadiumBorder(),
                            padding: const EdgeInsets.symmetric(vertical: 14),
                          ),
                          child: const Text('+ Ajouter une voiture'),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}
