import 'package:flutter/foundation.dart';

import 'vehicle_codes.dart';
import 'vehicle_form.dart';

/// Steps of the creation wizard: the editable sections, then the review.
enum WizardStep {
  identity(VehicleSection.identity),
  characteristics(VehicleSection.characteristics),
  equipment(VehicleSection.equipment),
  location(VehicleSection.location),
  pricing(VehicleSection.pricing),
  photos(VehicleSection.photos),
  documents(VehicleSection.documents),
  review(null);

  const WizardStep(this.section);

  final VehicleSection? section;

  String get label => section?.label ?? 'Vérification et envoi';

  /// Steps whose values are sent with PATCH/PUT (photos and documents upload
  /// on their own).
  bool get hasForm => switch (this) {
        identity || characteristics || equipment || location || pricing => true,
        _ => false,
      };

  /// The listing must exist on the server first.
  bool get needsVehicle => this == photos || this == documents || this == review;

  static WizardStep fromIndex(int index) => values[index.clamp(0, values.length - 1)];
}

/// The creation in progress, saved in Hive at every change so it survives a
/// crash, a restart or a long offline period.
@immutable
class VehicleWizardDraft {
  const VehicleWizardDraft({
    this.vehicleId,
    this.step = WizardStep.identity,
    this.form = const VehicleForm(),
    this.unsynced = const {},
  });

  factory VehicleWizardDraft.fromJson(Map<String, dynamic> json) => VehicleWizardDraft(
        vehicleId: json['vehicleId'] as String?,
        step: WizardStep.fromIndex((json['step'] as num?)?.toInt() ?? 0),
        form: VehicleForm.fromJson(Map<String, dynamic>.from((json['form'] as Map?) ?? const {})),
        unsynced: ((json['unsynced'] as List?) ?? const [])
            .map((name) => VehicleSection.fromName(name?.toString()))
            .whereType<VehicleSection>()
            .toSet(),
      );

  static const empty = VehicleWizardDraft();

  /// Set once POST /me/vehicles succeeded.
  final String? vehicleId;
  final WizardStep step;
  final VehicleForm form;

  /// Sections saved on the phone but not yet accepted by the API.
  final Set<VehicleSection> unsynced;

  bool get isEmpty => vehicleId == null && form.values.values.every((value) => value.isEmpty);

  VehicleWizardDraft copyWith({
    String? vehicleId,
    WizardStep? step,
    VehicleForm? form,
    Set<VehicleSection>? unsynced,
  }) =>
      VehicleWizardDraft(
        vehicleId: vehicleId ?? this.vehicleId,
        step: step ?? this.step,
        form: form ?? this.form,
        unsynced: unsynced ?? this.unsynced,
      );

  Map<String, dynamic> toJson() => {
        'vehicleId': vehicleId,
        'step': step.index,
        'form': form.toJson(),
        'unsynced': [for (final section in unsynced) section.name],
      };
}

/// A photo taken on the phone, waiting to be sent.
@immutable
class PendingPhoto {
  const PendingPhoto({required this.path, this.angle});

  factory PendingPhoto.fromJson(Map<String, dynamic> json) =>
      PendingPhoto(path: json['path'] as String, angle: PhotoAngle.fromApi(json['angle']));

  final String path;
  final PhotoAngle? angle;

  Map<String, dynamic> toJson() => {'path': path, 'angle': angle?.apiName};
}
