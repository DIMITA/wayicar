import { Injectable } from '@nestjs/common';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { VehicleDocumentType } from './domain/vehicle-documents';
import { VehicleAction } from './domain/vehicle-status';
import { Vehicle } from './entities/vehicle.entity';
import { vehicleLabel } from './vehicle-details.mapper';
import { VehicleBookingRef } from './vehicle-bookings.port';

const T = NotificationTemplate;

/** Motifs de refus ou de suspension (MFC-03G §8), formulés pour le propriétaire. */
export enum VehicleDecisionReason {
  DocumentsInvalid = 'DOCUMENTS_INVALID',
  DocumentsExpired = 'DOCUMENTS_EXPIRED',
  PhotosNonCompliant = 'PHOTOS_NON_COMPLIANT',
  MisleadingInformation = 'MISLEADING_INFORMATION',
  OwnerKycSuspended = 'OWNER_KYC_SUSPENDED',
  ConfirmedReport = 'CONFIRMED_REPORT',
  TermsViolation = 'TERMS_VIOLATION',
}

export const DECISION_REASON_MESSAGES: Record<VehicleDecisionReason, string> = {
  [VehicleDecisionReason.DocumentsInvalid]: 'Un document du véhicule est invalide ou illisible.',
  [VehicleDecisionReason.DocumentsExpired]: 'Un document obligatoire du véhicule a expiré.',
  [VehicleDecisionReason.PhotosNonCompliant]: 'Les photos ne respectent pas nos règles.',
  [VehicleDecisionReason.MisleadingInformation]:
    'Certaines informations de l’annonce sont inexactes.',
  [VehicleDecisionReason.OwnerKycSuspended]: 'La vérification de votre identité est suspendue.',
  [VehicleDecisionReason.ConfirmedReport]: 'Un signalement concernant l’annonce a été confirmé.',
  [VehicleDecisionReason.TermsViolation]: 'L’annonce ne respecte pas les conditions d’utilisation.',
};

export const DOCUMENT_LABELS: Record<VehicleDocumentType, string> = {
  [VehicleDocumentType.Registration]: 'carte grise',
  [VehicleDocumentType.Insurance]: 'attestation d’assurance',
  [VehicleDocumentType.TechnicalInspection]: 'contrôle technique',
  [VehicleDocumentType.RentalAuthorisation]: 'autorisation de mise en location',
  [VehicleDocumentType.Mandate]: 'mandat du propriétaire',
};

const TRANSITION_TEMPLATES: Partial<Record<VehicleAction, NotificationTemplate>> = {
  [VehicleAction.Submit]: T.VehicleSubmitted,
  [VehicleAction.Approve]: T.VehiclePublished,
  [VehicleAction.RequestChanges]: T.VehicleChangesRequested,
  [VehicleAction.Reject]: T.VehicleRejected,
  [VehicleAction.Suspend]: T.VehicleSuspended,
  [VehicleAction.Reinstate]: T.VehicleReinstated,
  [VehicleAction.Unpublish]: T.VehicleUnpublished,
  [VehicleAction.Pause]: T.VehiclePaused,
  [VehicleAction.Resume]: T.VehicleResumed,
  [VehicleAction.Revalidate]: T.VehicleRevalidation,
  [VehicleAction.Archive]: T.VehicleArchived,
  [VehicleAction.Restore]: T.VehicleRestored,
  [VehicleAction.Delete]: T.VehicleDeleted,
};

const frenchDate = (iso: string) => iso.split('-').reverse().join('/');

/** Le propriétaire est prévenu de chaque changement de statut (MFC-03G §12). */
@Injectable()
export class VehicleNotifier {
  constructor(private readonly notifications: NotificationService) {}

  async statusChanged(
    vehicle: Vehicle,
    action: VehicleAction,
    context: { reason?: string | null; message?: string | null } = {},
  ): Promise<void> {
    const template = TRANSITION_TEMPLATES[action];
    if (!template) return;
    await this.toOwner(vehicle, template, {
      reason: DECISION_REASON_MESSAGES[context.reason as VehicleDecisionReason] ?? '',
      message: context.message ?? '',
    });
  }

  async document(
    vehicle: Vehicle,
    template: NotificationTemplate,
    type: VehicleDocumentType,
    params: Record<string, string> = {},
  ): Promise<void> {
    await this.toOwner(vehicle, template, { documentType: DOCUMENT_LABELS[type], ...params });
  }

  documentExpiring(vehicle: Vehicle, type: VehicleDocumentType, expiresOn: string) {
    return this.document(vehicle, T.VehicleDocumentExpiring, type, {
      expiresOn: frenchDate(expiresOn),
    });
  }

  async toOwner(
    vehicle: Vehicle,
    template: NotificationTemplate,
    params: Record<string, string> = {},
  ): Promise<void> {
    await this.notifications.notify({
      userId: vehicle.ownerId,
      template,
      link: { type: 'VEHICLE', id: vehicle.id },
      params: { vehicle: vehicleLabel(vehicle), ...params },
    });
  }

  async bookingsImpacted(vehicle: Vehicle, bookings: VehicleBookingRef[]): Promise<void> {
    for (const booking of bookings) {
      await this.notifications.notify({
        userId: booking.renterId,
        template: T.BookingImpactedByMaintenance,
        link: { type: 'BOOKING', id: booking.id },
        params: {
          vehicle: `${vehicle.brand} ${vehicle.model}`,
          period: `du ${frenchDate(booking.startAt.toISOString().slice(0, 10))} au ${frenchDate(booking.endAt.toISOString().slice(0, 10))}`,
        },
      });
    }
  }
}
