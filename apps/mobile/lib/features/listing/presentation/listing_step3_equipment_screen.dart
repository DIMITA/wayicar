import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/router/routes.dart';
import '../application/listing_draft_controller.dart';
import 'widgets/listing_progress_indicator.dart';

const _equipmentChoices = <(String, String)>[
  ('gps', 'GPS'),
  ('bluetooth', 'Bluetooth'),
  ('usb', 'USB'),
  ('baby_seat', 'Siège bébé'),
  ('roof_rack', 'Galerie de toit'),
];

class ListingStep3EquipmentScreen extends ConsumerStatefulWidget {
  const ListingStep3EquipmentScreen({super.key});
  @override
  ConsumerState<ListingStep3EquipmentScreen> createState() => _State();
}

class _State extends ConsumerState<ListingStep3EquipmentScreen> {
  Set<String> _equipment = {};
  final _km = TextEditingController(text: '200');
  final _extraKmPrice = TextEditingController(text: '0');
  bool _smokingForbidden = true;
  bool _petsForbidden = false;
  bool _hydrated = false;
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(listingDraftControllerProvider);
    if (!_hydrated && draft != null) {
      _equipment = draft.equipment.toSet();
      _km.text = draft.kmIncludedPerDay.toString();
      _extraKmPrice.text = draft.extraKmPriceFcfa.toString();
      _smokingForbidden = draft.smokingForbidden;
      _petsForbidden = draft.petsForbidden;
      _hydrated = true;
    }

    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const ListingProgressIndicator(currentStep: 3),
              const SizedBox(height: 24),
              Text('Équipement et règles', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 16),
              Text('Équipements', style: Theme.of(context).textTheme.titleMedium),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: _equipmentChoices.map((choice) {
                  final code = choice.$1;
                  final label = choice.$2;
                  return FilterChip(
                    label: Text(label),
                    selected: _equipment.contains(code),
                    onSelected: (v) => setState(() {
                      if (v) {
                        _equipment.add(code);
                      } else {
                        _equipment.remove(code);
                      }
                    }),
                  );
                }).toList(),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _km,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                decoration: const InputDecoration(labelText: 'Km inclus par jour'),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _extraKmPrice,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                decoration: const InputDecoration(labelText: 'Tarif km supplémentaire (FCFA)'),
                onChanged: (_) => setState(() {}),
              ),
              SwitchListTile(
                title: const Text('Fumeur interdit'),
                value: _smokingForbidden,
                onChanged: (v) => setState(() => _smokingForbidden = v),
              ),
              SwitchListTile(
                title: const Text('Animaux interdits'),
                value: _petsForbidden,
                onChanged: (v) => setState(() => _petsForbidden = v),
              ),
              const SizedBox(height: 24),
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

  Future<void> _submit() async {
    setState(() => _busy = true);
    await ref.read(listingDraftControllerProvider.notifier).updateEquipment(
      equipment: _equipment.toList(),
      kmIncludedPerDay: int.tryParse(_km.text) ?? 200,
      extraKmPriceFcfa: int.tryParse(_extraKmPrice.text) ?? 0,
      smokingForbidden: _smokingForbidden,
      petsForbidden: _petsForbidden,
    );
    if (mounted) context.go(Routes.listingPhotos);
  }
}
