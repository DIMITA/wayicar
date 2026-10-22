import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/network/result.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../domain/inspection.dart';
import '../../domain/inspections_repository.dart';
import 'inspection_widgets.dart';

/// Takes a close-up of the damage and returns it once sent.
typedef DamagePhotoTaker = Future<Result<InspectionMedia?>> Function(InspectionZone zone);

/// MFC-08E: type, seriousness, place, a few words and at least one photo.
/// The owner prices it at the return ([withAmount]). Null when closed.
Future<DamageDraft?> showDamageSheet(
  BuildContext context, {
  required List<InspectionMedia> photos,
  required bool withAmount,
  required DamagePhotoTaker takePhoto,
}) =>
    showModalBottomSheet<DamageDraft>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (context) => _DamageSheet(photos: photos, withAmount: withAmount, takePhoto: takePhoto),
    );

class _DamageSheet extends StatefulWidget {
  const _DamageSheet({required this.photos, required this.withAmount, required this.takePhoto});

  final List<InspectionMedia> photos;
  final bool withAmount;
  final DamagePhotoTaker takePhoto;

  @override
  State<_DamageSheet> createState() => _DamageSheetState();
}

class _DamageSheetState extends State<_DamageSheet> {
  static const _maxAmount = 5000000;

  final _description = TextEditingController();
  final _amount = TextEditingController();
  late final List<InspectionMedia> _photos = [...widget.photos];
  DamageType _type = DamageType.scratchDent;
  DamageSeverity _severity = DamageSeverity.minor;
  InspectionZone _zone = InspectionZone.front;
  final Set<String> _selected = {};
  bool _taking = false;
  String? _error;

  @override
  void dispose() {
    _description.dispose();
    _amount.dispose();
    super.dispose();
  }

  Future<void> _take() async {
    setState(() {
      _taking = true;
      _error = null;
    });
    final result = await widget.takePhoto(_zone);
    if (!mounted) return;
    setState(() {
      _taking = false;
      switch (result) {
        case Success(:final value?):
          _photos.add(value);
          _selected.add(value.id);
        case Success():
          break;
        case Failure(:final failure):
          _error = failure.message;
      }
    });
  }

  void _send() {
    final description = _description.text.trim();
    final amount = _amount.text.isEmpty ? null : int.tryParse(_amount.text);
    final error = switch (null) {
      _ when description.length < 3 => 'Décrivez le dommage en quelques mots.',
      _ when _selected.isEmpty => 'Ajoutez au moins une photo du dommage.',
      _ when amount != null && amount > _maxAmount => 'Le montant ne peut pas dépasser 5 000 000 FCFA.',
      _ => null,
    };
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    Navigator.of(context).pop(DamageDraft(
      type: _type,
      severity: _severity,
      zone: _zone,
      description: description,
      mediaIds: _selected.toList(),
      estimatedAmount: widget.withAmount ? amount : null,
    ));
  }

  @override
  Widget build(BuildContext context) {
    Widget chips<T>(List<T> values, T current, String Function(T) label, ValueChanged<T> onTap) => Wrap(
          spacing: AppSpacing.s8,
          runSpacing: AppSpacing.s8,
          children: [
            for (final value in values)
              SelectableChip(label: label(value), selected: value == current, onTap: () => onTap(value)),
          ],
        );
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          AppSpacing.screenMargin,
          0,
          AppSpacing.screenMargin,
          AppSpacing.s16 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('Signaler un dommage', style: context.textStyles.titleMedium),
              AppSpacing.gap16,
              Text('Type', style: context.textStyles.labelMedium),
              AppSpacing.gap8,
              chips(DamageType.values, _type, (type) => type.label, (type) => setState(() => _type = type)),
              AppSpacing.gap16,
              Text('Gravité', style: context.textStyles.labelMedium),
              AppSpacing.gap8,
              chips(DamageSeverity.values, _severity, (severity) => severity.label,
                  (severity) => setState(() => _severity = severity)),
              AppSpacing.gap16,
              Text('Emplacement', style: context.textStyles.labelMedium),
              AppSpacing.gap8,
              chips(InspectionZone.values, _zone, (zone) => zone.label, (zone) => setState(() => _zone = zone)),
              AppSpacing.gap16,
              AppTextField(
                controller: _description,
                label: 'Description',
                hint: 'Rayure d’environ 15 cm sur le pare-chocs',
                maxLines: 3,
                maxLength: 500,
              ),
              if (widget.withAmount) ...[
                AppSpacing.gap8,
                AppTextField(
                  controller: _amount,
                  label: 'Coût estimé de la réparation (facultatif)',
                  keyboardType: TextInputType.number,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  suffix: const Text('FCFA'),
                  helperText: 'Retenu sur la caution si le locataire l’accepte.',
                ),
              ],
              AppSpacing.gap16,
              Text('Photos du dommage', style: context.textStyles.labelMedium),
              AppSpacing.gap8,
              Wrap(
                spacing: AppSpacing.s8,
                runSpacing: AppSpacing.s8,
                children: [
                  for (final photo in _photos)
                    SizedBox.square(
                      dimension: AppSizes.vehicleThumbnail,
                      child: _SelectablePhoto(
                        photo: photo,
                        selected: _selected.contains(photo.id),
                        onTap: () => setState(() =>
                            _selected.contains(photo.id) ? _selected.remove(photo.id) : _selected.add(photo.id)),
                      ),
                    ),
                ],
              ),
              AppSpacing.gap8,
              SecondaryButton(
                label: 'Prendre une photo du dommage',
                isLoading: _taking,
                onPressed: _taking ? null : _take,
              ),
              if (_error case final error?) ...[
                AppSpacing.gap8,
                Text(error, style: context.textStyles.bodySmall?.copyWith(color: context.colors.error)),
              ],
              AppSpacing.gap16,
              PrimaryButton(label: 'Signaler le dommage', onPressed: _taking ? null : _send),
            ],
          ),
        ),
      ),
    );
  }
}

class _SelectablePhoto extends StatelessWidget {
  const _SelectablePhoto({required this.photo, required this.selected, required this.onTap});

  final InspectionMedia photo;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        selected: selected,
        button: true,
        label: 'Photo ${photo.zone.label}',
        excludeSemantics: true,
        child: ClipRRect(
          borderRadius: AppRadii.borderS,
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              onTap: onTap,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  PrivatePhoto(url: photo.url),
                  if (selected)
                    DecoratedBox(
                      decoration: BoxDecoration(
                        border: Border.all(color: context.colors.primary, width: AppSizes.focusBorderWidth),
                        borderRadius: AppRadii.borderS,
                      ),
                      child: Align(
                        alignment: Alignment.topRight,
                        child: Padding(
                          padding: const EdgeInsets.all(AppSpacing.s4),
                          child: Icon(Icons.check_circle, size: AppSizes.inspectionPhotoBadge, color: context.colors.primary),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
      );
}
