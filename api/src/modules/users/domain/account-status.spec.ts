import { UserStatus } from '../entities/user.entity';
import { canReactivate, isSuspensionOver } from './account-status';

const now = new Date('2026-10-20T10:00:00Z');

describe('isSuspensionOver', () => {
  it('lève une suspension dont la date de fin est passée', () => {
    const suspendedUntil = new Date('2026-10-20T09:59:59Z');
    expect(isSuspensionOver({ status: UserStatus.Suspended, suspendedUntil }, now)).toBe(true);
  });

  it('lève une suspension qui se termine exactement maintenant', () => {
    expect(isSuspensionOver({ status: UserStatus.Suspended, suspendedUntil: now }, now)).toBe(true);
  });

  it('maintient une suspension dont la date de fin est future', () => {
    const suspendedUntil = new Date('2026-10-20T10:00:01Z');
    expect(isSuspensionOver({ status: UserStatus.Suspended, suspendedUntil }, now)).toBe(false);
  });

  it('maintient une suspension sans date de fin', () => {
    expect(isSuspensionOver({ status: UserStatus.Suspended, suspendedUntil: null }, now)).toBe(
      false,
    );
  });

  it('ne concerne que les comptes suspendus', () => {
    const suspendedUntil = new Date('2026-10-19T00:00:00Z');
    expect(isSuspensionOver({ status: UserStatus.Deactivated, suspendedUntil }, now)).toBe(false);
  });
});

describe('canReactivate', () => {
  it.each([UserStatus.Suspended, UserStatus.Deactivated])('réactive un compte %s', (status) => {
    expect(canReactivate(status)).toBe(true);
  });

  it.each([UserStatus.Active, UserStatus.Deleted])('refuse de réactiver un compte %s', (status) => {
    expect(canReactivate(status)).toBe(false);
  });
});
