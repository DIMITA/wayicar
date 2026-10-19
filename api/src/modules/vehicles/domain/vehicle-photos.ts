import { VehicleRuleError } from './vehicle-rule-error';

/** Statuts de modération d'une photo (MFC-03C §8). Une photo retirée est archivée, jamais effacée. */
export enum VehiclePhotoStatus {
  Pending = 'PENDING',
  Approved = 'APPROVED',
  Rejected = 'REJECTED',
  Archived = 'ARCHIVED',
}

/** Prises de vue recommandées (MFC-03C §5), indicatives. */
export enum PhotoAngle {
  Front = 'FRONT',
  Rear = 'REAR',
  Left = 'LEFT',
  Right = 'RIGHT',
  InteriorFront = 'INTERIOR_FRONT',
  InteriorRear = 'INTERIOR_REAR',
  Trunk = 'TRUNK',
  Dashboard = 'DASHBOARD',
  Wheels = 'WHEELS',
  Damage = 'DAMAGE',
  Other = 'OTHER',
}

/** Photos qui comptent pour l'annonce : ni refusées ni retirées. */
export const COUNTED_PHOTO_STATUSES = [VehiclePhotoStatus.Pending, VehiclePhotoStatus.Approved];

export function assertCanAddPhoto(currentCount: number, max: number): void {
  if (currentCount >= max) throw new VehicleRuleError('PHOTO_LIMIT_REACHED', { max });
}

export function assertCanRemovePhoto(currentCount: number, min: number, listed: boolean): void {
  if (listed && currentCount - 1 < min) {
    throw new VehicleRuleError('PHOTOS_BELOW_MINIMUM', { min });
  }
}

export function reorderPhotos(currentIds: string[], requested: string[]): string[] {
  const same =
    requested.length === currentIds.length &&
    new Set(requested).size === requested.length &&
    requested.every((id) => currentIds.includes(id));
  if (!same) throw new VehicleRuleError('PHOTO_ORDER_INVALID');
  return requested;
}
