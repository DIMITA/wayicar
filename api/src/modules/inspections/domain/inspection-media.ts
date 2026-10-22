import type { ImageSize } from '../../../storage/image-size';
import { InspectionRuleError } from './inspection-rule-error';

const MINUTE_MS = 60_000;
/** Horloge du téléphone légèrement en avance sur celle du serveur. */
const CLOCK_SKEW_MINUTES = 5;

export type MediaKind = 'PHOTO' | 'VIDEO';

/** MFC-08C §7. Le contrôle qualité a lieu à l'envoi : un média refusé n'est pas enregistré. */
export enum MediaStatus {
  Validated = 'VALIDATED',
  Archived = 'ARCHIVED',
  /** Retiré avant validation par son auteur, ou après par l'administration (procédure tracée). */
  Deleted = 'DELETED',
}

export interface MediaLimits {
  photoMaxBytes: number;
  videoMaxBytes: number;
  minPhotoSide: number;
  /** Une photo envoyée en différé (hors ligne) reste recevable pendant ce délai. */
  maxCaptureAgeMinutes: number;
}

export interface MediaCheck {
  kind: MediaKind;
  bytes: number;
  /** Dimensions lues dans l'en-tête ; null si illisible. Sans objet pour une vidéo. */
  size: ImageSize | null;
  capturedAt: Date | null;
  receivedAt: Date;
  limits: MediaLimits;
}

/**
 * Contrôle automatique (MFC-08C §5) : format lisible, définition suffisante, poids, heure de prise
 * de vue plausible. Flou et luminosité : aide à la prise de vue dans l'app, analyse IA en phase 2.
 */
export function assertMediaQuality(media: MediaCheck): void {
  const { limits } = media;
  const maxBytes = media.kind === 'PHOTO' ? limits.photoMaxBytes : limits.videoMaxBytes;
  if (media.bytes > maxBytes) throw new InspectionRuleError('MEDIA_TOO_LARGE', { maxBytes });
  if (media.kind === 'PHOTO') {
    if (!media.size) throw new InspectionRuleError('MEDIA_UNREADABLE');
    if (Math.min(media.size.width, media.size.height) < limits.minPhotoSide) {
      throw new InspectionRuleError('MEDIA_RESOLUTION_TOO_LOW', { minSide: limits.minPhotoSide });
    }
  }
  if (media.capturedAt) assertCaptureTime(media.capturedAt, media.receivedAt, limits);
}

function assertCaptureTime(capturedAt: Date, receivedAt: Date, limits: MediaLimits): void {
  const ageMinutes = (receivedAt.getTime() - capturedAt.getTime()) / MINUTE_MS;
  if (ageMinutes < -CLOCK_SKEW_MINUTES || ageMinutes > limits.maxCaptureAgeMinutes) {
    throw new InspectionRuleError('MEDIA_CAPTURE_TIME_INVALID', {
      maxAgeMinutes: limits.maxCaptureAgeMinutes,
    });
  }
}
