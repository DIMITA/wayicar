import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/media/photo_capture.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/photo_slots.dart';
import '../../domain/vehicle.dart';
import '../../domain/vehicle_catalog.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_drafts.dart';
import '../vehicle_photos_controller.dart';
import 'vehicle_photo_grid.dart';
import 'vehicle_widgets.dart';

/// MFC-03C (Figma 16): guided shots, gallery import, queue with progress,
/// order (first = main photo), rejected photos with their reason.
class VehiclePhotosPanel extends ConsumerWidget {
  const VehiclePhotosPanel({
    super.key,
    required this.vehicleId,
    required this.catalog,
    this.editable = true,
    this.showCounter = true,
  });

  final String vehicleId;
  final VehicleCatalog catalog;

  /// False during the review: photos are frozen.
  final bool editable;

  /// False in the wizard, whose bar says how many are missing.
  final bool showCounter;

  static const draftKept = 'Vos photos restent enregistrées sur ce téléphone : '
      'elles seront envoyées dès le retour du réseau.';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(vehiclePhotosProvider(vehicleId));
    final controller = ref.read(vehiclePhotosProvider(vehicleId).notifier);
    final limits = catalog.limits;
    final counted = state.counted;
    final taken = {for (final photo in counted) ?photo.angle};

    Future<void> add(CaptureSource source, [PhotoAngle? angle]) async {
      final failure = await controller.add(source, angle: angle, maxPhotos: limits.maxPhotos);
      if (failure != null && context.mounted) showMessage(context, failure.message);
    }

    Future<void> act(Future<AppFailure?> action, String done) async {
      final failure = await action;
      if (context.mounted) showMessage(context, failure?.message ?? done);
    }

    Future<void> remove(VehiclePhoto photo) async {
      final confirmed = await confirmAction(
        context,
        title: 'Supprimer cette photo ?',
        message: 'Elle sera retirée de votre annonce.',
        confirmLabel: 'Supprimer',
        isDestructive: true,
      );
      if (confirmed) await act(controller.remove(photo.id), 'Photo supprimée.');
    }

    Future<void> openActions(VehiclePhoto photo) async {
      final index = counted.indexWhere((item) => item.id == photo.id);
      final action = await showPhotoActions(context, photo: photo, index: index, count: counted.length);
      if (!context.mounted) return;
      switch (action) {
        case PhotoAction.main:
          await act(controller.setMain(photo.id), 'Photo principale modifiée.');
        case PhotoAction.earlier:
          await act(controller.move(index, index - 1), 'Ordre des photos enregistré.');
        case PhotoAction.later:
          await act(controller.move(index, index + 1), 'Ordre des photos enregistré.');
        case PhotoAction.remove:
          await remove(photo);
        case null:
      }
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (showCounter) ...[
          _Counter(count: counted.length, pending: state.queue.length, limits: limits),
          AppSpacing.gap16,
        ],
        if (!editable) ...[
          const InfoNote('Les photos sont figées pendant la validation de votre annonce.'),
          AppSpacing.gap16,
        ],
        VehiclePhotoGrid(
          photos: counted,
          missing: editable ? missingSlots([...taken, for (final photo in state.queue) photo.angle]) : const [],
          onTake: (angle) => add(CaptureSource.camera, angle),
          onOpen: editable ? openActions : null,
          onRemove: editable ? remove : null,
        ),
        if (editable) ...[
          AppSpacing.gap20,
          const _Tip(),
          AppSpacing.gap20,
          ExpansionTile(
            tilePadding: EdgeInsets.zero,
            childrenPadding: const EdgeInsets.only(bottom: AppSpacing.s8),
            shape: const Border(),
            trailing: AppIcon(AppIcons.chevronDown, color: context.tokens.textMuted),
            title: Text('Ajouter d’autres photos', style: context.textStyles.labelMedium),
            children: [
              _MorePhotos(taken: taken, onAdd: add),
            ],
          ),
        ],
        if (state.queue.isNotEmpty) ...[
          AppSpacing.gap16,
          for (var i = 0; i < state.queue.length; i++)
            _PendingRow(
              photo: state.queue[i],
              progress: i == 0 && state.uploading ? state.progress : null,
              onRemove: () => controller.discard(state.queue[i]),
            ),
        ],
        if (state.failure case final failure?) ...[
          AppSpacing.gap12,
          FailureMessage(failure.message),
          if (failure.isNetwork && state.queue.isNotEmpty) ...[
            AppSpacing.gap8,
            const InfoNote(draftKept),
            GhostButton(label: 'Réessayer l’envoi', onPressed: controller.uploadQueue),
          ],
        ],
        if (state.rejected.isNotEmpty) ...[
          AppSpacing.gap16,
          Text('Photos refusées', style: context.textStyles.labelMedium),
          AppSpacing.gap8,
          for (final photo in state.rejected)
            _RejectedRow(
              key: ValueKey(photo.id),
              photo: photo,
              onRemove: editable ? () => remove(photo) : null,
            ),
        ],
      ],
    );
  }
}

class _Counter extends StatelessWidget {
  const _Counter({required this.count, required this.pending, required this.limits});

  final int count;
  final int pending;
  final VehicleLimits limits;

  @override
  Widget build(BuildContext context) {
    final enough = count >= limits.minPhotos;
    final missing = limits.minPhotos - count;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          '$count photo${count > 1 ? 's' : ''} · ${limits.minPhotos} minimum, ${limits.maxPhotos} maximum',
          style: context.textStyles.labelLarge,
        ),
        AppSpacing.gap8,
        ClipRRect(
          borderRadius: AppRadii.borderPlein,
          child: LinearProgressIndicator(
            minHeight: AppSizes.progressBarHeight,
            value: (count / limits.minPhotos).clamp(0, 1),
            semanticsLabel: 'Photos ajoutées',
          ),
        ),
        AppSpacing.gap4,
        Text(
          enough
              ? 'Le minimum est atteint.'
              : 'Encore $missing photo${missing > 1 ? 's' : ''} pour soumettre l’annonce'
                  '${pending > 0 ? ' ($pending en attente d’envoi)' : ''}.',
          style: context.textStyles.bodySmall,
        ),
      ],
    );
  }
}

class _PendingRow extends StatelessWidget {
  const _PendingRow({required this.photo, required this.progress, required this.onRemove});

  final PendingPhoto photo;
  final double? progress;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final sending = progress != null;
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.s8),
      child: Row(
        children: [
          ClipRRect(
            borderRadius: AppRadii.borderS,
            child: Image.file(
              File(photo.path),
              width: AppSizes.vehicleThumbnail,
              height: AppSizes.vehicleThumbnail,
              fit: BoxFit.cover,
              cacheWidth: (AppSizes.vehicleThumbnail * 3).round(),
              errorBuilder: (context, _, _) => SizedBox.square(
                dimension: AppSizes.vehicleThumbnail,
                child: ColoredBox(color: context.tokens.surfaceMuted),
              ),
            ),
          ),
          AppSpacing.gap12,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(photo.angle?.label ?? 'Photo', style: context.textStyles.labelMedium),
                AppSpacing.gap4,
                Text(
                  sending ? 'Envoi en cours : ${(progress! * 100).round()} %' : 'En attente d’envoi',
                  style: context.textStyles.bodySmall,
                ),
                if (sending) ...[
                  AppSpacing.gap4,
                  LinearProgressIndicator(value: progress, minHeight: AppSizes.progressBarHeight / 2),
                ],
              ],
            ),
          ),
          if (!sending)
            IconButton(tooltip: 'Retirer cette photo', icon: const Icon(Icons.close), onPressed: onRemove),
        ],
      ),
    );
  }
}

class _RejectedRow extends StatelessWidget {
  const _RejectedRow({super.key, required this.photo, required this.onRemove});

  final VehiclePhoto photo;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(bottom: AppSpacing.s8),
        child: Row(
          children: [
            ClipRRect(
              borderRadius: AppRadii.borderS,
              child: photo.isWithdrawn
                  ? const _WithdrawnThumbnail()
                  : VehiclePhotoImage(
                      url: photo.url,
                      height: AppSizes.vehicleThumbnail,
                      width: AppSizes.vehicleThumbnail,
                    ),
            ),
            AppSpacing.gap12,
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(photo.angle?.label ?? 'Photo', style: context.textStyles.labelMedium),
                  AppSpacing.gap4,
                  StatusBadge(label: photo.status.label, tone: StatusTone.danger),
                  if (photo.isWithdrawn) ...[
                    AppSpacing.gap4,
                    Text('Photo retirée', style: context.textStyles.bodySmall),
                  ],
                  if (photo.rejectionReason case final reason?) ...[
                    AppSpacing.gap4,
                    Text(reason, style: context.textStyles.bodySmall),
                  ],
                ],
              ),
            ),
            if (onRemove != null)
              IconButton(tooltip: 'Supprimer la photo', icon: const AppIcon(AppIcons.croix), onPressed: onRemove),
          ],
        ),
      );
}

/// « Conseil » (Figma 16).
class _Tip extends StatelessWidget {
  const _Tip();

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s16, vertical: AppSpacing.s12),
        decoration: BoxDecoration(color: context.tokens.infoSoft, borderRadius: AppRadii.borderM),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AppIcon(AppIcons.info, color: context.tokens.info),
            AppSpacing.gap12,
            Expanded(
              child: Text(
                'Véhicule propre, lumière du jour, cadrage horizontal : vos photos sont la première chose '
                'que voient les locataires.',
                style: context.textStyles.bodySmall?.copyWith(color: context.tokens.info),
              ),
            ),
          ],
        ),
      );
}

/// The views the frame does not draw, and the gallery.
class _MorePhotos extends StatelessWidget {
  const _MorePhotos({required this.taken, required this.onAdd});

  final Set<PhotoAngle> taken;
  final Future<void> Function(CaptureSource source, [PhotoAngle? angle]) onAdd;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Wrap(
            spacing: AppSpacing.s8,
            runSpacing: AppSpacing.s8,
            children: [
              for (final angle in PhotoAngle.guided)
                if (!photoSlotLabels.containsKey(angle))
                  Tooltip(
                    message: angle.hint,
                    child: SelectableChip(
                      label: angle.label,
                      selected: taken.contains(angle),
                      onTap: () => onAdd(CaptureSource.camera, angle),
                    ),
                  ),
            ],
          ),
          AppSpacing.gap8,
          Text(PhotoAngle.damage.hint, style: context.textStyles.bodySmall),
          AppSpacing.gap12,
          SecondaryButton(label: 'Prendre une photo', onPressed: () => onAdd(CaptureSource.camera)),
          AppSpacing.gap8,
          SecondaryButton(label: 'Choisir dans la galerie', onPressed: () => onAdd(CaptureSource.gallery)),
        ],
      );
}

/// A refused photo is no longer served: a generic thumbnail, never a
/// broken image.
class _WithdrawnThumbnail extends StatelessWidget {
  const _WithdrawnThumbnail();

  @override
  Widget build(BuildContext context) => Container(
    height: AppSizes.vehicleThumbnail,
    width: AppSizes.vehicleThumbnail,
    color: context.tokens.surfaceMuted,
    alignment: Alignment.center,
    child: Icon(Icons.hide_image_outlined, size: AppSizes.iconL, color: context.tokens.iconMuted),
  );
}
