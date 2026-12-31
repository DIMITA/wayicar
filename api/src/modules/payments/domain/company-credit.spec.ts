import { companyChargeRefusal, invoiceState } from './company-credit';

const OPEN = { active: true, creditLimit: 1_000_000, outstanding: 200_000, overdue: false };

describe('Facture à échéance des entreprises (D-105)', () => {
  it('accepte une location dans la limite de crédit, limite comprise', () => {
    expect(companyChargeRefusal(OPEN, 800_000)).toBeNull();
    expect(companyChargeRefusal(OPEN, 800_001)).toBe('COMPANY_CREDIT_LIMIT');
  });

  it('refuse une entreprise suspendue, sans crédit ou en retard', () => {
    expect(companyChargeRefusal({ ...OPEN, active: false }, 1)).toBe('COMPANY_BILLING_OFF');
    expect(companyChargeRefusal({ ...OPEN, creditLimit: 0 }, 1)).toBe('COMPANY_BILLING_OFF');
    expect(companyChargeRefusal({ ...OPEN, overdue: true }, 1)).toBe('COMPANY_INVOICE_OVERDUE');
  });

  it('une facture est en retard après son échéance, jamais une fois payée', () => {
    const dueAt = new Date('2026-03-01T00:00:00Z');
    const at = (iso: string, paidAt: Date | null = null) =>
      invoiceState({ dueAt, paidAt }, new Date(iso));
    expect(at('2026-02-28T00:00:00Z')).toBe('ISSUED');
    expect(at('2026-03-01T00:00:01Z')).toBe('OVERDUE');
    expect(at('2026-04-01T00:00:00Z', dueAt)).toBe('PAID');
  });
});
