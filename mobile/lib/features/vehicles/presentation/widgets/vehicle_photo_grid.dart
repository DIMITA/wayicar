import 'package:flutter/material.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/network_photo.dart';
import '../../../../shared/widgets/photo_slot.dart';
import '../../domain/photo_slots.dart';
import '../../domain/vehicle.dart';
import '../../domain/vehicle_codes.dart';

/// « Grille photos » (Figma 16): the photos in their order, then the views
/// still to take.
class VehiclePhotoGrid extends StatelessWidget {
  const VehiclePhotoGrid({
    super.key,
    required this.photos,
    required this.missing,
    required this.onTake,
    required this.onOpen,
    required this.onRemove,
  });

  final List<VehiclePhoto> photos;
  final List<PhotoAngle> missing;
  final ValueChanged<PhotoAngle> onTake;

  /// Null while the photos are frozen.
  final ValueChanged<VehiclePhoto>? onOpen;
  final ValueChanged<VehiclePhoto>? onRemove;

  static const _columns = 3;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, constraints) {
          final side = ((constraints.maxWidth - AppSpacing.s8 * (_columns - 1)) / _columns).floorToDouble();
          return Wrap(
            spacing: AppSpacing.s8,
            runSpacing: AppSpacing.s8,
            children: [
              for (final (index, photo) in photos.indexed)
                SizedBox.square(
                  key: ValueKey(photo.id),
                  dimension: side,
                  child: _PhotoTile(
                    photo: photo,
                    side: side,
                    isMain: index == 0,
                    onOpen: onOpen == null ? null : () => onOpen!(photo),
                    onRemove: onRemove == null ? null : () => onRemove!(photo),
                  ),
                ),
              for (final angle in missing)
                SizedBox.square(
                  dimension: side,
                  child: Tooltip(
                    message: angle.hint,
                    child: PhotoSlot(
                      label: photoSlotLabels[angle]!,
                      iconSize: AppSizes.iconL,
                      dashLength: AppSizes.dashLength,
                      radius: AppRadii.borderM,
                      labelGap: AppSpacing.s6,
                      onTap: () => onTake(angle),
                    ),
                  ),
                ),
            ],
          );
        },
      );
}

class _PhotoTile extends StatelessWidget {
  const _PhotoTile({required this.photo, required this.side, required this.isMain, required this.onOpen, required this.onRemove});

  final VehiclePhoto photo;
  final double side;
  final bool isMain;
  final VoidCallback? onOpen;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final image = GestureDetector(
      onTap: onOpen,
      child: OverflowBox(
        maxWidth: side * AppSizes.tilePhotoRatio,
        child: NetworkPhoto(url: photo.url, height: side, width: side * AppSizes.tilePhotoRatio),
      ),
    );
    return ClipRRect(
      borderRadius: AppRadii.borderM,
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (onOpen == null) image else Tooltip(message: 'Actions sur la photo', child: image),
          Positioned(
            left: AppSpacing.s6,
            right: AppSpacing.s6,
            bottom: AppSpacing.s6,
            child: IgnorePointer(
              child: Align(alignment: Alignment.bottomLeft, child: _Caption(photoCaption(photo, isMain: isMain))),
            ),
          ),
          if (onRemove != null) Positioned(top: 0, right: 0, child: _RemoveButton(onPressed: onRemove!)),
        ],
      ),
    );
  }
}

class _Caption extends StatelessWidget {
  const _Caption(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s8, vertical: AppSpacing.s2),
        decoration: BoxDecoration(color: context.colors.inverseSurface, borderRadius: AppRadii.borderPlein),
        child: Text(
          text,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: context.textStyles.labelSmall?.copyWith(color: context.colors.onInverseSurface),
        ),
      );
}

/// 28 as drawn, on a 44 touch target.
class _RemoveButton extends StatelessWidget {
  const _RemoveButton({required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Tooltip(
        message: 'Supprimer la photo',
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onPressed,
          child: SizedBox.square(
            dimension: AppSizes.minTouchTarget,
            child: Align(
              alignment: Alignment.topRight,
              child: Container(
                margin: const EdgeInsets.only(top: AppSpacing.s6, right: AppSpacing.s6),
                width: AppSizes.slotRemoveButton,
                height: AppSizes.slotRemoveButton,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: context.colors.surface, shape: BoxShape.circle),
                child: AppIcon(AppIcons.croix, size: AppSizes.iconS, color: context.colors.onSurface),
              ),
            ),
          ),
        ),
      );
}

enum PhotoAction { main, earlier, later, remove }

/// Not drawn in Figma: main photo, order, deletion.
Future<PhotoAction?> showPhotoActions(
  BuildContext context, {
  required VehiclePhoto photo,
  required int index,
  required int count,
}) =>
    showModalBottomSheet<PhotoAction>(
      context: context,
      showDragHandle: true,
      builder: (context) {
        Widget row(PhotoAction action, String label) => ListTile(
              title: Text(label),
              onTap: () => Navigator.of(context).pop(action),
            );
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                title: Text(photo.angle?.label ?? 'Photo', style: context.textStyles.titleMedium),
                subtitle: Text(photo.status.label),
              ),
              if (index > 0) row(PhotoAction.main, 'Définir comme photo principale'),
              if (index > 0) row(PhotoAction.earlier, 'Avancer'),
              if (index < count - 1) row(PhotoAction.later, 'Reculer'),
              row(PhotoAction.remove, 'Supprimer'),
            ],
          ),
        );
      },
    );
