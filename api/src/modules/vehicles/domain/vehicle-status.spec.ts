import { VehicleRuleError } from './vehicle-rule-error';
import {
  isEditableByOwner,
  isPubliclyVisible,
  nextStatus,
  VehicleAction,
  VehicleStatus,
} from './vehicle-status';

const S = VehicleStatus;
const A = VehicleAction;

const ruleCode = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof VehicleRuleError) return error.code;
    throw error;
  }
  return null;
};

describe('nextStatus (MFC-03 §8, MFC-03G §7, MFC-03I §7)', () => {
  const allowed: [VehicleStatus, VehicleAction, VehicleStatus][] = [
    [S.Draft, A.Submit, S.PendingReview],
    [S.ChangesRequested, A.Submit, S.PendingReview],
    [S.Rejected, A.Submit, S.PendingReview],
    [S.PendingReview, A.Approve, S.Published],
    [S.PendingReview, A.RequestChanges, S.ChangesRequested],
    [S.PendingReview, A.Reject, S.Rejected],
    [S.Published, A.Suspend, S.Suspended],
    [S.Suspended, A.Reinstate, S.Published],
    [S.Published, A.Unpublish, S.Draft],
    [S.Suspended, A.Unpublish, S.Draft],
    [S.Published, A.Revalidate, S.PendingReview],
    [S.Published, A.Pause, S.Paused],
    [S.Paused, A.Resume, S.Published],
    [S.Paused, A.Revalidate, S.PendingReview],
    [S.Paused, A.Unpublish, S.Draft],
    [S.Paused, A.Archive, S.Archived],
    [S.Paused, A.Delete, S.Deleted],
    [S.Draft, A.Archive, S.Archived],
    [S.PendingReview, A.Archive, S.Archived],
    [S.Published, A.Archive, S.Archived],
    [S.Rejected, A.Archive, S.Archived],
    [S.Archived, A.Restore, S.Draft],
    [S.Deleted, A.Restore, S.Draft],
    [S.Draft, A.Delete, S.Deleted],
    [S.Archived, A.Delete, S.Deleted],
    [S.Published, A.Delete, S.Deleted],
  ];

  it.each(allowed)('%s + %s → %s', (from, action, to) => {
    expect(nextStatus(from, action)).toBe(to);
  });

  const forbidden: [VehicleStatus, VehicleAction][] = [
    [S.Draft, A.Approve],
    [S.Draft, A.Pause],
    [S.Suspended, A.Pause],
    [S.Suspended, A.Resume],
    [S.Published, A.Resume],
    [S.Published, A.Submit],
    [S.PendingReview, A.Submit],
    [S.Draft, A.Suspend],
    [S.Published, A.Reinstate],
    [S.Archived, A.Submit],
    [S.Deleted, A.Archive],
    [S.Deleted, A.Delete],
    [S.Published, A.Restore],
    [S.Draft, A.Revalidate],
  ];

  it.each(forbidden)('interdit %s + %s', (from, action) => {
    expect(ruleCode(() => nextStatus(from, action))).toBe('VEHICLE_TRANSITION_FORBIDDEN');
  });

  it("refuse l'archivage ou la suppression d'un véhicule suspendu (décision administrative en cours, MFC-03I §8)", () => {
    expect(ruleCode(() => nextStatus(S.Suspended, A.Archive))).toBe(
      'VEHICLE_ADMIN_DECISION_PENDING',
    );
    expect(ruleCode(() => nextStatus(S.Suspended, A.Delete))).toBe(
      'VEHICLE_ADMIN_DECISION_PENDING',
    );
  });
});

describe('isEditableByOwner', () => {
  it.each([S.Draft, S.ChangesRequested, S.Rejected, S.Published, S.Suspended])(
    'autorise la modification au statut %s',
    (status) => expect(isEditableByOwner(status)).toBe(true),
  );

  it.each([S.PendingReview, S.Archived, S.Deleted])('verrouille la fiche au statut %s', (status) =>
    expect(isEditableByOwner(status)).toBe(false),
  );
});

describe('isPubliclyVisible', () => {
  it('ne montre au public que les véhicules publiés', () => {
    for (const status of Object.values(S)) {
      expect(isPubliclyVisible(status)).toBe(status === S.Published);
    }
  });
});
