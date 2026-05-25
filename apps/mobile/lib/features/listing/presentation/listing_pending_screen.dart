import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/router/routes.dart';
import '../application/current_user_vehicles_provider.dart';
import '../../realtime/realtime_provider.dart';
import '../../realtime/realtime_client.dart';

class ListingPendingScreen extends ConsumerStatefulWidget {
  const ListingPendingScreen({super.key});
  @override
  ConsumerState<ListingPendingScreen> createState() => _State();
}

class _State extends ConsumerState<ListingPendingScreen> {
  String? _lastSeenStatus;

  @override
  Widget build(BuildContext context) {
    ref.listen<AsyncValue<RealtimeEvent>>(realtimeEventsProvider, (prev, next) {
      next.whenData((evt) {
        if (evt.type == 'vehicle.statusChanged') {
          ref.invalidate(currentUserVehiclesProvider);
        }
      });
    });

    ref.listen(currentUserVehiclesProvider, (prev, next) {
      next.whenData((list) {
        if (list.isEmpty) return;
        final latest = list.first;
        if (_lastSeenStatus == null) {
          _lastSeenStatus = latest.status;
          return;
        }
        if (_lastSeenStatus == 'pending' && latest.status != 'pending') {
          final approved = latest.status == 'approved';
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text(
              approved
                  ? 'Ton annonce a été approuvée 🎉'
                  : 'Ton annonce a été refusée — voir détails',
            ),
            backgroundColor:
                approved ? Colors.green.shade700 : Colors.red.shade700,
          ),);
          final router = GoRouter.of(context);
          Future.delayed(const Duration(seconds: 2), () {
            if (!mounted) return;
            router.go(Routes.home);
          });
        }
        _lastSeenStatus = latest.status;
      });
    });

    return Scaffold(
      appBar: AppBar(automaticallyImplyLeading: false),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Spacer(),
              const Icon(Icons.directions_car, size: 80),
              const SizedBox(height: 16),
              Text(
                'Annonce envoyée à la modération',
                style: Theme.of(context).textTheme.displayMedium,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 12),
              Text(
                'Tu seras notifié dès que c\'est validé. Habituellement < 24h.',
                style: Theme.of(context).textTheme.bodyLarge,
                textAlign: TextAlign.center,
              ),
              const Spacer(),
              ElevatedButton(
                onPressed: () => context.go(Routes.home),
                child: const Text('Voir mes annonces'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
