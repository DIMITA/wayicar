/** Qualité sous laquelle un utilisateur accède à un contrat. */
export enum ContractAccess {
  Renter = 'RENTER',
  Owner = 'OWNER',
  Support = 'SUPPORT',
  Admin = 'ADMIN',
}

export enum ContractPermission {
  Sign = 'SIGN',
  Refuse = 'REFUSE',
  /** Renvoyer une invitation (MFC-07B §11). */
  Resend = 'RESEND',
  Regenerate = 'REGENERATE',
  Cancel = 'CANCEL',
  CreateAmendment = 'CREATE_AMENDMENT',
  ExportProof = 'EXPORT_PROOF',
}

export enum ProofLevel {
  Simplified = 'SIMPLIFIED',
  Detailed = 'DETAILED',
}

const A = ContractAccess;
const PERMISSIONS: Record<ContractPermission, ContractAccess[]> = {
  [ContractPermission.Sign]: [A.Renter, A.Owner],
  [ContractPermission.Refuse]: [A.Renter, A.Owner],
  [ContractPermission.Resend]: [A.Support, A.Admin],
  [ContractPermission.Regenerate]: [A.Admin],
  [ContractPermission.Cancel]: [A.Admin],
  [ContractPermission.CreateAmendment]: [A.Admin],
  [ContractPermission.ExportProof]: [A.Admin],
};

/**
 * Parties d'abord : un membre du staff partie à la location agit comme partie. Un tiers n'a aucun
 * accès (MFC-07E §6, RG « aucun accès aux contrats d'un tiers »).
 */
export function accessOf(
  user: { id: string; roles: readonly string[] },
  parties: { renterId: string; ownerId: string },
): ContractAccess | null {
  if (user.id === parties.renterId) return A.Renter;
  if (user.id === parties.ownerId) return A.Owner;
  if (user.roles.includes('ADMIN')) return A.Admin;
  if (user.roles.includes('SUPPORT')) return A.Support;
  return null;
}

export const isAllowed = (access: ContractAccess, permission: ContractPermission) =>
  PERMISSIONS[permission].includes(access);

export const isStaffAccess = (access: ContractAccess) => access === A.Support || access === A.Admin;

/** Preuves OTP, IP et journaux techniques réservés à l'administration (MFC-07G RM-05). */
export const proofLevel = (access: ContractAccess) =>
  access === A.Admin ? ProofLevel.Detailed : ProofLevel.Simplified;
