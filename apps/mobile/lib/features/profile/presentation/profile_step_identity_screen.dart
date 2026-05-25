import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/current_user_provider.dart';
import '../data/users_repository.dart';
import 'widgets/wizard_progress_indicator.dart';

class ProfileStepIdentityScreen extends ConsumerStatefulWidget {
  const ProfileStepIdentityScreen({super.key});

  @override
  ConsumerState<ProfileStepIdentityScreen> createState() => _State();
}

class _State extends ConsumerState<ProfileStepIdentityScreen> {
  final _firstName = TextEditingController();
  final _lastName = TextEditingController();
  bool _busy = false;
  String? _error;
  bool _hydrated = false;

  @override
  void dispose() {
    _firstName.dispose();
    _lastName.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final userAsync = ref.watch(currentUserProvider);

    userAsync.whenData((u) {
      if (!_hydrated) {
        _firstName.text = u.firstName ?? '';
        _lastName.text = u.lastName ?? '';
        _hydrated = true;
      }
    });

    final canContinue =
        _firstName.text.trim().isNotEmpty && _lastName.text.trim().isNotEmpty;

    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const WizardProgressIndicator(currentStep: 1, totalSteps: 3),
              const SizedBox(height: 24),
              Text(
                "Comment t'appelles-tu ?",
                style: Theme.of(context).textTheme.displayMedium,
              ),
              const SizedBox(height: 8),
              Text(
                "Ton vrai prénom et nom — c'est ce que verront les autres utilisateurs.",
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 24),
              TextField(
                key: const Key('first-name-field'),
                controller: _firstName,
                decoration: const InputDecoration(labelText: 'Prénom'),
                maxLength: 60,
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('last-name-field'),
                controller: _lastName,
                decoration: const InputDecoration(labelText: 'Nom'),
                maxLength: 60,
                onChanged: (_) => setState(() {}),
              ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(
                    _error!,
                    style: const TextStyle(color: Colors.red),
                  ),
                ),
              const Spacer(),
              ElevatedButton(
                onPressed: (canContinue && !_busy) ? _submit : null,
                child: Text(_busy ? 'Enregistrement…' : 'Continuer'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(usersRepositoryProvider).updateProfile({
        'firstName': _firstName.text.trim(),
        'lastName': _lastName.text.trim(),
      });
      ref.invalidate(currentUserProvider);
    } catch (_) {
      setState(() {
        _error = 'Connexion impossible — réessaye.';
        _busy = false;
      });
    }
  }
}
