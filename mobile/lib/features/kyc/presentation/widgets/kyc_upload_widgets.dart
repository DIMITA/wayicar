import 'dart:io';

import 'package:flutter/material.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/async_states.dart';
import '../kyc_upload_controller.dart';

/// One side of a document: preview once taken, capture buttons otherwise.
class KycPhotoSlot extends StatelessWidget {
  const KycPhotoSlot({
    super.key,
    required this.label,
    required this.path,
    required this.onCamera,
    this.onGallery,
    this.enabled = true,
  });

  final String label;
  final String? path;
  final VoidCallback onCamera;

  /// Null hides the gallery choice (the selfie is taken live).
  final VoidCallback? onGallery;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final photo = path;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: context.textStyles.labelLarge),
        AppSpacing.gap8,
        Container(
          height: AppSizes.kycDocumentPreviewHeight,
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: context.tokens.surfaceMuted,
            borderRadius: AppRadii.borderM,
            border: Border.all(color: context.tokens.divider),
          ),
          child: photo == null ? _EmptyPreview(label: label) : _Preview(path: photo, label: label),
        ),
        AppSpacing.gap8,
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: enabled ? onCamera : null,
                icon: const Icon(Icons.photo_camera_outlined),
                label: Text(photo == null ? 'Prendre la photo' : 'Reprendre'),
              ),
            ),
            if (onGallery != null) ...[
              AppSpacing.gap8,
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: enabled ? onGallery : null,
                  icon: const Icon(Icons.photo_library_outlined),
                  label: const Text('Galerie'),
                ),
              ),
            ],
          ],
        ),
      ],
    );
  }
}

class _EmptyPreview extends StatelessWidget {
  const _EmptyPreview({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(Icons.add_a_photo_outlined, size: AppSizes.iconL, color: context.tokens.iconMuted),
        AppSpacing.gap8,
        Text('$label : aucune photo', style: context.textStyles.bodySmall),
      ],
    );
  }
}

class _Preview extends StatelessWidget {
  const _Preview({required this.path, required this.label});

  final String path;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      image: true,
      label: '$label : photo ajoutée',
      child: Image.file(
        File(path),
        fit: BoxFit.cover,
        cacheHeight: (AppSizes.kycDocumentPreviewHeight * 3).round(),
        errorBuilder: (context, _, _) => Center(
          child: Text('Photo ajoutée', style: context.textStyles.bodySmall),
        ),
      ),
    );
  }
}

/// Progress of a 3G upload, then its error with the reassurance that nothing
/// is lost.
class KycUploadStatus extends StatelessWidget {
  const KycUploadStatus({super.key, required this.state});

  static const draftKept = 'Vos photos et vos informations restent enregistrées sur ce téléphone : '
      'réessayez dès que le réseau revient.';

  final KycUploadState state;

  @override
  Widget build(BuildContext context) {
    final failure = state.failure;
    if (failure != null) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          FailureMessage(failure.message),
          if (failure.isNetwork || failure.code == AppFailure.unknownCode) ...[
            AppSpacing.gap8,
            InfoNote(draftKept),
          ],
        ],
      );
    }
    if (!state.isBusy) return const SizedBox.shrink();
    final preparing = state.phase == UploadPhase.preparing;
    final percent = (state.progress * 100).round();
    return Semantics(
      liveRegion: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            preparing ? 'Préparation des photos…' : 'Envoi en cours : $percent %',
            style: context.textStyles.bodyMedium,
          ),
          AppSpacing.gap8,
          ClipRRect(
            borderRadius: AppRadii.borderPlein,
            child: LinearProgressIndicator(
              minHeight: AppSizes.progressBarHeight,
              value: preparing ? null : state.progress,
            ),
          ),
        ],
      ),
    );
  }
}
