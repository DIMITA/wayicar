import { DocumentGaps } from './vehicle-documents';
import { VehicleRuleError } from './vehicle-rule-error';
import { VehicleStatus } from './vehicle-status';

export interface ReadinessInput {
  missingFields: string[];
  technicalIssues: string[];
  documents: DocumentGaps;
  photoCount: number;
  minPhotos: number;
}

export interface Readiness {
  ready: boolean;
  missingFields: string[];
  technicalIssues: string[];
  documents: DocumentGaps;
  photos: { count: number; min: number } | null;
}

/**
 * Contrôles automatiques (MFC-03G §4). À la soumission, un document en analyse suffit ;
 * la publication exige des documents validés (BR-02). Le KYC est contrôlé par KycGate.
 */
export function publicationReadiness(
  input: ReadinessInput,
  stage: 'SUBMIT' | 'APPROVE',
): Readiness {
  const documents = {
    ...input.documents,
    inReview: stage === 'APPROVE' ? input.documents.inReview : [],
  };
  const photos =
    input.photoCount < input.minPhotos ? { count: input.photoCount, min: input.minPhotos } : null;
  const ready =
    !input.missingFields.length &&
    !input.technicalIssues.length &&
    Object.values(documents).every((types: unknown[]) => !types.length) &&
    !photos;
  return {
    ready,
    missingFields: input.missingFields,
    technicalIssues: input.technicalIssues,
    documents,
    photos,
  };
}

export interface PurgeInput {
  status: VehicleStatus;
  /** Date d'archivage ou de suppression logique. */
  removedAt: Date;
  hasBookingHistory: boolean;
  retentionDays: number;
  now: Date;
}

const DAY_MS = 86_400_000;

/** Suppression définitive : jamais avant la fin de conservation des données de location. */
export function purgeEligibility(input: PurgeInput): {
  allowed: boolean;
  retainUntil: Date | null;
} {
  if (![VehicleStatus.Archived, VehicleStatus.Deleted].includes(input.status)) {
    throw new VehicleRuleError('VEHICLE_TRANSITION_FORBIDDEN', {
      from: input.status,
      action: 'PURGE',
    });
  }
  if (!input.hasBookingHistory) return { allowed: true, retainUntil: null };
  const retainUntil = new Date(input.removedAt.getTime() + input.retentionDays * DAY_MS);
  return retainUntil <= input.now
    ? { allowed: true, retainUntil: null }
    : { allowed: false, retainUntil };
}
