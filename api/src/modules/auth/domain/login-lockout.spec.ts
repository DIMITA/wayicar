import { LoginLockoutPolicy } from './login-lockout';

const policy = new LoginLockoutPolicy({ maxFailures: 5, lockMinutes: 15 });
const now = new Date('2026-10-19T10:00:00Z');

describe('LoginLockoutPolicy', () => {
  it("n'est pas verrouillé sans date de verrouillage", () => {
    expect(policy.isLocked({ failedLoginCount: 0, lockedUntil: null }, now)).toBe(false);
  });

  it('est verrouillé tant que la date de fin est future', () => {
    const lockedUntil = new Date('2026-10-19T10:05:00Z');
    expect(policy.isLocked({ failedLoginCount: 5, lockedUntil }, now)).toBe(true);
  });

  it('se déverrouille après la date de fin', () => {
    const lockedUntil = new Date('2026-10-19T09:59:59Z');
    expect(policy.isLocked({ failedLoginCount: 5, lockedUntil }, now)).toBe(false);
  });

  it('incrémente le compteur sans verrouiller avant le seuil', () => {
    expect(policy.registerFailure({ failedLoginCount: 3, lockedUntil: null }, now)).toEqual({
      failedLoginCount: 4,
      lockedUntil: null,
    });
  });

  it('verrouille 15 minutes au 5e échec successif', () => {
    expect(policy.registerFailure({ failedLoginCount: 4, lockedUntil: null }, now)).toEqual({
      failedLoginCount: 5,
      lockedUntil: new Date('2026-10-19T10:15:00Z'),
    });
  });

  it('repart de zéro après un verrouillage expiré', () => {
    const expired = {
      failedLoginCount: 5,
      lockedUntil: new Date('2026-10-19T09:00:00Z'),
    };
    expect(policy.registerFailure(expired, now)).toEqual({
      failedLoginCount: 1,
      lockedUntil: null,
    });
  });

  it('remet le compteur à zéro après une connexion réussie', () => {
    expect(policy.registerSuccess()).toEqual({
      failedLoginCount: 0,
      lockedUntil: null,
    });
  });
});
