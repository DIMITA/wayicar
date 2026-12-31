import { VehicleRuleError } from './vehicle-rule-error';

/**
 * Union des statuts de MFC-03 §8, MFC-03G §7 (Corrections requises) et MFC-03I §7
 * (Supprimé logiquement). La suppression définitive retire la ligne : elle n'a pas de statut.
 */
export enum VehicleStatus {
  Draft = 'DRAFT',
  PendingReview = 'PENDING_REVIEW',
  ChangesRequested = 'CHANGES_REQUESTED',
  Published = 'PUBLISHED',
  /** Retirée du catalogue par le propriétaire (WF-07) ; reprise sans nouvelle validation. */
  Paused = 'PAUSED',
  Suspended = 'SUSPENDED',
  Rejected = 'REJECTED',
  Archived = 'ARCHIVED',
  Deleted = 'DELETED',
}

export enum VehicleAction {
  Submit = 'SUBMIT',
  Approve = 'APPROVE',
  RequestChanges = 'REQUEST_CHANGES',
  Reject = 'REJECT',
  Suspend = 'SUSPEND',
  Reinstate = 'REINSTATE',
  Unpublish = 'UNPUBLISH',
  Pause = 'PAUSE',
  Resume = 'RESUME',
  /** Modification critique d'une annonce publiée (MFC-03A §6). */
  Revalidate = 'REVALIDATE',
  Archive = 'ARCHIVE',
  Restore = 'RESTORE',
  Delete = 'DELETE',
}

const S = VehicleStatus;
const A = VehicleAction;

const LIVE = [S.Draft, S.PendingReview, S.ChangesRequested, S.Published, S.Paused, S.Rejected];

const TRANSITIONS: Record<VehicleAction, { from: readonly VehicleStatus[]; to: VehicleStatus }> = {
  [A.Submit]: { from: [S.Draft, S.ChangesRequested, S.Rejected], to: S.PendingReview },
  [A.Approve]: { from: [S.PendingReview], to: S.Published },
  [A.RequestChanges]: { from: [S.PendingReview], to: S.ChangesRequested },
  [A.Reject]: { from: [S.PendingReview], to: S.Rejected },
  [A.Suspend]: { from: [S.Published], to: S.Suspended },
  [A.Reinstate]: { from: [S.Suspended], to: S.Published },
  [A.Unpublish]: { from: [S.Published, S.Suspended, S.Paused], to: S.Draft },
  [A.Pause]: { from: [S.Published], to: S.Paused },
  [A.Resume]: { from: [S.Paused], to: S.Published },
  [A.Revalidate]: { from: [S.Published, S.Paused], to: S.PendingReview },
  [A.Archive]: { from: LIVE, to: S.Archived },
  [A.Restore]: { from: [S.Archived, S.Deleted], to: S.Draft },
  [A.Delete]: { from: [...LIVE, S.Archived], to: S.Deleted },
};

export function nextStatus(from: VehicleStatus, action: VehicleAction): VehicleStatus {
  const transition = TRANSITIONS[action];
  if (transition.from.includes(from)) return transition.to;
  if (from === S.Suspended && (action === A.Archive || action === A.Delete)) {
    throw new VehicleRuleError('VEHICLE_ADMIN_DECISION_PENDING', { from, action });
  }
  throw new VehicleRuleError('VEHICLE_TRANSITION_FORBIDDEN', { from, action });
}

/** Une fiche en cours de revue reste figée pour que le modérateur juge ce qu'il voit. */
export function isEditableByOwner(status: VehicleStatus): boolean {
  return ![S.PendingReview, S.Archived, S.Deleted].includes(status);
}

export function isPubliclyVisible(status: VehicleStatus): boolean {
  return status === S.Published;
}
