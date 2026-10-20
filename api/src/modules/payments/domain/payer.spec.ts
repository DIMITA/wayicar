import { resolvePayer } from './payer';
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

  it('exige un numéro si le compte n’en a pas', () => {
    expect(ruleCode(() => resolvePayer({ operator: 'MTN' }, null, allowed))).toBe(
      'PAYER_PHONE_INVALID',
    );
  });
});
