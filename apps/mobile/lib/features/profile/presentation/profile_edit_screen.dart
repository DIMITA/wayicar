import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../auth/application/auth_controller.dart';
import '../../auth/domain/auth_state.dart';
import '../data/profile_repository.dart';

class ProfileEditScreen extends ConsumerStatefulWidget {
  const ProfileEditScreen({super.key});
  @override
  ConsumerState<ProfileEditScreen> createState() => _State();
}

class _State extends ConsumerState<ProfileEditScreen> {
  final _firstName = TextEditingController();
  final _lastName = TextEditingController();
  String? _role;
  String _city = 'cotonou';
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    if (_firstName.text.trim().isEmpty || _role == null) {
      setState(() => _error = 'Tous les champs sont obligatoires');
      return;
    }
    setState(() { _busy = true; _error = null; });
    try {
      await ref.read(profileRepositoryProvider).updateProfile(
        firstName: _firstName.text.trim(),
        lastName: _lastName.text.trim(),
        city: _city,
        role: _role,
      );
      if (!mounted) return;
      final auth = ref.read(authControllerProvider);
      if (auth is AuthAuthenticated) {
        ref.read(authControllerProvider.notifier).setAuthenticated(
          userId: auth.userId,
          firstName: _firstName.text.trim(),
          kycStatus: auth.kycStatus,
          profileComplete: true,
        );
      }
    } catch (e) {
      setState(() { _error = 'Erreur. Réessaie.'; _busy = false; });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
            const SizedBox(height: 24),
            Text('Profil', style: Theme.of(context).textTheme.displayMedium),
            const SizedBox(height: 24),
            TextField(controller: _firstName, decoration: const InputDecoration(labelText: 'Prénom')),
            const SizedBox(height: 12),
            TextField(controller: _lastName, decoration: const InputDecoration(labelText: 'Nom')),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _city,
              items: const [DropdownMenuItem(value: 'cotonou', child: Text('Cotonou'))],
              decoration: const InputDecoration(labelText: 'Ville'),
              onChanged: (v) => setState(() => _city = v ?? 'cotonou'),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _role,
              items: const [
                DropdownMenuItem(value: 'host', child: Text('Je propose ma voiture')),
                DropdownMenuItem(value: 'guest', child: Text('Je veux louer')),
                DropdownMenuItem(value: 'both', child: Text('Les deux')),
              ],
              decoration: const InputDecoration(labelText: 'Je suis'),
              onChanged: (v) => setState(() => _role = v),
            ),
            if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_error!, style: const TextStyle(color: Colors.red))),
            const Spacer(),
            ElevatedButton(
              onPressed: _busy ? null : _submit,
              child: Text(_busy ? 'Enregistrement…' : 'Continuer'),
            ),
          ],
          ),
        ),
      ),
    );
  }
}
