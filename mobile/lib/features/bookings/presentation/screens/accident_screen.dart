import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/models/status_tone.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/icon_field.dart';
import '../../../../shared/widgets/labelled_field.dart';
import '../../../../shared/widgets/photo_slot.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../../shared/widgets/step_bar.dart';
import '../../../../shared/widgets/tone_note.dart';
import '../../../profile/data/photo_picker.dart';
import '../../../profile/presentation/widgets/photo_source_sheet.dart';
import '../widgets/booking_scaffold.dart';

/// Figma 23 · Déclarer un accident. The interface only: nothing receives the
/// declaration yet, sending says so and keeps what was typed.
class AccidentScreen extends ConsumerStatefulWidget {
  const AccidentScreen({super.key, required this.bookingId});

  final String bookingId;

  @override
  ConsumerState<AccidentScreen> createState() => _AccidentScreenState();
}

class _AccidentScreenState extends ConsumerState<AccidentScreen> {
  final _photos = <Uint8List>[];
  bool? _otherVehicle;
  bool? _report;

  Future<void> _addPhoto() async {
    final source = await showPhotoSourceSheet(context);
    if (source == null) return;
    final photo = await ref.read(scenePhotoPickerProvider).pick(source);
    if (photo != null && mounted) setState(() => _photos.add(photo.bytes));
  }

  @override
  Widget build(BuildContext context) => BookingScaffold(
        bookingId: widget.bookingId,
        title: 'Déclarer un accident',
        backgroundColor: context.colors.surface,
        children: (booking) => [
          const StepBar(step: 1, count: 2, label: 'Ce qui s’est passé'),
          AppSpacing.gap20,
          LabelledField(
            label: 'Photos des dégâts et de la scène',
            child: _ScenePhotos(photos: _photos, onAdd: _addPhoto),
          ),
          AppSpacing.gap20,
          LabelledField(
            label: 'Lieu',
            helperText: 'Rue, quartier ou point de repère.',
            child: TextField(
              style: context.textStyles.bodyLarge,
              textCapitalization: TextCapitalization.sentences,
              decoration: iconFieldDecoration(context, AppIcons.mapPin, hint: 'Où êtes-vous ?'),
            ),
          ),
          AppSpacing.gap20,
          LabelledField(
            label: 'Un autre véhicule est impliqué ?',
            child: _YesNo(value: _otherVehicle, onChanged: (value) => setState(() => _otherVehicle = value)),
          ),
          AppSpacing.gap20,
          LabelledField(
            label: 'Avez-vous rempli un constat amiable ?',
            child: _YesNo(value: _report, onChanged: (value) => setState(() => _report = value)),
          ),
          if (_report == false) ...[
            AppSpacing.gap8,
            const ToneNote(
              'Sans constat, photographiez la plaque, le permis et l’attestation d’assurance de l’autre conducteur.',
              icon: AppIcons.info,
              tone: StatusTone.info,
              alignment: CrossAxisAlignment.start,
            ),
          ],
          AppSpacing.gap20,
          LabelledField(
            label: 'Décrivez ce qui s’est passé',
            child: SizedBox(
              height: AppSizes.descriptionHeight,
              child: TextField(
                expands: true,
                maxLines: null,
                textAlignVertical: TextAlignVertical.top,
                textCapitalization: TextCapitalization.sentences,
                style: context.textStyles.bodyLarge,
                decoration: const InputDecoration(
                  hintText: 'Ex. : un taxi-moto a heurté la portière arrière droite au feu de l’Étoile rouge…',
                  hintMaxLines: 3,
                ),
              ),
            ),
          ),
        ],
        actions: (booking) => Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Pensez à prévenir ${booking.counterpart.firstName} par message.',
              textAlign: TextAlign.center,
              style: context.textStyles.bodySmall,
            ),
            AppSpacing.gap8,
            PrimaryButton(label: 'Envoyer la déclaration', onPressed: () => showComingSoon(context)),
          ],
        ),
      );
}

/// Three per row, the last one adds.
class _ScenePhotos extends StatelessWidget {
  const _ScenePhotos({required this.photos, required this.onAdd});

  static const _columns = 3;

  final List<Uint8List> photos;
  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    final tiles = [
      for (final (index, photo) in photos.indexed)
        ClipRRect(
          borderRadius: AppRadii.borderS,
          child: Image.memory(photo, fit: BoxFit.cover, semanticLabel: 'Photo ${index + 1}'),
        ),
      PhotoSlot(label: 'Ajouter', onTap: onAdd),
    ];
    return GridView.count(
      crossAxisCount: _columns,
      crossAxisSpacing: AppSpacing.s8,
      mainAxisSpacing: AppSpacing.s8,
      childAspectRatio: AppSizes.scenePhotoRatio,
      padding: EdgeInsets.zero,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      children: tiles,
    );
  }
}

class _YesNo extends StatelessWidget {
  const _YesNo({required this.value, required this.onChanged});

  final bool? value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => Row(
        spacing: AppSpacing.s8,
        children: [
          SelectableChip(label: 'Oui', selected: value ?? false, onTap: () => onChanged(true)),
          SelectableChip(label: 'Non', selected: value == false, onTap: () => onChanged(false)),
        ],
      );
}
