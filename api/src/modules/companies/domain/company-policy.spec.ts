import { companyRefusal, CompanyPolicy } from './company-policy';

const policy: CompanyPolicy = {
  maxDays: 7,
  maxDailyPrice: 50_000,
  categories: ['SUV'],
  monthlyBudget: 1_000_000,
};
const request = { days: 3, rentalAmount: 90_000, amount: 100_000, category: 'SUV' };
const spent = { company: 0, member: 0 };

describe('politique de réservation d’entreprise (WF-40)', () => {
  it('accepte une demande dans les règles et sans aucune règle', () => {
    expect(companyRefusal(policy, null, request, spent)).toBeNull();
    const open = { maxDays: null, maxDailyPrice: null, categories: [], monthlyBudget: null };
    expect(companyRefusal(open, null, request, { company: 9e8, member: 9e8 })).toBeNull();
  });

  it.each([
    [{ ...request, days: 8 }, 'MAX_DAYS'],
    [{ ...request, rentalAmount: 150_003 }, 'MAX_DAILY_PRICE'],
    [{ ...request, category: 'LUXURY' }, 'CATEGORY'],
    [{ ...request, category: null }, 'CATEGORY'],
  ])('refuse hors politique', (input, reason) => {
    expect(companyRefusal(policy, null, input, spent)).toBe(reason);
  });

  it('compte le budget du conducteur puis celui de l’entreprise', () => {
    expect(companyRefusal(policy, 150_000, request, { company: 0, member: 50_000 })).toBeNull();
    expect(companyRefusal(policy, 150_000, request, { company: 0, member: 50_001 })).toBe(
      'MEMBER_BUDGET',
    );
    expect(companyRefusal(policy, null, request, { company: 900_001, member: 0 })).toBe(
      'COMPANY_BUDGET',
    );
  });
});
