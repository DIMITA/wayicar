import { operatorChoices, payerFingerprint, resolvePayer } from './payer';
import { ruleCode } from './rule-code.spec-helper';

const allowed = { operators: ['MTN', 'MOOV'], countries: ['BJ', 'SN'] };

describe('resolvePayer : numéro Mobile Money du payeur (WF-13 « saisir ou confirmer le numéro »)', () => {
  it('confirme le numéro du compte par défaut', () => {
    expect(resolvePayer({ operator: 'MTN' }, '+2290190000001', allowed)).toEqual({
      operator: 'MTN',
      phone: '+2290190000001',
    });
  });

  it('normalise un autre numéro saisi en E.164', () => {
    expect(resolvePayer({ operator: 'moov', phone: '+229 01 97 00 00 02' }, null, allowed)).toEqual(
      {
        operator: 'MOOV',
        phone: '+2290197000002',
      },
    );
  });

  it('refuse un opérateur non proposé', () => {
    expect(ruleCode(() => resolvePayer({ operator: 'WAVE' }, '+2290190000001', allowed))).toBe(
      'PAYMENT_OPERATOR_UNSUPPORTED',
    );
  });

  it('refuse un numéro invalide ou hors des pays autorisés', () => {
    expect(
      ruleCode(() => resolvePayer({ operator: 'MTN', phone: '0190000001' }, null, allowed)),
    ).toBe('PAYER_PHONE_INVALID');
    expect(
      ruleCode(() => resolvePayer({ operator: 'MTN', phone: '+33612345678' }, null, allowed)),
    ).toBe('PAYER_PHONE_INVALID');
  });

  it('carte : aucun numéro exigé', () => {
    const operators = [...allowed.operators, 'CARD'];
    expect(resolvePayer({ operator: 'CARD' }, null, { ...allowed, operators })).toEqual({
      operator: 'CARD',
      phone: '',
    });
  });

  it('virement : un IBAN valide, jamais le numéro du compte', () => {
    const rules = { ...allowed, operators: ['BANK'] };
    const phone = 'FR76 3000 6000 0112 3456 7890 189';
    expect(resolvePayer({ operator: 'BANK', phone }, null, rules).phone).toBe(
      'FR7630006000011234567890189',
    );
    expect(ruleCode(() => resolvePayer({ operator: 'BANK' }, '+2290190000001', rules))).toBe(
      'BANK_ACCOUNT_INVALID',
    );
  });

  it('exige un numéro si le compte n’en a pas', () => {
    expect(ruleCode(() => resolvePayer({ operator: 'MTN' }, null, allowed))).toBe(
      'PAYER_PHONE_INVALID',
    );
  });
});

describe('payerFingerprint : objet du code SMS de changement des coordonnées de versement', () => {
  const payer = { operator: 'MTN', phone: '+2290197000002' };

  it('stable pour les mêmes coordonnées, sans laisser lire le numéro', () => {
    expect(payerFingerprint(payer)).toBe(payerFingerprint({ ...payer }));
    expect(payerFingerprint(payer)).toMatch(/^[0-9a-f]{32}$/);
    expect(payerFingerprint(payer)).not.toContain('0197000002');
  });

  it('différente pour un autre numéro ou un autre opérateur', () => {
    expect(payerFingerprint({ ...payer, phone: '+2290197000099' })).not.toBe(
      payerFingerprint(payer),
    );
    expect(payerFingerprint({ ...payer, operator: 'MOOV' })).not.toBe(payerFingerprint(payer));
  });
});

describe('operatorChoices : opérateurs proposés à l’app, avec leur libellé', () => {
  it('libellé connu, ou le code à défaut', () => {
    expect(operatorChoices(['MTN', 'MOOV', 'WAVE', 'NOUVEAU'])).toEqual([
      { code: 'MTN', label: 'MTN Mobile Money' },
      { code: 'MOOV', label: 'Moov Money' },
      { code: 'WAVE', label: 'Wave' },
      { code: 'NOUVEAU', label: 'NOUVEAU' },
    ]);
  });
});
