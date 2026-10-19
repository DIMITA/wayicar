import { UserStatus } from '../entities/user.entity';

export interface SuspensionState {
  status: UserStatus;
  suspendedUntil: Date | null;
}

/** Une suspension datée est levée d'elle-même à son échéance ; sans échéance, seul un admin la lève. */
export function isSuspensionOver(state: SuspensionState, now: Date): boolean {
  return (
    state.status === UserStatus.Suspended &&
    state.suspendedUntil !== null &&
    state.suspendedUntil <= now
  );
}

/** Un compte supprimé a libéré son téléphone et son e-mail : il ne peut pas revenir. */
export function canReactivate(status: UserStatus): boolean {
  return status === UserStatus.Suspended || status === UserStatus.Deactivated;
}
