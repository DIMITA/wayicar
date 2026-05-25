enum PhotoSlot {
  front,
  rear,
  left,
  right,
  interiorFront,
  odometer;

  String get apiValue => switch (this) {
    PhotoSlot.front => 'front',
    PhotoSlot.rear => 'rear',
    PhotoSlot.left => 'left',
    PhotoSlot.right => 'right',
    PhotoSlot.interiorFront => 'interior_front',
    PhotoSlot.odometer => 'odometer',
  };

  String get label => switch (this) {
    PhotoSlot.front => 'Avant',
    PhotoSlot.rear => 'Arrière',
    PhotoSlot.left => 'Côté G',
    PhotoSlot.right => 'Côté D',
    PhotoSlot.interiorFront => 'Intérieur',
    PhotoSlot.odometer => 'Compteur',
  };

  String get assetPath => 'assets/overlays/$apiValue.svg';

  String get instruction => switch (this) {
    PhotoSlot.front => "Cadre l'avant du véhicule",
    PhotoSlot.rear => "Cadre l'arrière du véhicule",
    PhotoSlot.left => 'Cadre le côté gauche',
    PhotoSlot.right => 'Cadre le côté droit',
    PhotoSlot.interiorFront => "Photographie l'intérieur depuis le siège arrière",
    PhotoSlot.odometer => 'Photographie le compteur kilométrique',
  };
}

/// Display order used by the wizard step 4 sequence.
const photoSlotOrder = <PhotoSlot>[
  PhotoSlot.front,
  PhotoSlot.right,
  PhotoSlot.rear,
  PhotoSlot.left,
  PhotoSlot.interiorFront,
  PhotoSlot.odometer,
];
