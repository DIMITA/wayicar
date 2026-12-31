import { CancellationPolicy, RefundTier } from '../bookings/domain/cancellation';
import { timezoneOf } from './domain/vehicle-details';
import {
  DocumentValidity,
  documentValidity,
  VehicleDocumentType,
} from './domain/vehicle-documents';
import { Readiness } from './domain/vehicle-lifecycle';
import { maintenanceStatus, MaintenanceStatus } from './domain/vehicle-maintenance';
import { PhotoAngle, VehiclePhotoStatus } from './domain/vehicle-photos';
import { priceRuleStatus, PriceRuleStatus } from './domain/vehicle-pricing';
import { VehicleBlock } from './entities/vehicle-block.entity';
import { VehicleDocument } from './entities/vehicle-document.entity';
import { VehicleHistory } from './entities/vehicle-history.entity';
import { VehicleMaintenance } from './entities/vehicle-maintenance.entity';
import { VehiclePhoto } from './entities/vehicle-photo.entity';
import { VehiclePriceRule } from './entities/vehicle-price-rule.entity';
import { Vehicle } from './entities/vehicle.entity';
import { coordinatesOf } from './vehicle-details.mapper';
import { DECISION_REASON_MESSAGES, VehicleDecisionReason } from './vehicle-notifier';

export interface PhotoView {
  id: string;
  /** null : photo refusée, retirée du dossier public. */
  url: string | null;
  position: number;
  angle: PhotoAngle | null;
  status: VehiclePhotoStatus;
  rejectionReason: string | null;
  createdAt: Date;
}

export const toPhotoView = (photo: VehiclePhoto): PhotoView => ({
  id: photo.id,
  url: photo.withdrawnKey ? null : photo.url,
  position: photo.position,
  angle: photo.angle,
  status: photo.status,
  rejectionReason: photo.rejectionReason,
  createdAt: photo.createdAt,
});

export interface DocumentView {
  id: string;
  type: VehicleDocumentType;
  status: VehicleDocument['status'];
  validity: DocumentValidity;
  documentNumber: string | null;
  holderName: string | null;
  issueDate: string | null;
  expiryDate: string | null;
  issuingAuthority: string | null;
  sides: ('FRONT' | 'BACK')[];
  rejectionReason: string | null;
  reviewMessage: string | null;
  replacementRequestedAt: Date | null;
  createdAt: Date;
  reviewedAt: Date | null;
}

export function toDocumentView(
  document: VehicleDocument,
  today: string,
  reminderDays: number,
): DocumentView {
  return {
    id: document.id,
    type: document.type,
    status: document.status,
    validity: documentValidity(document, today, reminderDays),
    documentNumber: document.documentNumber,
    holderName: document.holderName,
    issueDate: document.issueDate,
    expiryDate: document.expiryDate,
    issuingAuthority: document.issuingAuthority,
    sides: document.backKey ? ['FRONT', 'BACK'] : ['FRONT'],
    rejectionReason: document.rejectionReason,
    reviewMessage: document.reviewMessage,
    replacementRequestedAt: document.replacementRequestedAt,
    createdAt: document.createdAt,
    reviewedAt: document.reviewedAt,
  };
}

export interface RequiredDocumentView {
  type: VehicleDocumentType;
  validity: DocumentValidity;
  documentId: string | null;
  expiryDate: string | null;
}

function statusDecision(vehicle: Vehicle) {
  if (!vehicle.statusReason) return null;
  return {
    code: vehicle.statusReason,
    message: DECISION_REASON_MESSAGES[vehicle.statusReason as VehicleDecisionReason] ?? null,
    comment: vehicle.statusMessage,
  };
}

function characteristics(vehicle: Vehicle) {
  return {
    brand: vehicle.brand,
    model: vehicle.model,
    version: vehicle.version,
    year: vehicle.year,
    mileageKm: vehicle.mileageKm,
    energy: vehicle.energy,
    transmission: vehicle.transmission,
    seats: vehicle.seats,
    doors: vehicle.doors,
    color: vehicle.color,
    category: vehicle.category,
    powerHp: vehicle.powerHp,
    trunkLitres: vehicle.trunkLitres,
    evRangeKm: vehicle.evRangeKm,
    evPlugType: vehicle.evPlugType,
    evChargingKw: vehicle.evChargingKw,
    description: vehicle.description,
    equipment: vehicle.equipment,
    options: vehicle.options,
  };
}

function pricing(vehicle: Vehicle) {
  return {
    currency: 'XOF' as const,
    dailyPrice: vehicle.dailyPrice,
    halfDayPrice: vehicle.halfDayPrice,
    delivery: vehicle.delivery,
    weekendPrice: vehicle.weekendPrice,
    automaticDiscounts: vehicle.automaticDiscounts,
    minNoticeHours: vehicle.minNoticeHours,
    weeklyDiscountPercent: vehicle.weeklyDiscountPercent,
    monthlyDiscountPercent: vehicle.monthlyDiscountPercent,
    minRentalDays: vehicle.minRentalDays,
    maxRentalDays: vehicle.maxRentalDays,
    includedKmPerDay: vehicle.includedKmPerDay,
    extraKmPrice: vehicle.extraKmPrice,
    depositAmount: vehicle.depositAmount,
    /** null : politique par défaut de la plateforme. */
    cancellationPolicy: vehicle.cancellationPolicy,
  };
}

export function toOwnerSummary(vehicle: Vehicle, mainPhotoUrl: string | null) {
  return {
    id: vehicle.id,
    status: vehicle.status,
    brand: vehicle.brand,
    model: vehicle.model,
    year: vehicle.year,
    plateNumber: vehicle.plateNumber,
    city: vehicle.city,
    dailyPrice: vehicle.dailyPrice,
    mainPhotoUrl,
    updatedAt: vehicle.updatedAt,
  };
}

export function toOwnerView(
  vehicle: Vehicle,
  extra: {
    photos: VehiclePhoto[];
    requiredDocuments: RequiredDocumentView[];
    readiness: Readiness;
  },
) {
  const counted = extra.photos.filter((photo) =>
    [VehiclePhotoStatus.Pending, VehiclePhotoStatus.Approved].includes(photo.status),
  );
  return {
    id: vehicle.id,
    status: vehicle.status,
    decision: statusDecision(vehicle),
    plateNumber: vehicle.plateNumber,
    vin: vehicle.vin,
    ...characteristics(vehicle),
    trackerActive: vehicle.trackerActive,
    location: {
      countryCode: vehicle.countryCode,
      city: vehicle.city,
      locationLabel: vehicle.locationLabel,
      address: vehicle.address,
      ...coordinatesOf(vehicle),
      timezone: timezoneOf(vehicle.countryCode),
    },
    handoverStartTime: vehicle.handoverStartTime,
    handoverEndTime: vehicle.handoverEndTime,
    instantBooking: vehicle.instantBooking,
    rentalRules: vehicle.rentalRules,
    pricing: pricing(vehicle),
    mainPhotoUrl: counted[0]?.url ?? null,
    photos: extra.photos.map(toPhotoView),
    requiredDocuments: extra.requiredDocuments,
    readiness: extra.readiness,
    submittedAt: vehicle.submittedAt,
    publishedAt: vehicle.publishedAt,
    archivedAt: vehicle.archivedAt,
    deletedAt: vehicle.deletedAt,
    createdAt: vehicle.createdAt,
    updatedAt: vehicle.updatedAt,
  };
}

export type OwnerVehicleView = ReturnType<typeof toOwnerView>;

/** Fiche publique : ni immatriculation, ni VIN, ni adresse ni coordonnées exactes, ni documents. */
export function toPublicView(
  vehicle: Vehicle,
  photos: VehiclePhoto[],
  owner: { firstName: string },
  approximate: { latitude: number; longitude: number } | null,
  cancellation: { policy: CancellationPolicy; tiers: RefundTier[] },
) {
  return {
    id: vehicle.id,
    ...characteristics(vehicle),
    trackerActive: vehicle.trackerActive,
    location: {
      countryCode: vehicle.countryCode,
      city: vehicle.city,
      locationLabel: vehicle.locationLabel,
      timezone: timezoneOf(vehicle.countryCode),
      /** Position publique arrondie, jamais la position exacte. */
      approximate,
    },
    handoverStartTime: vehicle.handoverStartTime,
    handoverEndTime: vehicle.handoverEndTime,
    instantBooking: vehicle.instantBooking,
    rentalRules: vehicle.rentalRules,
    pricing: pricing(vehicle),
    /** Politique appliquée à une nouvelle réservation, figée ensuite (RG-BOOK-06). */
    cancellation,
    mainPhotoUrl: photos[0]?.url ?? null,
    photos: photos.map((photo) => ({ id: photo.id, url: photo.url, angle: photo.angle })),
    owner: { firstName: owner.firstName },
    /** Avis validés (MFC-10) ; null tant qu'il n'y en a pas. */
    rating: { average: vehicle.ratingAverage, count: vehicle.ratingCount },
    publishedAt: vehicle.publishedAt,
  };
}

export const toBlockView = (block: VehicleBlock) => ({
  id: block.id,
  startAt: block.startAt,
  endAt: block.endAt,
  note: block.note,
  seriesId: block.seriesId,
  createdAt: block.createdAt,
});

export interface MaintenanceView {
  id: string;
  vehicleId: string;
  type: VehicleMaintenance['type'];
  status: MaintenanceStatus;
  startAt: Date;
  endAt: Date | null;
  description: string | null;
  resolution: string | null;
  critical: boolean;
  cost: number | null;
  provider: string | null;
  mileageKm: number | null;
  hasInvoice: boolean;
  resolvedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
}

export const toMaintenanceView = (
  event: VehicleMaintenance,
  critical: boolean,
  now = new Date(),
): MaintenanceView => ({
  id: event.id,
  vehicleId: event.vehicleId,
  type: event.type,
  status: maintenanceStatus(event, now),
  startAt: event.startAt,
  endAt: event.endAt,
  description: event.description,
  resolution: event.resolution,
  critical,
  cost: event.cost,
  provider: event.provider,
  mileageKm: event.mileageKm,
  hasInvoice: event.invoiceKey !== null,
  resolvedAt: event.resolvedAt,
  closedAt: event.closedAt,
  createdAt: event.createdAt,
});

export interface PriceRuleView {
  id: string;
  kind: VehiclePriceRule['kind'];
  label: string | null;
  startDate: string;
  endDate: string;
  dailyPrice: number | null;
  discountPercent: number | null;
  status: PriceRuleStatus;
  createdAt: Date;
}

export const toPriceRuleView = (rule: VehiclePriceRule, today: string): PriceRuleView => ({
  id: rule.id,
  kind: rule.kind,
  label: rule.label,
  startDate: rule.startDate,
  endDate: rule.endDate,
  dailyPrice: rule.dailyPrice,
  discountPercent: rule.discountPercent,
  status: priceRuleStatus(rule, today),
  createdAt: rule.createdAt,
});

export const toHistoryView = (entry: VehicleHistory) => ({
  id: entry.id,
  action: entry.action,
  actorId: entry.actorId,
  fromStatus: entry.fromStatus,
  toStatus: entry.toStatus,
  details: entry.details,
  reason: entry.reason,
  comment: entry.comment,
  occurredAt: entry.occurredAt,
});
