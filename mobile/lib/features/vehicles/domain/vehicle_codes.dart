/// API codes of MFC-03 with their French labels (the API leaves labels to the
/// app). Unknown codes never crash: they fall back to a safe value or a
/// readable version of the code.
library;

import '../../../shared/models/status_tone.dart';

export '../../../shared/models/status_tone.dart';

T _fromApi<T extends Enum>(List<T> values, String Function(T) apiName, Object? value, T fallback) {
  for (final item in values) {
    if (apiName(item) == value) return item;
  }
  return fallback;
}

T? _maybeFromApi<T extends Enum>(List<T> values, String Function(T) apiName, Object? value) {
  for (final item in values) {
    if (apiName(item) == value) return item;
  }
  return null;
}

/// `status` of a listing. Capabilities mirror the API transitions
/// (`vehicle-status.ts`) so the app never offers an action the API refuses.
enum VehicleStatus {
  draft('DRAFT', 'Brouillon', StatusTone.neutral),
  pendingReview('PENDING_REVIEW', 'En validation', StatusTone.info),
  changesRequested('CHANGES_REQUESTED', 'Corrections demandées', StatusTone.warning),
  published('PUBLISHED', 'En ligne', StatusTone.success),
  paused('PAUSED', 'En pause', StatusTone.neutral),
  suspended('SUSPENDED', 'Suspendue', StatusTone.danger),
  rejected('REJECTED', 'Refusée', StatusTone.danger),
  archived('ARCHIVED', 'Archivée', StatusTone.neutral),
  deleted('DELETED', 'Supprimée', StatusTone.neutral);

  const VehicleStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static VehicleStatus fromApi(Object? value) => _fromApi(values, (s) => s.apiName, value, draft);

  bool get canSubmit => this == draft || this == changesRequested || this == rejected;

  bool get canArchive => switch (this) {
        draft || pendingReview || changesRequested || published || paused || rejected => true,
        _ => false,
      };

  bool get canPause => this == published;

  bool get canResume => this == paused;

  bool get canDelete => canArchive || this == archived;

  bool get canRestore => this == archived || this == deleted;

  /// Details, photos and prices (`isEditableByOwner`). Documents stay
  /// editable during the review.
  bool get canEdit => !(this == pendingReview || this == archived || this == deleted);

  bool get canManageDocuments => this != archived && this != deleted;

  /// Calendar, price rules and maintenance.
  bool get canManageAvailability => this != archived && this != deleted;
}

enum Energy {
  petrol('PETROL', 'Essence'),
  diesel('DIESEL', 'Diesel'),
  hybrid('HYBRID', 'Hybride'),
  electric('ELECTRIC', 'Électrique'),
  lpg('LPG', 'GPL');

  const Energy(this.apiName, this.label);

  final String apiName;
  final String label;

  static Energy? fromApi(Object? value) => _maybeFromApi(values, (e) => e.apiName, value);

  /// Electric fields (range, plug, charging power) apply.
  bool get isElectrified => this == electric || this == hybrid;
}

enum Transmission {
  manual('MANUAL', 'Manuelle'),
  automatic('AUTOMATIC', 'Automatique');

  const Transmission(this.apiName, this.label);

  final String apiName;
  final String label;

  static Transmission? fromApi(Object? value) => _maybeFromApi(values, (t) => t.apiName, value);
}

enum OptionUnit {
  perDay('PER_DAY', 'par jour'),
  perRental('PER_RENTAL', 'par location');

  const OptionUnit(this.apiName, this.label);

  final String apiName;
  final String label;

  static OptionUnit fromApi(Object? value) => _fromApi(values, (u) => u.apiName, value, perDay);
}

/// Shot list of MFC-03C §5, with a hint for each angle.
enum PhotoAngle {
  front('FRONT', 'Avant', 'De trois quarts avant, le véhicule entier dans le cadre.'),
  rear('REAR', 'Arrière', 'De trois quarts arrière, plaque visible.'),
  left('LEFT', 'Profil gauche', 'De côté, à hauteur de portière.'),
  right('RIGHT', 'Profil droit', 'De côté, à hauteur de portière.'),
  interiorFront('INTERIOR_FRONT', 'Habitacle avant', 'Sièges avant et volant, portière ouverte.'),
  interiorRear('INTERIOR_REAR', 'Habitacle arrière', 'Banquette arrière, portière ouverte.'),
  trunk('TRUNK', 'Coffre', 'Coffre ouvert et vide.'),
  dashboard('DASHBOARD', 'Tableau de bord', 'Contact mis, compteur lisible.'),
  wheels('WHEELS', 'Jantes et pneus', 'Une roue en gros plan.'),
  damage('DAMAGE', 'Défaut visible', 'Toute rayure ou impact : la transparence évite les litiges.'),
  other('OTHER', 'Autre', 'Tout autre détail utile.');

  const PhotoAngle(this.apiName, this.label, this.hint);

  final String apiName;
  final String label;
  final String hint;

  static PhotoAngle? fromApi(Object? value) => _maybeFromApi(values, (a) => a.apiName, value);

  /// Recommended shots, in order (MFC-03C §5).
  static const guided = [front, rear, left, right, interiorFront, interiorRear, trunk, dashboard, wheels];
}

enum PhotoStatus {
  pending('PENDING', 'En analyse'),
  approved('APPROVED', 'Validée'),
  rejected('REJECTED', 'Refusée'),
  archived('ARCHIVED', 'Retirée');

  const PhotoStatus(this.apiName, this.label);

  final String apiName;
  final String label;

  static PhotoStatus fromApi(Object? value) => _fromApi(values, (s) => s.apiName, value, pending);

  /// Counted for the minimum and accepted by PUT /photos/order.
  bool get counts => this == pending || this == approved;
}

enum VehicleDocumentType {
  registration('REGISTRATION', 'Carte grise', needsHolder: true, needsExpiry: false),
  insurance('INSURANCE', 'Attestation d’assurance', needsHolder: false, needsExpiry: true),
  technicalInspection('TECHNICAL_INSPECTION', 'Contrôle technique', needsHolder: false, needsExpiry: true),
  rentalAuthorisation(
    'RENTAL_AUTHORISATION',
    'Autorisation de mise en location',
    needsHolder: false,
    needsExpiry: false,
  ),
  mandate('MANDATE', 'Mandat du propriétaire', needsHolder: false, needsExpiry: false);

  const VehicleDocumentType(this.apiName, this.label, {required this.needsHolder, required this.needsExpiry});

  final String apiName;
  final String label;

  /// `holderName` is mandatory (carte grise).
  final bool needsHolder;

  /// Default of `documentsRequiringExpiry`; the catalog has the last word.
  final bool needsExpiry;

  static VehicleDocumentType? fromApi(Object? value) => _maybeFromApi(values, (t) => t.apiName, value);

  static List<VehicleDocumentType> listFromApi(Object? values) =>
      ((values as List?) ?? const []).map(fromApi).whereType<VehicleDocumentType>().toList();
}

/// `validity` shown to the owner.
enum DocumentValidity {
  absent('ABSENT', 'À ajouter', StatusTone.warning, needsAction: true),
  inReview('IN_REVIEW', 'En analyse', StatusTone.info, needsAction: false),
  valid('VALID', 'Validé', StatusTone.success, needsAction: false),
  toRenew('TO_RENEW', 'À renouveler', StatusTone.warning, needsAction: true),
  expired('EXPIRED', 'Expiré', StatusTone.danger, needsAction: true),
  rejected('REJECTED', 'Refusé', StatusTone.danger, needsAction: true);

  const DocumentValidity(this.apiName, this.label, this.tone, {required this.needsAction});

  final String apiName;
  final String label;
  final StatusTone tone;
  final bool needsAction;

  static DocumentValidity fromApi(Object? value) => _fromApi(values, (v) => v.apiName, value, absent);
}

enum DocumentStatus {
  inReview('IN_REVIEW'),
  accepted('ACCEPTED'),
  rejected('REJECTED'),
  replaced('REPLACED');

  const DocumentStatus(this.apiName);

  final String apiName;

  static DocumentStatus fromApi(Object? value) => _fromApi(values, (s) => s.apiName, value, inReview);

  /// DELETE is allowed on these versions only.
  bool get canWithdraw => this == inReview || this == rejected;
}

const _documentRejectionLabels = {
  'UNREADABLE': 'Document illisible',
  'EXPIRED': 'Document expiré',
  'INCONSISTENT': 'Informations incohérentes avec le véhicule',
  'HOLDER_MISMATCH': 'Le titulaire ne correspond pas',
  'FORGED': 'Document non authentique',
  'WRONG_DOCUMENT': 'Ce n’est pas le document demandé',
};

String documentRejectionLabel(String code) => _documentRejectionLabels[code] ?? humanizeCode(code);

enum MaintenanceType {
  preventive('PREVENTIVE_MAINTENANCE', 'Maintenance préventive'),
  corrective('CORRECTIVE_MAINTENANCE', 'Maintenance corrective'),
  breakdown('BREAKDOWN', 'Panne'),
  accident('ACCIDENT', 'Accident ou sinistre'),
  cleaning('EXCEPTIONAL_CLEANING', 'Nettoyage exceptionnel'),
  recall('MANUFACTURER_RECALL', 'Rappel constructeur'),
  administrativeImmobilisation('ADMINISTRATIVE_IMMOBILISATION', 'Immobilisation administrative');

  const MaintenanceType(this.apiName, this.label);

  final String apiName;
  final String label;

  static MaintenanceType fromApi(Object? value) => _fromApi(values, (t) => t.apiName, value, corrective);

  /// Planned work cannot overlap a booking; incidents are accepted and
  /// return the impacted bookings.
  bool get isPlanned => this == preventive || this == cleaning;
}

enum MaintenanceStatus {
  planned('PLANNED', 'Planifiée', StatusTone.info),
  inProgress('IN_PROGRESS', 'En cours', StatusTone.warning),
  immobilized('IMMOBILIZED', 'Immobilisé', StatusTone.danger),
  resolved('RESOLVED', 'Résolue', StatusTone.success),
  closed('CLOSED', 'Close', StatusTone.neutral);

  const MaintenanceStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static MaintenanceStatus fromApi(Object? value) => _fromApi(values, (s) => s.apiName, value, planned);
}

enum PriceRuleKind {
  seasonal('SEASONAL', 'Tarif saisonnier'),
  promotion('PROMOTION', 'Promotion');

  const PriceRuleKind(this.apiName, this.label);

  final String apiName;
  final String label;

  static PriceRuleKind fromApi(Object? value) => _fromApi(values, (k) => k.apiName, value, seasonal);
}

enum PriceRuleStatus {
  planned('PLANNED', 'Planifiée', StatusTone.info),
  active('ACTIVE', 'Active', StatusTone.success),
  expired('EXPIRED', 'Expirée', StatusTone.neutral),
  suspended('SUSPENDED', 'Désactivée', StatusTone.danger);

  const PriceRuleStatus(this.apiName, this.label, this.tone);

  final String apiName;
  final String label;
  final StatusTone tone;

  static PriceRuleStatus fromApi(Object? value) => _fromApi(values, (s) => s.apiName, value, planned);
}

/// `type` of a calendar entry, in display priority order.
enum CalendarEntryType {
  reserved('RESERVED', 'Réservé'),
  maintenance('MAINTENANCE', 'Maintenance'),
  blocked('BLOCKED', 'Bloqué');

  const CalendarEntryType(this.apiName, this.label);

  final String apiName;
  final String label;

  static CalendarEntryType fromApi(Object? value) => _fromApi(values, (t) => t.apiName, value, blocked);
}

const _unavailableReasonLabels = {
  'VEHICLE_NOT_PUBLISHED': 'L’annonce n’est pas en ligne.',
  'VEHICLE_SUSPENDED': 'L’annonce est suspendue.',
  'DOCUMENTS_EXPIRED': 'Un document obligatoire est expiré.',
  'OWNER_NOT_VERIFIED': 'Votre identité n’est pas vérifiée.',
  'BOOKED': 'Le véhicule est réservé.',
  'BLOCKED': 'Vous avez bloqué cette période.',
  'MAINTENANCE': 'Une intervention est en cours.',
};

String unavailableReasonLabel(String code) => _unavailableReasonLabels[code] ?? humanizeCode(code);

/// The sections of a listing: steps of the creation wizard, edit screens and
/// targets of the « what is left to do » list.
enum VehicleSection {
  identity('Identité du véhicule'),
  characteristics('Caractéristiques'),
  equipment('Équipements et options'),
  location('Lieu de remise'),
  pricing('Tarifs'),
  photos('Photos'),
  documents('Documents');

  const VehicleSection(this.label);

  final String label;

  static VehicleSection? fromName(String? name) {
    for (final section in values) {
      if (section.name == name) return section;
    }
    return null;
  }
}

const _missingFieldLabels = {
  'brand': ('Marque', VehicleSection.identity),
  'model': ('Modèle', VehicleSection.identity),
  'year': ('Année', VehicleSection.identity),
  'plateNumber': ('Immatriculation', VehicleSection.identity),
  'vin': ('Numéro de châssis (VIN)', VehicleSection.identity),
  'mileageKm': ('Kilométrage', VehicleSection.characteristics),
  'energy': ('Énergie', VehicleSection.characteristics),
  'transmission': ('Boîte de vitesses', VehicleSection.characteristics),
  'seats': ('Nombre de places', VehicleSection.characteristics),
  'doors': ('Nombre de portes', VehicleSection.characteristics),
  'color': ('Couleur', VehicleSection.characteristics),
  'category': ('Catégorie', VehicleSection.characteristics),
  'description': ('Description (30 caractères minimum)', VehicleSection.characteristics),
  'countryCode': ('Pays', VehicleSection.location),
  'city': ('Ville', VehicleSection.location),
  'locationLabel': ('Quartier', VehicleSection.location),
  'address': ('Adresse', VehicleSection.location),
  'location': ('Position du lieu de remise', VehicleSection.location),
  'dailyPrice': ('Prix journalier', VehicleSection.pricing),
  'depositAmount': ('Caution', VehicleSection.pricing),
};

(String, VehicleSection) missingFieldInfo(String field) =>
    _missingFieldLabels[field] ?? (humanizeCode(field), VehicleSection.characteristics);

const _technicalIssues = {
  'YEAR_IN_FUTURE': ('L’année du véhicule est dans le futur.', VehicleSection.identity),
  'EV_FIELDS_ON_THERMAL': (
    'Des caractéristiques électriques sont renseignées sur un véhicule thermique.',
    VehicleSection.characteristics,
  ),
  'HANDOVER_HOURS_INVALID': ('L’heure de fin de remise doit suivre l’heure de début.', VehicleSection.location),
  'RENTAL_DURATION_INVALID': (
    'La durée maximale doit être supérieure à la durée minimale.',
    VehicleSection.pricing,
  ),
  'EXTRA_KM_PRICE_REQUIRED': ('Indiquez le prix du kilomètre supplémentaire.', VehicleSection.pricing),
};

(String, VehicleSection) technicalIssueInfo(String code) =>
    _technicalIssues[code] ?? (humanizeCode(code), VehicleSection.characteristics);

const _categoryLabels = {
  'ECONOMY': 'Économique',
  'SEDAN': 'Berline',
  'SUV': 'SUV',
  'PICKUP': 'Pick-up',
  'MINIVAN': 'Monospace',
  'VAN': 'Utilitaire',
  'PREMIUM': 'Premium',
};

const _equipmentLabels = {
  'AIR_CONDITIONING': 'Climatisation',
  'GPS': 'GPS',
  'BLUETOOTH': 'Bluetooth',
  'APPLE_CARPLAY': 'Apple CarPlay',
  'ANDROID_AUTO': 'Android Auto',
  'REVERSE_CAMERA': 'Caméra de recul',
  'ABS': 'ABS',
  'ESP': 'ESP',
  'AIRBAGS': 'Airbags',
  'PARKING_SENSORS': 'Aide au stationnement',
};

const _optionLabels = {
  'CHILD_SEAT': 'Siège enfant',
  'ROOF_RACK': 'Galerie de toit',
  'BIKE_RACK': 'Porte-vélos',
  'SNOW_CHAINS': 'Chaînes neige',
  'ADDITIONAL_DRIVER': 'Conducteur supplémentaire',
  'FULL_TANK': 'Plein effectué',
  'PREMIUM_CLEANING': 'Nettoyage premium',
  'DELIVERY': 'Livraison',
};

const _groupLabels = {
  'COMFORT': 'Confort',
  'SAFETY': 'Sécurité',
  'ACCESSORY': 'Accessoires',
  'SERVICE': 'Services',
};

String categoryLabel(String code) => _categoryLabels[code] ?? humanizeCode(code);

String equipmentLabel(String code) => _equipmentLabels[code] ?? humanizeCode(code);

String optionLabel(String code) => _optionLabels[code] ?? humanizeCode(code);

String groupLabel(String code) => _groupLabels[code] ?? humanizeCode(code);

const _historyLabels = {
  'CREATED': 'Fiche créée',
  'UPDATED': 'Fiche modifiée',
  'SUBMIT': 'Soumise à validation',
  'APPROVE': 'Validée et mise en ligne',
  'REQUEST_CHANGES': 'Corrections demandées',
  'REJECT': 'Refusée',
  'SUSPEND': 'Suspendue',
  'REINSTATE': 'Rétablie',
  'UNPUBLISH': 'Dépubliée',
  'REVALIDATE': 'Renvoyée en validation',
  'ARCHIVE': 'Archivée',
  'RESTORE': 'Restaurée',
  'DELETE': 'Supprimée',
  'FEATURES_UPDATED': 'Équipements et options modifiés',
  'PRICING_UPDATED': 'Tarifs modifiés',
  'PRICE_RULE_CREATED': 'Règle tarifaire ajoutée',
  'PRICE_RULE_DELETED': 'Règle tarifaire supprimée',
  'PRICE_RULE_SUSPENDED': 'Règle tarifaire désactivée par Wayicar',
  'DOCUMENT_UPLOADED': 'Document déposé',
  'DOCUMENT_ACCEPTED': 'Document validé',
  'DOCUMENT_REJECTED': 'Document refusé',
  'DOCUMENT_WITHDRAWN': 'Document retiré',
  'DOCUMENT_REPLACEMENT_REQUESTED': 'Nouveau document demandé',
  'PHOTO_ADDED': 'Photo ajoutée',
  'PHOTO_REMOVED': 'Photo retirée',
  'PHOTO_APPROVED': 'Photo validée',
  'PHOTO_REJECTED': 'Photo refusée',
  'PHOTOS_REORDERED': 'Photos réorganisées',
  'BLOCK_CREATED': 'Période bloquée',
  'BLOCK_REMOVED': 'Blocage levé',
  'MAINTENANCE_CREATED': 'Intervention déclarée',
  'MAINTENANCE_EXTENDED': 'Intervention prolongée',
  'MAINTENANCE_RESOLVED': 'Intervention résolue',
  'MAINTENANCE_CLOSED': 'Intervention close',
  'PURGED': 'Données effacées',
};

String historyActionLabel(String action) => _historyLabels[action] ?? humanizeCode(action);

/// `HEATED_SEATS` → « Heated seats »: never shows a raw code.
String humanizeCode(String code) {
  final words = code.toLowerCase().replaceAll('_', ' ').trim();
  return words.isEmpty ? code : '${words[0].toUpperCase()}${words.substring(1)}';
}
