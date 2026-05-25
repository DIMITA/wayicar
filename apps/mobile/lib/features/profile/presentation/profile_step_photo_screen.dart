import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import '../application/current_user_provider.dart';
import '../data/profile_photo_picker.dart';
import '../data/users_repository.dart';
import 'widgets/wizard_progress_indicator.dart';

class ProfileStepPhotoScreen extends ConsumerStatefulWidget {
  const ProfileStepPhotoScreen({super.key});
  @override
  ConsumerState<ProfileStepPhotoScreen> createState() => _State();
}

class _State extends ConsumerState<ProfileStepPhotoScreen> {
  String? _localPhotoUrl;
  bool _uploading = false;
  String? _error;

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(currentUserProvider).valueOrNull;
    final displayedPhoto = _localPhotoUrl ?? user?.photoUrl;

    return Scaffold(
      appBar: AppBar(leading: const BackButton()),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const WizardProgressIndicator(currentStep: 2, totalSteps: 3),
              const SizedBox(height: 24),
              Text('Ajoute ta photo', style: Theme.of(context).textTheme.displayMedium),
              const SizedBox(height: 8),
              Text(
                'Une vraie photo rassure tes futurs locataires et hôtes.',
                style: Theme.of(context).textTheme.bodyLarge,
              ),
              const SizedBox(height: 32),
              Center(
                child: GestureDetector(
                  key: const Key('avatar-placeholder'),
                  onTap: _uploading ? null : _openPicker,
                  child: SizedBox(
                    width: 120,
                    height: 120,
                    child: ClipOval(
                      child: _uploading
                          ? const ColoredBox(
                              color: Colors.black12,
                              child: Center(child: CircularProgressIndicator()),
                            )
                          : (displayedPhoto != null
                              ? Image.network(
                                  displayedPhoto,
                                  fit: BoxFit.cover,
                                  errorBuilder: (_, __, ___) => const ColoredBox(
                                    color: Colors.black12,
                                    child: Center(child: Icon(Icons.person, size: 48)),
                                  ),
                                )
                              : const ColoredBox(
                                  color: Colors.black12,
                                  child: Center(child: Icon(Icons.camera_alt, size: 48)),
                                )),
                    ),
                  ),
                ),
              ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 16),
                  child: Text(
                    _error!,
                    style: const TextStyle(color: Colors.red),
                    textAlign: TextAlign.center,
                  ),
                ),
              const Spacer(),
              ElevatedButton(
                onPressed: (displayedPhoto != null && !_uploading) ? _continue : null,
                child: const Text('Continuer'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openPicker() {
    showModalBottomSheet<void>(
      context: context,
      builder: (ctx) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              key: const Key('source-camera'),
              leading: const Icon(Icons.camera_alt),
              title: const Text('Prendre une photo'),
              onTap: () {
                Navigator.pop(ctx);
                _pick(ImageSource.camera);
              },
            ),
            ListTile(
              key: const Key('source-gallery'),
              leading: const Icon(Icons.photo),
              title: const Text('Choisir depuis la galerie'),
              onTap: () {
                Navigator.pop(ctx);
                _pick(ImageSource.gallery);
              },
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _pick(ImageSource source) async {
    setState(() {
      _uploading = true;
      _error = null;
    });
    try {
      final url =
          await ref.read(profilePhotoPickerProvider).pickAndUpload(source: source);
      if (url == null) {
        setState(() => _uploading = false);
        return;
      }
      await ref
          .read(usersRepositoryProvider)
          .updateProfile({'photoUrl': url});
      ref.invalidate(currentUserProvider);
      setState(() {
        _localPhotoUrl = url;
        _uploading = false;
      });
    } catch (_) {
      setState(() {
        _error = "Échec de l'upload — réessaye.";
        _uploading = false;
      });
    }
  }

  void _continue() {
    // Navigation handled by router guard — invalidating currentUserProvider triggers the redirect.
    ref.invalidate(currentUserProvider);
  }
}
