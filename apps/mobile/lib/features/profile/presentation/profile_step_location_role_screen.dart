import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../application/current_user_provider.dart';
import '../data/users_repository.dart';
import 'widgets/city_picker.dart';
import 'widgets/geolocation_port.dart';
import 'widgets/role_card.dart';
import 'widgets/wizard_progress_indicator.dart';

class ProfileStepLocationRoleScreen extends ConsumerStatefulWidget {
  final GeolocationPort? geolocation;
  const ProfileStepLocationRoleScreen({super.key, this.geolocation});
  @override
  ConsumerState<ProfileStepLocationRoleScreen> createState() => _State();
}

class _State extends ConsumerState<ProfileStepLocationRoleScreen> {
  String? _city;
  String? _role;
  bool _busy = false;
  String? _error;

  @override
  Widget build(BuildContext context) {
    final canFinish = (_city != null && _city!.isNotEmpty) && _role != null && !_busy;

    return Scaffold(
      appBar: AppBar(leading: const BackButton()),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const WizardProgressIndicator(currentStep: 3, totalSteps: 3),
              const SizedBox(height: 24),
              Text('Où es-tu et que cherches-tu ?', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 24),
              Text('Ta ville', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              CityPicker(
                onCitySelected: (c) => setState(() => _city = c),
                geolocation: widget.geolocation,
              ),
              const SizedBox(height: 24),
              Text('Tu es...', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              RoleCard(
                key: const Key('role-card-guest'),
                icon: '🚗',
                title: 'Je veux louer',
                subtitle: 'Trouver une voiture pour mes déplacements',
                selected: _role == 'guest',
                onTap: () => setState(() => _role = 'guest'),
              ),
              const SizedBox(height: 12),
              RoleCard(
                key: const Key('role-card-host'),
                icon: '🔑',
                title: 'Je propose ma voiture',
                subtitle: 'Mettre ma voiture en location quand je ne l\'utilise pas',
                selected: _role == 'host',
                onTap: () => setState(() => _role = 'host'),
              ),
              const SizedBox(height: 12),
              RoleCard(
                key: const Key('role-card-both'),
                icon: '🔄',
                title: 'Les deux',
                subtitle: 'Louer et proposer ma voiture',
                selected: _role == 'both',
                onTap: () => setState(() => _role = 'both'),
              ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 16),
                  child: Text(_error!, style: const TextStyle(color: Colors.red)),
                ),
              const SizedBox(height: 24),
              ElevatedButton(
                onPressed: canFinish ? _finish : null,
                child: Text(_busy ? 'Enregistrement…' : 'Terminer'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _finish() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(usersRepositoryProvider).updateProfile({'city': _city, 'role': _role});
      ref.invalidate(currentUserProvider);
    } catch (_) {
      setState(() {
        _error = 'Connexion impossible — réessaye.';
        _busy = false;
      });
    }
  }
}
