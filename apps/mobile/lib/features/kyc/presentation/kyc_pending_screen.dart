import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/api_endpoints.dart';
import '../../../core/network/providers.dart';
import '../../auth/application/auth_controller.dart';
import '../../auth/domain/auth_state.dart';

class KycPendingScreen extends ConsumerStatefulWidget {
  const KycPendingScreen({super.key});
  @override
  ConsumerState<KycPendingScreen> createState() => _State();
}

class _State extends ConsumerState<KycPendingScreen> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 30), (_) => _check());
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _check() async {
    try {
      final dio = ref.read(dioClientProvider);
      final res = await dio.raw.get(ApiEndpoints.me);
      final status = res.data['kycStatus'] as String?;
      if (status == 'approved' || status == 'rejected') {
        final auth = ref.read(authControllerProvider);
        if (auth is AuthAuthenticated) {
          ref.read(authControllerProvider.notifier).setAuthenticated(
            userId: auth.userId,
            firstName: auth.firstName,
            kycStatus: status!,
            profileComplete: true,
          );
        }
      }
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.hourglass_top, size: 80),
              const SizedBox(height: 24),
              Text(
                'Vérification en cours',
                style: Theme.of(context).textTheme.displayMedium,
              ),
              const SizedBox(height: 8),
              const Text(
                'Un agent carPool examine ton dossier. Validation sous 24h. On t\'envoie une notification dès que c\'est validé.',
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
