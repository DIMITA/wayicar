import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../../core/router/routes.dart';
import '../application/listing_draft_controller.dart';
import '../domain/photo_slot.dart';
import 'widgets/listing_progress_indicator.dart';

class ListingStep4PhotosScreen extends ConsumerStatefulWidget {
  const ListingStep4PhotosScreen({super.key});
  @override
  ConsumerState<ListingStep4PhotosScreen> createState() => _State();
}

class _State extends ConsumerState<ListingStep4PhotosScreen> {
  @override
  void initState() {
    super.initState();
    // If no photos yet, auto-open camera at first slot.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final draft = ref.read(listingDraftControllerProvider);
      if (draft == null || draft.photoUrls.isEmpty) {
        if (mounted) context.go(Routes.listingPhotosCapture);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final draft = ref.watch(listingDraftControllerProvider);
    final photoUrls = draft?.photoUrls ?? const <String, String>{};
    final missing = photoSlotOrder.where((s) => !photoUrls.containsKey(s.apiValue)).toList();

    return Scaffold(
      appBar: AppBar(),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const ListingProgressIndicator(currentStep: 4),
              const SizedBox(height: 16),
              Text('Tes 6 photos', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 8),
              Text(
                '${photoUrls.length} / 6 prises${missing.isEmpty ? ' — tout est OK.' : '. Tape sur un emplacement pour le refaire.'}',
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 20),
              Expanded(
                child: GridView.count(
                  crossAxisCount: 3,
                  crossAxisSpacing: 8,
                  mainAxisSpacing: 8,
                  children: photoSlotOrder.map((slot) {
                    final url = photoUrls[slot.apiValue];
                    return GestureDetector(
                      onTap: () => context.go(Routes.listingPhotosCapture, extra: slot.apiValue),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: url != null
                            ? Stack(
                                fit: StackFit.expand,
                                children: [
                                  Image.network(
                                    url,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => const ColoredBox(color: Colors.black26),
                                  ),
                                  Positioned(
                                    left: 6,
                                    bottom: 6,
                                    child: Text(
                                      slot.label,
                                      style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                                    ),
                                  ),
                                  const Positioned(
                                    top: 6,
                                    right: 6,
                                    child: Icon(Icons.check_circle, color: Colors.green, size: 18),
                                  ),
                                ],
                              )
                            : _DottedPlaceholder(label: slot.label),
                      ),
                    );
                  }).toList(),
                ),
              ),
              const SizedBox(height: 12),
              ElevatedButton(
                onPressed: missing.isEmpty ? () => context.go(Routes.listingPricing) : null,
                child: Text(missing.isEmpty ? 'Continuer' : 'Continuer (${missing.length} restantes)'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DottedPlaceholder extends StatelessWidget {
  final String label;
  const _DottedPlaceholder({required this.label});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        border: Border.all(color: Colors.black26, width: 1.5),
        borderRadius: BorderRadius.circular(10),
        color: Colors.white,
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.add, color: Colors.black54),
          const SizedBox(height: 4),
          Text(label, style: const TextStyle(fontSize: 10, color: Colors.black54)),
        ],
      ),
    );
  }
}
