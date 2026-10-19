import { loadCommonPasswords } from './common-passwords';
import { checkPassword as check, PasswordOwnerIdentity } from './password-policy';

const identity = {
  email: 'awa.kone@exemple.com',
  phone: '+2290197123456',
  firstName: 'Awa',
  lastName: 'Koné',
};

const commonPasswords = loadCommonPasswords();
const checkPassword = (password: string, owner: PasswordOwnerIdentity, minLength: number) =>
  check(password, owner, minLength, commonPasswords);

describe('checkPassword', () => {
  it('accepte une phrase de passe robuste', () => {
    expect(checkPassword('soleil levant sur Cotonou', identity, 10)).toEqual([]);
  });

  it('exige la longueur minimale configurée', () => {
    expect(checkPassword('Court1!', identity, 10)).toContain('MIN_LENGTH');
  });

  it('rejette un mot de passe courant', () => {
    expect(checkPassword('password123', identity, 10)).toContain('COMMON');
  });

  it("rejette un mot de passe égal à l'e-mail", () => {
    expect(checkPassword('awa.kone@exemple.com', identity, 10)).toContain('CONTAINS_IDENTITY');
  });

  it('rejette un mot de passe contenant le téléphone', () => {
    expect(checkPassword('x0197123456x', identity, 10)).toContain('CONTAINS_IDENTITY');
  });

  it('rejette un mot de passe contenant le nom, sans tenir compte des accents ni de la casse', () => {
    expect(checkPassword('KONE-motdepasse-2026', identity, 10)).toContain('CONTAINS_IDENTITY');
  });

  it('ignore les noms trop courts pour être significatifs', () => {
    const shortName = { ...identity, firstName: 'Al', lastName: 'Bo' };
    expect(checkPassword('albatros des savanes', shortName, 10)).toEqual([]);
  });

  it.each(['1q2w3e4r5t', 'qazwsxedcrfv', 'Manchester', 'motdepasse123'])(
    'rejette %s, présent dans la liste des mots de passe courants',
    (password) => {
      expect(checkPassword(password, identity, 10)).toContain('COMMON');
    },
  );

  it('utilise uniquement la liste fournie', () => {
    expect(
      check('phrase tout à fait banale', identity, 10, new Set(['phrase tout a fait banale'])),
    ).toEqual(['COMMON']);
  });
});
