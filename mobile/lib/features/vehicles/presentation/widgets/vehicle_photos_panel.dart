import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/media/photo_capture.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../../shared/widgets/status_badge.dart';
import '../../domain/vehicle.dart';
import '../../domain/vehicle_catalog.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_drafts.dart';
import '../vehicle_photos_controller.dart';
import 'vehicle_widgets.dart';

/// MFC-03C: guided shots, gallery import, queue with progress, drag and
/// drop reordering (first = main photo), rejected photos with their reason.
class VehiclePhotosPanel extends ConsumerWidget {
  const VehiclePhotosPanel({super.key, required this.vehicleId, required this.catalog, this.editable = true});

  final String vehicleId;
  final VehicleCatalog catalog;

  /// False during the review: photos are frozen.
  final bool editable;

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

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Counter(count: counted.length, pending: state.queue.length, limits: limits),
        AppSpacing.gap16,
        if (!editable)
          const InfoNote('Les photos sont figées pendant la validation de votre annonce.')
        else ...[
          Text('Prenez ces vues', style: context.textStyles.labelMedium),
          AppSpacing.gap8,
          Wrap(
            spacing: AppSpacing.s8,
            runSpacing: AppSpacing.s8,
            children: [
              for (final angle in PhotoAngle.guided)
                Tooltip(
                  message: angle.hint,
                  child: SelectableChip(
                    label: angle.label,
                    selected: taken.contains(angle),
                    onTap: () => add(CaptureSource.camera, angle),
                  ),
                ),
            ],
          ),
          AppSpacing.gap8,
          Text(PhotoAngle.damage.hint, style: context.textStyles.bodySmall),
          AppSpacing.gap16,
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => add(CaptureSource.camera),
                  icon: const Icon(Icons.photo_camera_outlined),
                  label: const Text('Prendre une photo'),
                ),
              ),
              AppSpacing.gap8,
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => add(CaptureSource.gallery),
                  icon: const Icon(Icons.photo_library_outlined),
                  label: const Text('Galerie'),
                ),
              ),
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
        if (counted.isNotEmpty) ...[
          AppSpacing.gap16,
          if (editable)
            Text(
              'La première photo est la photo principale. Maintenez une photo puis faites-la glisser pour changer l’ordre.',
              style: context.textStyles.bodySmall,
            ),
          AppSpacing.gap8,
          ReorderableListView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            buildDefaultDragHandles: false,
            itemCount: counted.length,
            onReorderItem: (from, to) {
              if (editable) act(controller.move(from, to), 'Ordre des photos enregistré.');
            },
            itemBuilder: (context, index) {
              final photo = counted[index];
              return _PhotoRow(
                key: ValueKey(photo.id),
                photo: photo,
                index: index,
                editable: editable,
                onMain: () => act(controller.setMain(photo.id), 'Photo principale modifiée.'),
                onRemove: () => remove(photo),
              );
            },
          ),
        ],
        if (state.rejected.isNotEmpty) ...[
          AppSpacing.gap16,
          Text('Photos refusées', style: context.textStyles.labelMedium),
          AppSpacing.gap8,
          for (final photo in state.rejected)
            _PhotoRow(
              key: ValueKey(photo.id),
              photo: photo,
              index: -1,
              editable: editable,
              onRemove: () => remove(photo),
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

class _PhotoRow extends StatelessWidget {
  const _PhotoRow({
    super.key,
    required this.photo,
    required this.index,
    required this.editable,
    required this.onRemove,
    this.onMain,
  });

  final VehiclePhoto photo;

  /// Position among the counted photos, -1 for a rejected one.
  final int index;
  final bool editable;
  final VoidCallback onRemove;
  final VoidCallback? onMain;

  @override
  Widget build(BuildContext context) {
    final rejected = photo.status == PhotoStatus.rejected;
    final main = index == 0;
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.s8),
      child: Row(
        children: [
          if (editable && !rejected)
            ReorderableDragStartListener(
              index: index,
              child: Semantics(
                label: 'Déplacer la photo',
                child: Padding(
                  padding: const EdgeInsets.only(right: AppSpacing.s8),
                  child: Icon(Icons.drag_indicator, color: context.tokens.iconMuted),
                ),
              ),
            ),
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
                Wrap(
                  spacing: AppSpacing.s4,
                  runSpacing: AppSpacing.s4,
                  children: [
                    if (main) const StatusBadge(label: 'Photo principale', tone: StatusTone.success),
                    StatusBadge(
                      label: photo.status.label,
                      tone: switch (photo.status) {
                        PhotoStatus.approved => StatusTone.success,
                        PhotoStatus.rejected => StatusTone.danger,
                        _ => StatusTone.info,
                      },
                    ),
                  ],
                ),
                if (photo.isWithdrawn) ...[
                  AppSpacing.gap4,
                  Text('Photo retirée', style: context.textStyles.bodySmall),
                ],
                if (rejected && photo.rejectionReason != null) ...[
                  AppSpacing.gap4,
                  Text(photo.rejectionReason!, style: context.textStyles.bodySmall),
                ],
              ],
            ),
          ),
          if (editable)
            PopupMenuButton<VoidCallback>(
              tooltip: 'Actions sur la photo',
              onSelected: (action) => action(),
              itemBuilder: (context) => [
                if (!main && !rejected && onMain != null)
                  PopupMenuItem(value: onMain, child: const Text('Définir comme photo principale')),
                PopupMenuItem(value: onRemove, child: const Text('Supprimer')),
              ],
            ),
        ],
      ),
    );
  }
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
