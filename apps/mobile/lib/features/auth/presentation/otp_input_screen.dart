import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/auth_controller.dart';
import '../data/auth_repository.dart';
import '../domain/auth_state.dart';
import '../../profile/application/current_user_provider.dart';

class OtpInputScreen extends ConsumerStatefulWidget {
  const OtpInputScreen({super.key});
  @override
  ConsumerState<OtpInputScreen> createState() => _State();
}

class _State extends ConsumerState<OtpInputScreen> {
  final _ctl = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    final auth = ref.read(authControllerProvider);
    if (auth is! AuthOtpSent) return;
    setState(() { _busy = true; _error = null; });
    try {
      final r = await ref.read(authRepositoryProvider).verifyOtp(auth.phone, _ctl.text.trim());
      if (!mounted) return;
      ref.read(authControllerProvider.notifier).setAuthenticated(
        userId: r.userId, firstName: r.firstName, kycStatus: r.kycStatus, profileComplete: r.profileComplete,
      );
      // Drop any stale /users/me state cached from a previous auth session.
      ref.invalidate(currentUserProvider);
    } catch (e) {
      setState(() { _error = 'Code invalide ou expiré'; _busy = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    final phone = auth is AuthOtpSent ? auth.phone : '';
    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => ref.read(authControllerProvider.notifier).cancelOtp(),
        ),
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 8),
              Text('Vérification', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 8),
              Text('Saisis le code à 6 chiffres envoyé au $phone.', style: Theme.of(context).textTheme.bodyLarge),
              const SizedBox(height: 24),
              TextField(
                controller: _ctl,
                keyboardType: TextInputType.number,
                maxLength: 6,
                decoration: const InputDecoration(labelText: 'Code', counterText: ''),
              ),
              if (_error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Text(_error!, style: const TextStyle(color: Colors.red))),
              const Spacer(),
              ElevatedButton(onPressed: _busy ? null : _submit, child: Text(_busy ? 'Vérification…' : 'Valider')),
            ],
          ),
        ),
      ),
    );
  }
}
