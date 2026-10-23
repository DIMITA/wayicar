import { Injectable } from '@nestjs/common';
import { CancellationPolicy, RefundTier } from '../modules/bookings/domain/cancellation';
import { KycDocumentType } from '../modules/kyc/domain/kyc-documents';
import { VehicleDocumentType } from '../modules/vehicles/domain/vehicle-documents';
import { InspectionZone } from '../modules/inspections/domain/inspection-checklist';
import { MaintenanceType } from '../modules/vehicles/domain/vehicle-maintenance';
import { CategoryRule, Priority, Severity } from '../modules/disputes/domain/dispute-qualification';

export const DEFAULT_SETTINGS = {
  'auth.allowedPhoneCountries': ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG'] as string[],
  'auth.passwordMinLength': 10,
  'auth.maxLoginFailures': 5,
  'auth.lockMinutes': 15,
  'auth.accessTokenMinutes': 15,
  'auth.refreshTokenDays': 30,
  'auth.registrationTokenMinutes': 30,
  'otp.ttlMinutes': 10,
  'otp.maxAttempts': 5,
  'otp.resendCooldownSeconds': 60,
  'otp.maxPerHourPerDestination': 5,
  /** En-tête Idempotency-Key : réponse rejouée pendant N heures ; requête « en cours » libérée après N s. */
  'idempotency.ttlHours': 24,
  'idempotency.inProgressTimeoutSeconds': 120,
  'profile.photoMaxBytes': 5 * 1024 * 1024,
  'terms.currentVersion': '2026-10',
  'kyc.requiredDocuments.driver': [
    KycDocumentType.Identity,
    KycDocumentType.DrivingLicence,
    KycDocumentType.Selfie,
  ] as KycDocumentType[],
  'kyc.requiredDocuments.owner': [
    KycDocumentType.Identity,
    KycDocumentType.Selfie,
  ] as KycDocumentType[],
  'kyc.requiredLicenceCategories': ['B'] as string[],
  'kyc.documentMaxBytes': 8 * 1024 * 1024,
  'kyc.maxRejectionsBeforeFinal': 3,
  'kyc.maxAppeals': 1,
  'kyc.appealWindowDays': 30,
  'kyc.maxSelfieFailures': 3,
  'kyc.selfieFailureLockHours': 24,
  'kyc.expiryReminderDays': 30,
  'kyc.reviewSlaHours': 24,
  'vehicles.allowedCountries': ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG'] as string[],
  'vehicles.categories': [
    'ECONOMY',
    'SEDAN',
    'SUV',
    'PICKUP',
    'MINIVAN',
    'VAN',
    'PREMIUM',
  ] as string[],
  'vehicles.vinRequired': false,
  'vehicles.descriptionMinLength': 30,
  /** Champs dont la modification renvoie une annonce publiée en validation (MFC-03A §6). */
  'vehicles.criticalFields': ['plateNumber', 'vin'] as string[],
  'vehicles.requiredDocuments': [
    VehicleDocumentType.Registration,
    VehicleDocumentType.Insurance,
  ] as VehicleDocumentType[],
  'vehicles.documentsRequiringExpiry': [
    VehicleDocumentType.Insurance,
    VehicleDocumentType.TechnicalInspection,
  ] as VehicleDocumentType[],
  'vehicles.documentMaxBytes': 8 * 1024 * 1024,
  'vehicles.documentExpiryReminderDays': 30,
  'vehicles.minPhotos': 5,
  'vehicles.maxPhotos': 20,
  'vehicles.photoMaxBytes': 8 * 1024 * 1024,
  'vehicles.minDailyPrice': 5_000,
  'vehicles.maxDailyPrice': 500_000,
  'vehicles.maxDiscountPercent': 50,
  'vehicles.weeklyDiscountMinDays': 7,
  'vehicles.monthlyDiscountMinDays': 30,
  'vehicles.calendarHorizonDays': 365,
  'vehicles.equipmentCatalog': {
    COMFORT: [
      'AIR_CONDITIONING',
      'GPS',
      'BLUETOOTH',
      'APPLE_CARPLAY',
      'ANDROID_AUTO',
      'REVERSE_CAMERA',
    ],
    SAFETY: ['ABS', 'ESP', 'AIRBAGS', 'PARKING_SENSORS'],
  } as Record<string, string[]>,
  /** Livraison exclue : phase 2 (§1.4). */
  'vehicles.optionCatalog': {
    ACCESSORY: ['CHILD_SEAT', 'ROOF_RACK', 'BIKE_RACK', 'SNOW_CHAINS'],
    SERVICE: ['ADDITIONAL_DRIVER', 'FULL_TANK', 'PREMIUM_CLEANING'],
  } as Record<string, string[]>,
  /** Événements dont la clôture exige l'administration (MFC-03H §6). */
  'vehicles.criticalIncidentTypes': [
    MaintenanceType.Accident,
    MaintenanceType.AdministrativeImmobilisation,
    MaintenanceType.ManufacturerRecall,
  ] as MaintenanceType[],
  /** Conservation des données d'un véhicule ayant eu des locations, avant suppression définitive. */
  'vehicles.purgeRetentionDays': 3650,
  /** Recherche et catalogue (MFC-04). Valeurs non chiffrées par le cahier, sauf maxCompared. */
  'search.defaultRadiusKm': 15,
  'search.maxRadiusKm': 100,
  'search.defaultPageSize': 20,
  'search.maxPageSize': 50,
  'search.maxResultWindow': 1000,
  /** Un début « maintenant » envoyé par l'app arrive légèrement dans le passé. */
  'search.pastStartToleranceMinutes': 15,
  /** Grille de la position publique (~1,1 km) : coordonnées exactes jamais exposées (MFC-04D §6). */
  'search.publicLocationGridDegrees': 0.01,
  'search.newListingDays': 30,
  'search.relevanceWeights': { proximity: 0.5, rating: 0.3, instantBooking: 0.1, freshness: 0.1 },
  'search.alternativesCount': 5,
  'search.mapMaxPoints': 500,
  'search.mapMaxSpanDegrees': 2,
  /** MFC-04E §6 : 4 par défaut. */
  'search.maxCompared': 4,
  'search.maxFavorites': 200,
  'search.maxSavedSearches': 20,
  'search.historySize': 10,
  /**
   * Caution par véhicule (D-001) : bornes du montant saisi par le propriétaire. 0 = sans caution.
   * Non chiffrées par le cahier (D-022).
   */
  'vehicles.minDepositAmount': 0,
  'vehicles.maxDepositAmount': 1_000_000,
  /** Commission prélevée sur la part du propriétaire (README : 25 %), figée à la réservation (RG-PAY-03). */
  'payments.commissionPercent': 25,
  /** Frais de service payés par le locataire en plus de la location (D-021 : 0 en attendant). */
  'payments.renterServiceFeePercent': 0,
  /** Opérateurs Mobile Money proposés au paiement et au versement (cahier : MTN, Moov). */
  'payments.mobileMoneyOperators': ['MTN', 'MOOV'] as string[],
  /** Versement au propriétaire N heures après le check-out sans litige (WF-24 : moins de 24 h). */
  'payments.payoutDelayHours': 24,
  /** Net minimum pour déclencher un versement ; le cahier ne le chiffre pas. */
  'payments.minPayoutAmount': 1,
  /** Balayage : vérification des opérations en attente auprès du prestataire, versements dus. */
  'payments.sweepIntervalMinutes': 5,
  /** Une session expirée ou annulée est revérifiée pendant N heures (encaissement tardif). */
  'payments.lateCaptureWatchHours': 24,
  'payments.historyMaxPageSize': 50,
  'payments.exportMaxRows': 5000,
  /** Réservation (MFC-05). D-003 : 2 h. D-020 : délai de paiement après l'accord, proposé à 60 min. */
  'bookings.ownerResponseHours': 2,
  'bookings.paymentDeadlineMinutes': 60,
  /** Délai minimum entre la demande et le départ ; la réponse du propriétaire doit pouvoir tenir. */
  'bookings.minLeadMinutes': 60,
  /** Modification des dates ou options interdite moins de N heures avant le départ (MFC-05C §6). */
  'bookings.modificationMinHoursBeforeStart': 24,
  /** Paliers de remboursement de la location par politique (MFC-05D §4, D-021). */
  'bookings.cancellationPolicies': {
    FLEXIBLE: [{ minHoursBeforeStart: 24, refundPercent: 100 }],
    MODERATE: [
      { minHoursBeforeStart: 120, refundPercent: 100 },
      { minHoursBeforeStart: 24, refundPercent: 50 },
    ],
    STRICT: [
      { minHoursBeforeStart: 336, refundPercent: 100 },
      { minHoursBeforeStart: 168, refundPercent: 50 },
    ],
  } as Record<CancellationPolicy, RefundTier[]>,
  /** Politique d'un véhicule dont le propriétaire n'en a pas choisi. */
  'bookings.defaultCancellationPolicy': CancellationPolicy.Moderate as CancellationPolicy,
  'bookings.refundServiceFeeOnRenterCancellation': false,
  /** Pénalité du propriétaire qui annule, en % de la location (MFC-05D §6 « peut entraîner »). */
  'bookings.ownerCancellationPenaltyPercent': 0,
  /** Check-in ouvert N heures avant le départ (MFC-05E §5 « le jour du départ »). */
  'bookings.checkInOpensHoursBefore': 12,
  'bookings.checkInReminderHoursBefore': 2,
  'bookings.lateReturnGraceMinutes': 30,
  /** Délai de contestation après le check-out, avant restitution de la caution (RG-PAY-04). */
  'bookings.disputeWindowHours': 48,
  /** Balayage de secours des échéances, si une tâche différée a été perdue. */
  'bookings.sweepIntervalMinutes': 5,
  'bookings.exportMaxRows': 5000,
  /**
   * Fuseau d'affichage d'une réservation dont le pays du véhicule est inconnu (le pays est exigé à
   * la publication : cas théorique). Ville de lancement non tranchée (D-004).
   */
  'bookings.defaultTimezone': 'Africa/Porto-Novo',
  /**
   * Contrats (MFC-07). Signature électronique simple avec code SMS (MFC-07B §16 MVP, RM-06 :
   * niveau configurable). Délais non chiffrés par le cahier (D-038).
   */
  'contracts.signatureOtpRequired': true,
  /** Le contrat se signe au plus tard N heures après l'heure de départ prévue. */
  'contracts.signatureGraceHoursAfterStart': 6,
  /** Avenant généré pendant la location : délai de signature à compter de sa génération. */
  'contracts.amendmentSignatureHours': 48,
  /** Fenêtre minimale laissée aux signataires (génération tardive, invitation renvoyée). */
  'contracts.minSignatureWindowHours': 2,
  'contracts.signatureReminderHoursBefore': 12,
  /** Durée de conservation après scellement (MFC-07D §6) ; à fixer selon la juridiction (D-040). */
  'contracts.retentionYears': 10,
  'contracts.defaultLanguage': 'fr',
  'contracts.listMaxPageSize': 50,
  /** Journal VIEWED : une ligne par utilisateur et document par fenêtre de N minutes (0 = chaque lecture). */
  'contracts.viewLogWindowMinutes': 15,
  /** États des lieux (MFC-08). D-052 : les 8 zones de l'écran 17. */
  'inspections.requiredZones': [
    InspectionZone.Front,
    InspectionZone.Rear,
    InspectionZone.Left,
    InspectionZone.Right,
    InspectionZone.FrontRight,
    InspectionZone.RearLeft,
    InspectionZone.Interior,
    InspectionZone.Dashboard,
  ] as InspectionZone[],
  /** Inventaire des clés, documents et accessoires (MFC-08A §3). */
  'inspections.accessoryCatalog': [
    'KEYS',
    'SPARE_KEY',
    'REGISTRATION',
    'INSURANCE',
    'SPARE_WHEEL',
    'JACK',
    'WARNING_TRIANGLE',
    'FIRST_AID_KIT',
    'CHILD_SEAT',
    'CHARGING_CABLE',
  ] as string[],
  'inspections.photoMaxBytes': 15 * 1024 * 1024,
  'inspections.videoMaxBytes': 60 * 1024 * 1024,
  /** Plus petit côté d'une photo recevable comme preuve. */
  'inspections.minPhotoSide': 720,
  /** Photo prise hors ligne puis envoyée plus tard (D-057) : recevable pendant N minutes. */
  'inspections.maxCaptureAgeMinutes': 1440,
  'inspections.maxMediaPerInspection': 40,
  /** Seuils de tolérance de la comparaison (MFC-08D §6), 0 : tout écart compte. */
  'inspections.mileageToleranceKm': 0,
  'inspections.fuelToleranceQuarters': 0,
  /** D-053 : 12 000 FCFA le demi-réservoir sur l'écran 26. */
  'inspections.fuelFeePerQuarter': 6_000,
  /** D-054 : par heure entamée, en % du prix journalier moyen. */
  'inspections.lateReturnHourlyPercent': 10,
  /** D-056 : réponse du locataire aux frais du retour. */
  'inspections.claimResponseHours': 48,
  'inspections.maxDamageAmount': 5_000_000,
  /** MFC-08F §6 : durée configurable, à fixer selon la réglementation (comme D-040). */
  'inspections.retentionYears': 10,
  'inspections.viewLogWindowMinutes': 15,
  /** MFC-09C §6 : relances d'un envoi en échec passager, puis bascule de canal. */
  'notifications.maxAttempts': 4,
  'notifications.retryDelaysSeconds': [30, 120, 600] as number[],
  'notifications.quotaRetryDelaySeconds': 900,
  /** Un envoi encore en attente après N heures expire (MFC-09C §7 « Expiré »). */
  'notifications.deliveryTtlHours': 24,
  /** Dépassements : longueur d'un SMS (≈ 5 segments Unicode), d'un push, d'un texte de campagne. */
  'notifications.smsMaxLength': 320,
  'notifications.pushTitleMaxLength': 65,
  'notifications.pushBodyMaxLength': 178,
  'notifications.campaignBodyMaxLength': 1000,
  /** Anti-spam : SMS non critiques par utilisateur et par heure, au-delà ils ne partent pas. */
  'notifications.smsPerUserPerHour': 30,
  'notifications.maxDevicesPerUser': 10,
  /** MFC-09D §6 : visibles N jours dans le centre, historique purgeable après N jours (D-063). */
  'notifications.inboxRetentionDays': 180,
  'notifications.historyRetentionDays': 730,
  'notifications.languages': ['fr'] as string[],
  'notifications.pageMaxSize': 50,
  'notifications.sweepIntervalMinutes': 5,
  /** MFC-09E RM-03 : validation par un autre membre de l'équipe au-delà de N destinataires. */
  'notifications.campaignApprovalThreshold': 100,
  'notifications.campaignBatchSize': 200,
  'notifications.campaignDuplicateWindowHours': 24,
  /** Taux d'échec anormal : la campagne se suspend et son auteur est prévenu. */
  'notifications.campaignFailureAlertRate': 0.5,
  'notifications.campaignFailureAlertMinimum': 20,
  /** Avis (MFC-10, D-067 à D-076). Délai de dépôt après la restitution du véhicule. */
  'reviews.windowDays': 14,
  /** Rappel envoyé N heures avant la fin du délai à qui n'a pas encore envoyé son avis. */
  'reviews.reminderBeforeHours': 72,
  'reviews.editWindowHours': 48,
  'reviews.maxEdits': 1,
  'reviews.commentMinLength': 10,
  'reviews.commentMaxLength': 1000,
  'reviews.responseMaxLength': 1000,
  'reviews.responseEditHours': 48,
  /** Injures refusées avant publication, comparées sans accents ni casse (MFC-10A §6). */
  'reviews.blockedTerms': [
    'connard',
    'connasse',
    'salaud',
    'salope',
    'encule',
    'enculé',
    'pute',
    'batard',
    'bâtard',
    'fils de pute',
    'nique ta mere',
    'ta gueule',
    'negro',
    'sale noir',
    'sale blanc',
  ] as string[],
  /** Demi-vie de la pondération par récence ; 0 : moyenne non pondérée (MFC-10B §6). */
  'reviews.recencyHalfLifeDays': 180,
  'reviews.badges': {
    superHost: { minAverage: 4.8, minReviews: 5, minRentals: 5, maxOwnerCancellations: 0 },
    reliableDriver: { minAverage: 4.5, minReviews: 3 },
    fastResponder: { maxMedianMinutes: 120, minResponses: 5 },
    premiumVehicle: { minAverage: 4.8, minReviews: 5 },
  },
  'reviews.degradedBelow': 3,
  'reviews.degradedMinReviews': 3,
  'reviews.anomalyWindowHours': 24,
  'reviews.anomalyBurstCount': 3,
  'reviews.anomalyInconsistencyGap': 3,
  'reviews.anomalyAuthorMinReviews': 5,
  /** Contestation d'une décision de modération (MFC-10D §6). */
  'reviews.appealWindowDays': 7,
  'reviews.maxAppeals': 1,
  'reviews.reviewBanDays': 30,
  /** Réputations recalculées par balayage (badges liés aux réservations, WF-28). */
  'reviews.recomputeStaleHours': 24,
  'reviews.recomputeBatchSize': 100,
  'reviews.pageMaxSize': 50,
  /** Version de l'algorithme de réputation, enregistrée avec chaque calcul (traçabilité). */
  'reviews.algorithmVersion': 1,
  /** Litiges (MFC-11, D-077 à D-086). Catégories de MFC-11A §4 : gravité par défaut, qualification. */
  'disputes.categories': {
    DAMAGE: { severity: Severity.Medium, autoQualify: true },
    LATE_RETURN: { severity: Severity.Low, autoQualify: true },
    NO_SHOW: { severity: Severity.Medium, autoQualify: true },
    PAYMENT: { severity: Severity.Medium, autoQualify: true },
    FRAUD: { severity: Severity.Critical, autoQualify: false },
    NOT_AS_DESCRIBED: { severity: Severity.Medium, autoQualify: true },
    BEHAVIOUR: { severity: Severity.High, autoQualify: false },
    OTHER: { severity: Severity.Low, autoQualify: false },
  } as Record<string, CategoryRule>,
  /** Montant réclamé à partir duquel la gravité monte. */
  'disputes.amountThresholds': { medium: 50_000, high: 200_000, critical: 1_000_000 },
  /** Délai de traitement par priorité, de la qualification à la décision (MFC-11C §6). */
  'disputes.slaHours': {
    [Priority.Urgent]: 24,
    [Priority.High]: 48,
    [Priority.Normal]: 72,
    [Priority.Low]: 120,
  } as Record<Priority, number>,
  /** Après un dépassement, nouvelle échéance avant l'escalade suivante. */
  'disputes.escalationHours': 24,
  'disputes.infoResponseHours': 72,
  'disputes.descriptionMinLength': 10,
  'disputes.descriptionMaxLength': 2000,
  /** Recommandations, décisions, rejets et recours sont motivés. */
  'disputes.reasonMinLength': 10,
  'disputes.maxAmount': 5_000_000,
  'disputes.imageMaxBytes': 15 * 1024 * 1024,
  'disputes.videoMaxBytes': 60 * 1024 * 1024,
  'disputes.documentMaxBytes': 10 * 1024 * 1024,
  'disputes.maxEvidencePerDispute': 50,
  'disputes.messageMaxLength': 2000,
  'disputes.maxMessagesPerDispute': 200,
  'disputes.maxMessagesPerHour': 20,
  /** Acceptation ou recours d'une décision ; sans réponse, elle s'exécute à l'échéance. */
  'disputes.appealWindowHours': 72,
  'disputes.maxAppeals': 1,
  /** Validation par une autre personne que l'auteur de la recommandation, au-delà de ce montant. */
  'disputes.fourEyesAmount': 200_000,
  /** MFC-11E §6 : durée configurable, à fixer selon la réglementation (comme D-040). */
  'disputes.retentionYears': 10,
  'disputes.pageMaxSize': 50,
};

export type Settings = typeof DEFAULT_SETTINGS;
export type SettingKey = keyof Settings;

/**
 * Point d'accès unique aux paramètres configurables (MFC-16).
 * L'implémentation par défaut lit des constantes ; elle sera remplacée par une version administrable.
 */
export abstract class SettingsService {
  abstract get<K extends SettingKey>(key: K): Settings[K];
}

@Injectable()
export class DefaultSettingsService extends SettingsService {
  get<K extends SettingKey>(key: K): Settings[K] {
    return DEFAULT_SETTINGS[key];
  }
}
