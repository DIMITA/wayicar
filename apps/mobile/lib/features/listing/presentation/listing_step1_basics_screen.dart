import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/router/routes.dart';
import '../application/listing_draft_controller.dart';
import 'widgets/listing_progress_indicator.dart';

class ListingStep1BasicsScreen extends ConsumerStatefulWidget {
  const ListingStep1BasicsScreen({super.key});
  @override
  ConsumerState<ListingStep1BasicsScreen> createState() => _State();
}

class _State extends ConsumerState<ListingStep1BasicsScreen> {
  final _make = TextEditingController();
  final _model = TextEditingController();
  final _year = TextEditingController();
  final _plate = TextEditingController();
  final _mileage = TextEditingController();
  bool _hydrated = false;
  bool _busy = false;
  String? _error;

  static const _minYear = 1990;
  static int get _maxYear => DateTime.now().year + 1;

  @override
  void dispose() {
    _make.dispose();
    _model.dispose();
    _year.dispose();
    _plate.dispose();
    _mileage.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(listingDraftControllerProvider);
    if (!_hydrated && draft != null) {
      _make.text = draft.make ?? '';
      _model.text = draft.model ?? '';
      _year.text = draft.year?.toString() ?? '';
      _plate.text = draft.plateNumber ?? '';
      _mileage.text = draft.mileageKm?.toString() ?? '';
      _hydrated = true;
    }

    final year = int.tryParse(_year.text);
    final mileage = int.tryParse(_mileage.text);
    final valid = _make.text.trim().isNotEmpty &&
        _model.text.trim().isNotEmpty &&
        year != null && year >= _minYear && year <= _maxYear &&
        _plate.text.trim().isNotEmpty &&
        mileage != null && mileage >= 0;

    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const ListingProgressIndicator(currentStep: 1),
              const SizedBox(height: 24),
              Text('Le véhicule', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 24),
              TextField(
                key: const Key('make-field'),
                controller: _make,
                decoration: const InputDecoration(labelText: 'Marque'),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('model-field'),
                controller: _model,
                decoration: const InputDecoration(labelText: 'Modèle'),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('year-field'),
                controller: _year,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                decoration: InputDecoration(labelText: 'Année ($_minYear–$_maxYear)'),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('plate-field'),
                controller: _plate,
                decoration: const InputDecoration(labelText: 'Plaque'),
                onChanged: (_) => setState(() {}),
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('mileage-field'),
                controller: _mileage,
                keyboardType: TextInputType.number,
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                decoration: const InputDecoration(labelText: 'Kilométrage'),
                onChanged: (_) => setState(() {}),
              ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(_error!, style: const TextStyle(color: Colors.red)),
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
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(listingDraftControllerProvider.notifier).updateBasics(
        make: _make.text.trim(),
        model: _model.text.trim(),
        year: int.parse(_year.text),
        plateNumber: _plate.text.trim(),
        mileageKm: int.parse(_mileage.text),
      );
      if (mounted) context.go(Routes.listingSpecs);
    } catch (_) {
      setState(() {
        _error = "Erreur lors de l'enregistrement.";
        _busy = false;
      });
    }
  }
}
