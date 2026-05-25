import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/router/routes.dart';
import '../application/listing_draft_controller.dart';
import 'widgets/listing_progress_indicator.dart';

class ListingStep2SpecsScreen extends ConsumerStatefulWidget {
  const ListingStep2SpecsScreen({super.key});
  @override
  ConsumerState<ListingStep2SpecsScreen> createState() => _State();
}

class _State extends ConsumerState<ListingStep2SpecsScreen> {
  String? _fuel;
  String? _transmission;
  int _seats = 5;
  bool _ac = true;
  bool _hydrated = false;
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(listingDraftControllerProvider);
    if (!_hydrated && draft != null) {
      _fuel = draft.fuelType;
      _transmission = draft.transmission;
      _seats = draft.seats ?? 5;
      _ac = draft.acAvailable ?? true;
      _hydrated = true;
    }

    final valid = _fuel != null && _transmission != null;

    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const ListingProgressIndicator(currentStep: 2),
              const SizedBox(height: 24),
              Text('Caractéristiques', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 24),
              DropdownButtonFormField<String>(
                key: const Key('fuel-dropdown'),
                initialValue: _fuel,
                decoration: const InputDecoration(labelText: 'Carburant'),
                items: const [
                  DropdownMenuItem(value: 'essence', child: Text('Essence')),
                  DropdownMenuItem(value: 'diesel', child: Text('Diesel')),
                  DropdownMenuItem(value: 'hybrid', child: Text('Hybride')),
                  DropdownMenuItem(value: 'electric', child: Text('Électrique')),
                ],
                onChanged: (v) => setState(() => _fuel = v),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                key: const Key('transmission-dropdown'),
                initialValue: _transmission,
                decoration: const InputDecoration(labelText: 'Boîte'),
                items: const [
                  DropdownMenuItem(value: 'manual', child: Text('Manuelle')),
                  DropdownMenuItem(value: 'auto', child: Text('Automatique')),
                ],
                onChanged: (v) => setState(() => _transmission = v),
              ),
              const SizedBox(height: 16),
              Text('Places', style: Theme.of(context).textTheme.titleMedium),
              Row(
                children: [
                  IconButton(onPressed: _seats > 2 ? () => setState(() => _seats--) : null, icon: const Icon(Icons.remove_circle_outline)),
                  Text('$_seats', style: Theme.of(context).textTheme.titleLarge),
                  IconButton(onPressed: _seats < 9 ? () => setState(() => _seats++) : null, icon: const Icon(Icons.add_circle_outline)),
                ],
              ),
              SwitchListTile(
                key: const Key('ac-switch'),
                title: const Text('Climatisation'),
                value: _ac,
                onChanged: (v) => setState(() => _ac = v),
              ),
              const SizedBox(height: 24),
              ElevatedButton(
                onPressed: (valid && !_busy) ? _submit : null,
                child: Text(_busy ? 'Enregistrement…' : 'Continuer'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _submit() async {
    setState(() => _busy = true);
    await ref.read(listingDraftControllerProvider.notifier).updateSpecs(
      fuelType: _fuel!, transmission: _transmission!, seats: _seats, acAvailable: _ac,
    );
    if (mounted) context.go(Routes.listingEquipment);
  }
}
