export type PasswordViolation = 'MIN_LENGTH' | 'COMMON' | 'CONTAINS_IDENTITY';

export interface PasswordOwnerIdentity {
  email?: string | null;
  phone?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}

const MIN_IDENTITY_FRAGMENT = 3;

export const PASSWORD_VIOLATION_MESSAGES: Record<PasswordViolation, string> = {
  MIN_LENGTH: 'Le mot de passe est trop court.',
  COMMON: 'Ce mot de passe est trop courant.',
  CONTAINS_IDENTITY: 'Le mot de passe ne doit pas contenir votre nom, e-mail ou téléphone.',
};

export function checkPassword(
  password: string,
  identity: PasswordOwnerIdentity,
  minLength: number,
  commonPasswords: ReadonlySet<string>,
): PasswordViolation[] {
  const violations: PasswordViolation[] = [];
  if (password.length < minLength) violations.push('MIN_LENGTH');
  if (commonPasswords.has(normalizeForComparison(password))) violations.push('COMMON');
  if (containsIdentity(password, identity)) violations.push('CONTAINS_IDENTITY');
  return violations;
}

function containsIdentity(password: string, identity: PasswordOwnerIdentity): boolean {
  const candidate = normalizeForComparison(password);
  return identityFragments(identity).some((fragment) => candidate.includes(fragment));
}

function identityFragments(identity: PasswordOwnerIdentity): string[] {
  const localPhone = identity.phone?.replace(/^\+\d{3}/, '');
  return [
    identity.email,
    identity.email?.split('@')[0],
    identity.phone,
    localPhone,
    identity.firstName,
    identity.lastName,
  ]
    .filter((value): value is string => !!value)
    .map(normalizeForComparison)
    .filter((value) => value.length >= MIN_IDENTITY_FRAGMENT);
}

export function normalizeForComparison(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
