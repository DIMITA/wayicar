import { auditHash, auditInput, brokenLink, FIRST_HASH, objectOf } from './audit-chain';

const entry = (action: string) => ({ action, occurredAt: new Date(0), input: { b: 1, a: 2 } });

describe('chaîne d’audit (MFC-13E F15)', () => {
  const chain = () => {
    const first = { ...entry('A'), id: 1, previousHash: FIRST_HASH };
    const one = { ...first, hash: auditHash(first) };
    const second = { ...entry('B'), id: 2, previousHash: one.hash };
    return [one, { ...second, hash: auditHash(second) }];
  };

  it('ne dépend pas de l’ordre des champs', () => {
    const base = { ...entry('A'), previousHash: FIRST_HASH };
    expect(auditHash(base)).toBe(auditHash({ ...base, input: { a: 2, b: 1 } }));
  });

  it('détecte une ligne modifiée ou retirée', () => {
    expect(brokenLink(chain())).toBeNull();
    const [one, two] = chain();
    expect(brokenLink([{ ...one, action: 'X' }, two])).toBe(1);
    expect(brokenLink([two], one.previousHash)).toBe(2);
  });
});

describe('données inscrites', () => {
  it('masque secrets et coordonnées, à toute profondeur, et coupe les textes longs', () => {
    expect(
      auditInput({
        password: 'x',
        user: { phone: '+2290197123456', code: '123456' },
        message: 'a'.repeat(600),
        amount: 5,
        list: [{ token: 't' }],
      }),
    ).toEqual({
      password: '***',
      user: { phone: '***', code: '***' },
      message: `${'a'.repeat(500)}…`,
      amount: 5,
      list: [{ token: '***' }],
    });
  });

  it('retrouve l’objet concerné', () => {
    expect(objectOf({ id: 'u1', mediaId: 'm' })).toBe('u1');
    expect(objectOf({ key: 'payments.x' })).toBe('payments.x');
    expect(objectOf({})).toBeNull();
  });
});
