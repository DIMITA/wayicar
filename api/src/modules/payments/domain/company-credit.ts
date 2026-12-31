export type CompanyChargeRefusal =
  'COMPANY_BILLING_OFF' | 'COMPANY_INVOICE_OVERDUE' | 'COMPANY_CREDIT_LIMIT';
export type CompanyInvoiceState = 'ISSUED' | 'OVERDUE' | 'PAID';

export interface CompanyCredit {
  active: boolean;
  /** 0 : l'entreprise n'a pas la facture à échéance. */
  creditLimit: number;
  /** Tout ce que l'entreprise doit encore, facturé ou non, cautions comprises. */
  outstanding: number;
  overdue: boolean;
}

export function companyChargeRefusal(
  { active, creditLimit, outstanding, overdue }: CompanyCredit,
  amount: number,
): CompanyChargeRefusal | null {
  if (!active || creditLimit === 0) return 'COMPANY_BILLING_OFF';
  if (overdue) return 'COMPANY_INVOICE_OVERDUE';
  return outstanding + amount > creditLimit ? 'COMPANY_CREDIT_LIMIT' : null;
}

export function invoiceState(
  { dueAt, paidAt }: { dueAt: Date; paidAt: Date | null },
  now: Date,
): CompanyInvoiceState {
  if (paidAt) return 'PAID';
  return now > dueAt ? 'OVERDUE' : 'ISSUED';
}
