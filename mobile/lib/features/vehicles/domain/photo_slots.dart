import 'vehicle.dart';
import 'vehicle_codes.dart';

/// The six views asked in « Ajouter un véhicule » (Figma 16), named as drawn.
const photoSlotLabels = {
  PhotoAngle.front: 'Avant',
  PhotoAngle.rear: 'Arrière',
  PhotoAngle.left: 'Côté gauche',
  PhotoAngle.right: 'Côté droit',
  PhotoAngle.interiorFront: 'Intérieur',
  PhotoAngle.dashboard: 'Compteur',
};

/// Views of the grid not taken yet, [taken] or waiting to be sent.
List<PhotoAngle> missingSlots(Iterable<PhotoAngle?> taken) =>
    photoSlotLabels.keys.where((angle) => !taken.contains(angle)).toList();

/// « Principale » for the first photo, then its view.
String photoCaption(VehiclePhoto photo, {required bool isMain}) =>
    isMain ? 'Principale' : photoSlotLabels[photo.angle] ?? photo.angle?.label ?? 'Photo';

/// « Encore 4 photos pour continuer », null once the minimum is reached.
String? missingPhotosLabel(int count, int minimum) {
  final missing = minimum - count;
  if (missing <= 0) return null;
  return 'Encore $missing photo${missing > 1 ? 's' : ''} pour continuer';
}
