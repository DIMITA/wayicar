import { loadCommonPasswords } from './common-passwords';

describe('loadCommonPasswords', () => {
  const passwords = loadCommonPasswords();

  it('charge plusieurs milliers de mots de passe courants', () => {
    expect(passwords.size).toBeGreaterThan(15_000);
  });

  it('ignore les lignes de commentaire', () => {
    expect([...passwords].some((entry) => entry.startsWith('#'))).toBe(false);
  });

  it('contient les entrées locales', () => {
    expect(passwords.has('motdepasse123')).toBe(true);
  });
});
