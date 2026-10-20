import { normalizePhone } from '../../../common/phone/phone-number';
import { PaymentRuleError } from './payment-rule-error';

export interface PayerInput {
  operator: string;
  /** Absent : numéro du compte, confirmé par le payeur (WF-13). */
  phone?: string | null;
}

export interface Payer {
  operator: string;
  /** E.164. Jamais stocké en clair ni journalisé (RG-PAY-06). */
  phone: string;
}

export function resolvePayer(
  input: PayerInput,
  accountPhone: string | null,
  allowed: { operators: readonly string[]; countries: readonly string[] },
): Payer {
  const operator = input.operator.trim().toUpperCase();
  if (!allowed.operators.includes(operator)) {
    throw new PaymentRuleError('PAYMENT_OPERATOR_UNSUPPORTED', { operators: allowed.operators });
  }
  const raw = input.phone ?? accountPhone;
  const phone = raw ? normalizePhone(raw, allowed.countries) : null;
  if (!phone) throw new PaymentRuleError('PAYER_PHONE_INVALID');
  return { operator, phone };
}
