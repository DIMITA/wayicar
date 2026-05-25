import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/router/routes.dart';
import '../application/listing_draft_controller.dart';
import '../data/vehicle_photo_uploader.dart';
import '../domain/photo_slot.dart';
import 'widgets/photo_slot_overlay.dart';

class ListingStep4CameraScreen extends ConsumerStatefulWidget {
  const ListingStep4CameraScreen({super.key});
  @override
  ConsumerState<ListingStep4CameraScreen> createState() => _State();
}

class _State extends ConsumerState<ListingStep4CameraScreen> {
  late PhotoSlot _slot;
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final draft = ref.read(listingDraftControllerProvider);
    final taken = draft?.photoUrls.keys.toSet() ?? <String>{};
    _slot = photoSlotOrder.firstWhere(
      (s) => !taken.contains(s.apiValue),
      orElse: () => photoSlotOrder.first,
    );
  }

  Future<void> _capture(ImageSource source) async {
    setState(() { _busy = true; _error = null; });
    try {
      final url = await ref.read(vehiclePhotoUploaderProvider).captureAndUpload(_slot, source: source);
      if (url == null) {
        setState(() => _busy = false);
        return;
      }
      await ref.read(listingDraftControllerProvider.notifier).addPhoto(_slot.apiValue, url);
      if (!mounted) return;

      final draft = ref.read(listingDraftControllerProvider);
      final taken = draft?.photoUrls.keys.toSet() ?? <String>{};
      if (taken.length == 6) {
        context.go(Routes.listingPhotos);
        return;
      }
      final nextSlot = photoSlotOrder.firstWhere(
        (s) => !taken.contains(s.apiValue),
        orElse: () => _slot,
      );
      setState(() { _slot = nextSlot; _busy = false; });
    } catch (_) {
      setState(() { _error = "Échec de l'upload — réessaye."; _busy = false; });
    }
  }

  void _skip() {
    final draft = ref.read(listingDraftControllerProvider);
    final taken = draft?.photoUrls.keys.toSet() ?? <String>{};
    final remaining = photoSlotOrder.where((s) => !taken.contains(s.apiValue) && s != _slot).toList();
    if (remaining.isEmpty) {
      context.go(Routes.listingPhotos);
    } else {
      setState(() => _slot = remaining.first);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(
        child: Stack(
          children: [
            const Center(child: Icon(Icons.camera_alt, color: Colors.white24, size: 80)),
            PhotoSlotOverlay(slot: _slot),
            Positioned(
              top: 16, left: 16, right: 16,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  IconButton(icon: const Icon(Icons.close, color: Colors.white), onPressed: () => context.go(Routes.listingPhotos)),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                    decoration: BoxDecoration(color: Colors.black54, borderRadius: BorderRadius.circular(999)),
                    child: Text(
                      '${photoSlotOrder.indexOf(_slot) + 1}/6 — ${_slot.label}',
                      style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w500),
                    ),
                  ),
                  TextButton(onPressed: _busy ? null : _skip, child: const Text('Passer', style: TextStyle(color: Colors.white))),
                ],
              ),
            ),
            Positioned(
              bottom: 80, left: 0, right: 0,
              child: Center(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(color: Colors.black54, borderRadius: BorderRadius.circular(8)),
                  child: Text(_slot.instruction, style: const TextStyle(color: Colors.white, fontSize: 13)),
                ),
              ),
            ),
            if (_error != null) Positioned(
              bottom: 130, left: 16, right: 16,
              child: Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(color: Colors.red.withValues(alpha: 0.85), borderRadius: BorderRadius.circular(8)),
                child: Text(_error!, textAlign: TextAlign.center, style: const TextStyle(color: Colors.white)),
              ),
            ),
            Positioned(
              bottom: 24, left: 0, right: 0,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                children: [
                  IconButton(
                    key: const Key('gallery-button'),
                    iconSize: 32,
                    icon: const Icon(Icons.photo_library, color: Colors.white70),
                    onPressed: _busy ? null : () => _capture(ImageSource.gallery),
                  ),
                  GestureDetector(
                    key: const Key('shutter-button'),
                    onTap: _busy ? null : () => _capture(ImageSource.camera),
                    child: Container(
                      width: 64, height: 64,
                      decoration: BoxDecoration(shape: BoxShape.circle, color: Colors.white, border: Border.all(color: Colors.white, width: 3)),
                      child: _busy ? const Padding(padding: EdgeInsets.all(16), child: CircularProgressIndicator(strokeWidth: 3)) : null,
                    ),
                  ),
                  const SizedBox(width: 48),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
