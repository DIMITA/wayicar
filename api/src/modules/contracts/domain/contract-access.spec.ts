import { UserRole } from '../../users/entities/user.entity';
import {
  accessOf,
  ContractAccess,
  ContractPermission,
  isAllowed,
  ProofLevel,
  proofLevel,
} from './contract-access';
import { integrityOf, sha256Hex } from './contract-integrity';

const doc = { renterId: 'renter', ownerId: 'owner' };
const user = (id: string, ...roles: UserRole[]) => ({ id, roles });

describe('Droits d’accès aux contrats (MFC-07 §7, MFC-07B §11, MFC-07E §6, MFC-07G §10)', () => {
  it('les parties accèdent à leur contrat, le staff à tous, un tiers à aucun', () => {
    expect(accessOf(user('renter', UserRole.Driver), doc)).toBe(ContractAccess.Renter);
    expect(accessOf(user('owner', UserRole.Owner), doc)).toBe(ContractAccess.Owner);
    expect(accessOf(user('s', UserRole.Support), doc)).toBe(ContractAccess.Support);
    expect(accessOf(user('a', UserRole.Admin), doc)).toBe(ContractAccess.Admin);
    expect(accessOf(user('x', UserRole.Driver, UserRole.Owner), doc)).toBeNull();
  });

  it('un administrateur partie au contrat y agit comme partie', () => {
    expect(accessOf(user('owner', UserRole.Admin), doc)).toBe(ContractAccess.Owner);
  });

  it.each([
    [ContractPermission.Sign, [ContractAccess.Renter, ContractAccess.Owner]],
    [ContractPermission.Refuse, [ContractAccess.Renter, ContractAccess.Owner]],
    [ContractPermission.Resend, [ContractAccess.Support, ContractAccess.Admin]],
    [ContractPermission.Regenerate, [ContractAccess.Admin]],
    [ContractPermission.Cancel, [ContractAccess.Admin]],
    [ContractPermission.CreateAmendment, [ContractAccess.Admin]],
    [ContractPermission.ExportProof, [ContractAccess.Admin]],
  ])('%s réservé à %j', (permission, allowed) => {
    for (const access of Object.values(ContractAccess)) {
      expect(isAllowed(access, permission)).toBe(allowed.includes(access));
    }
  });

  it('dossier de preuve : version simplifiée pour les parties et le support (MFC-07G §10, RM-05)', () => {
    expect(proofLevel(ContractAccess.Renter)).toBe(ProofLevel.Simplified);
    expect(proofLevel(ContractAccess.Owner)).toBe(ProofLevel.Simplified);
    expect(proofLevel(ContractAccess.Support)).toBe(ProofLevel.Simplified);
    expect(proofLevel(ContractAccess.Admin)).toBe(ProofLevel.Detailed);
  });
});

describe('Intégrité (MFC-07G RM-04, CA-02)', () => {
  it('empreinte SHA-256 hexadécimale', () => {
    expect(sha256Hex(Buffer.from('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('compare l’empreinte recalculée à l’empreinte archivée', () => {
    const content = Buffer.from('contrat');
    expect(integrityOf(sha256Hex(content), content)).toBe('VALID');
    expect(integrityOf(sha256Hex(content), Buffer.from('contrat modifié'))).toBe('ANOMALY');
  });
});
