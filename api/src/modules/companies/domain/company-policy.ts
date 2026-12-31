/** Règles fixées par l'entreprise. Une valeur absente ne limite rien. */
export interface CompanyPolicy {
  maxDays: number | null;
  maxDailyPrice: number | null;
  /** Catégories de véhicules permises ; vide : toutes. */
  categories: string[];
  monthlyBudget: number | null;
}

export const OPEN_POLICY: CompanyPolicy = {
  maxDays: null,
  maxDailyPrice: null,
  categories: [],
  monthlyBudget: null,
};

export type CompanyRefusal =
  'MAX_DAYS' | 'MAX_DAILY_PRICE' | 'CATEGORY' | 'MEMBER_BUDGET' | 'COMPANY_BUDGET';

export interface CompanyRequest {
  days: number;
  rentalAmount: number;
  /** Dépense comptée au budget : hors caution, qui est rendue. */
  amount: number;
  category: string | null;
}

const exceeds = (value: number, limit: number | null) => limit !== null && value > limit;

export function companyRefusal(
  policy: CompanyPolicy,
  memberBudget: number | null,
  request: CompanyRequest,
  spent: { company: number; member: number },
): CompanyRefusal | null {
  if (exceeds(request.days, policy.maxDays)) return 'MAX_DAYS';
  if (exceeds(request.rentalAmount / request.days, policy.maxDailyPrice)) return 'MAX_DAILY_PRICE';
  if (policy.categories.length && !policy.categories.includes(request.category ?? '')) {
    return 'CATEGORY';
  }
  if (exceeds(spent.member + request.amount, memberBudget)) return 'MEMBER_BUDGET';
  if (exceeds(spent.company + request.amount, policy.monthlyBudget)) return 'COMPANY_BUDGET';
  return null;
}
