import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/router/routes.dart';
import '../application/listing_draft_controller.dart';
import 'widgets/listing_progress_indicator.dart';

class ListingStep5PricingScreen extends ConsumerStatefulWidget {
  const ListingStep5PricingScreen({super.key});
  @override
  ConsumerState<ListingStep5PricingScreen> createState() => _State();
}

class _State extends ConsumerState<ListingStep5PricingScreen> {
  final _price = TextEditingController();
  final _driverPrice = TextEditingController();
  final _pickup = TextEditingController();
  bool _withDriver = false;
  int _radius = 0;
  bool _hydrated = false;
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(listingDraftControllerProvider);
    if (!_hydrated && draft != null) {
      _price.text = draft.dailyPriceFcfa?.toString() ?? '';
      _driverPrice.text = draft.driverDailyPriceFcfa?.toString() ?? '';
      _pickup.text = draft.pickupAddress ?? '';
      _withDriver = draft.withDriverAvailable;
      _radius = draft.deliveryRadiusKm;
      _hydrated = true;
    }

    final price = int.tryParse(_price.text);
    final driverPrice = int.tryParse(_driverPrice.text);
    final valid = price != null && price >= 1000 &&
        _pickup.text.trim().isNotEmpty &&
        (!_withDriver || (driverPrice != null && driverPrice >= 0));

    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const ListingProgressIndicator(currentStep: 5),
              const SizedBox(height: 24),
              Text('Prix et lieu', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 24),
              TextField(
                controller: _price,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                decoration: const InputDecoration(labelText: 'Prix par jour (FCFA, min 1000)'),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 8),
              SwitchListTile(
                key: const Key('driver-switch'),
                title: const Text('Proposer ma voiture avec chauffeur'),
                value: _withDriver,
                onChanged: (v) => setState(() => _withDriver = v),
              ),
              if (_withDriver) Padding(
                padding: const EdgeInsets.only(top: 8),
                child: TextField(
                  key: const Key('driver-price-field'),
                  controller: _driverPrice,
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  decoration: const InputDecoration(labelText: 'Prix chauffeur par jour (FCFA)'),
                  onChanged: (_) => setState(() {}),
                ),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _pickup,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'Adresse de remise'),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 16),
              Text('Rayon de livraison : $_radius km', style: Theme.of(context).textTheme.titleMedium),
              Slider(
                min: 0, max: 50, divisions: 50,
                value: _radius.toDouble(),
                label: '$_radius km',
                onChanged: (v) => setState(() => _radius = v.toInt()),
              ),
              const SizedBox(height: 16),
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
    await ref.read(listingDraftControllerProvider.notifier).updatePricing(
      dailyPriceFcfa: int.parse(_price.text),
      withDriverAvailable: _withDriver,
      driverDailyPriceFcfa: _withDriver ? int.parse(_driverPrice.text) : null,
      pickupAddress: _pickup.text.trim(),
      deliveryRadiusKm: _radius,
    );
    if (mounted) context.go(Routes.listingAvailability);
  }
}
