import { Injectable } from '@nestjs/common';
import { KycDocumentType } from '../modules/kyc/domain/kyc-documents';
import { VehicleDocumentType } from '../modules/vehicles/domain/vehicle-documents';
import { MaintenanceType } from '../modules/vehicles/domain/vehicle-maintenance';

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
