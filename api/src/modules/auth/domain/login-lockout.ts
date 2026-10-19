export interface LockoutState {
  failedLoginCount: number;
  lockedUntil: Date | null;
}

export interface LockoutSettings {
  maxFailures: number;
  lockMinutes: number;
}

export class LoginLockoutPolicy {
  constructor(private readonly settings: LockoutSettings) {}

  isLocked(state: LockoutState, now: Date): boolean {
    return state.lockedUntil !== null && state.lockedUntil > now;
  }

  registerFailure(state: LockoutState, now: Date): LockoutState {
    const previousFailures = this.hasExpiredLock(state, now) ? 0 : state.failedLoginCount;
    const failedLoginCount = previousFailures + 1;
    const lockedUntil =
      failedLoginCount >= this.settings.maxFailures
        ? new Date(now.getTime() + this.settings.lockMinutes * 60_000)
        : null;
    return { failedLoginCount, lockedUntil };
  }

  registerSuccess(): LockoutState {
    return { failedLoginCount: 0, lockedUntil: null };
  }

  private hasExpiredLock(state: LockoutState, now: Date): boolean {
    return state.lockedUntil !== null && state.lockedUntil <= now;
  }
}
