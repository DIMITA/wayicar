import { ClaimStatus } from './domain/damage';
import { isLocked, InspectionParty } from './domain/inspection-signing';
import { InspectionDamage } from './entities/inspection-damage.entity';
import { InspectionMedia } from './entities/inspection-media.entity';
import { InspectionReport } from './entities/inspection-report.entity';
import { Inspection } from './entities/inspection.entity';

/** Lecteur : partie à la réservation, ou équipe Wayicar (null). */
export type ViewerParty = InspectionParty | null;

export const PHASE_SEGMENTS = { CHECK_IN: 'check-in', CHECK_OUT: 'check-out' } as const;

export const mediaFileUrl = (media: InspectionMedia, phase: keyof typeof PHASE_SEGMENTS) =>
  `/bookings/${media.bookingId}/inspections/${PHASE_SEGMENTS[phase]}/media/${media.id}/file`;

export function toMediaView(
  media: InspectionMedia,
  phase: keyof typeof PHASE_SEGMENTS,
  viewerId: string | null,
) {
  return {
    id: media.id,
    zone: media.zone,
    kind: media.kind,
    status: media.status,
    mime: media.mime,
    bytes: media.bytes,
    width: media.width,
    height: media.height,
    sha256: media.sha256,
    capturedAt: media.capturedAt,
    receivedAt: media.receivedAt,
    latitude: media.latitude,
    longitude: media.longitude,
    comment: media.comment,
    uploadedBy: media.uploadedBy,
    mine: media.uploadedById === viewerId,
    url: mediaFileUrl(media, phase),
  };
}

export function toDamageView(damage: InspectionDamage, viewerId: string | null) {
  return {
    id: damage.id,
    phase: damage.phase,
    type: damage.type,
    severity: damage.severity,
    zone: damage.zone,
    description: damage.description,
    mediaIds: damage.mediaIds,
    status: damage.status,
    declaredBy: damage.declaredBy,
    estimatedAmount: damage.estimatedAmount,
    mine: damage.declaredById === viewerId,
    createdAt: damage.createdAt,
  };
}

export interface InspectionDetails {
  inspection: Inspection;
  media: InspectionMedia[];
  damages: InspectionDamage[];
  missing: string[];
}

export function toInspectionView(
  { inspection, media, damages, missing }: InspectionDetails,
  viewer: { id: string | null; party: ViewerParty },
) {
  const signedBy = inspection.signatures.map((signature) => signature.party);
  const locked = isLocked(inspection.status);
  return {
    id: inspection.id,
    bookingId: inspection.bookingId,
    phase: inspection.phase,
    status: inspection.status,
    version: inspection.version,
    mileageKm: inspection.mileageKm,
    fuelLevel: inspection.fuelLevel,
    accessories: inspection.accessories,
    notes: inspection.notes,
    signatures: inspection.signatures.map(({ party, signedAt, version }) => ({
      party,
      signedAt,
      version,
    })),
    refusal: inspection.refusal,
    missing,
    media: media.map((item) => toMediaView(item, inspection.phase, viewer.id)),
    damages: damages.map((damage) => toDamageView(damage, viewer.id)),
    firstSignedAt: inspection.firstSignedAt,
    validatedAt: inspection.validatedAt,
    archivedAt: inspection.archivedAt,
    contentSha256: inspection.contentSha256,
    canEdit: viewer.party !== null && !locked,
    canSign:
      viewer.party !== null && !locked && missing.length === 0 && !signedBy.includes(viewer.party),
    signedByMe: viewer.party !== null && signedBy.includes(viewer.party),
    createdAt: inspection.createdAt,
    updatedAt: inspection.updatedAt,
  };
}

export function toReportView(report: InspectionReport, viewer: { party: ViewerParty }) {
  return {
    status: report.status,
    items: report.items,
    lines: report.lines,
    totalAmount: report.totalAmount,
    depositAmount: report.depositAmount,
    retainedAmount: report.retainedAmount,
    refundedAmount: report.refundedAmount,
    outstandingAmount: report.outstandingAmount,
    claim: report.claimStatus
      ? {
          status: report.claimStatus,
          deadline: report.claimDeadline,
          respondedAt: report.respondedAt,
          contestReason: report.contestReason,
          canRespond:
            viewer.party === InspectionParty.Renter &&
            report.claimStatus === ClaimStatus.PendingResponse,
        }
      : null,
    sha256: report.sha256,
    generatedAt: report.generatedAt,
  };
}
