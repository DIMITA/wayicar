import { createHash } from 'node:crypto';
import { normalizePhone } from '../../../common/phone/phone-number';
import { normalizeIban } from './bank-account';
import { PaymentRuleError } from './payment-rule-error';

/** Carte saisie dans la fenêtre du prestataire : aucune donnée de carte ne passe par Wayicar. */
export const CARD_OPERATOR = 'CARD';
/** Virement sur un compte bancaire : versements et retraits seulement. */
export const BANK_OPERATOR = 'BANK';

export interface PayerInput {
  operator: string;
  /** Absent : numéro du compte, confirmé par le payeur (WF-13). */
  phone?: string | null;
}

export interface Payer {
  operator: string;
  /** E.164, IBAN pour un virement, vide pour une carte. Jamais en clair ni journalisé (RG-PAY-06). */
  phone: string;
  /** Titulaire du compte à créditer. */
  holderName?: string;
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
  if (operator === BANK_OPERATOR) {
    const iban = input.phone ? normalizeIban(input.phone) : null;
    if (!iban) throw new PaymentRuleError('BANK_ACCOUNT_INVALID');
    return { operator, phone: iban };
  }
  const phone = raw ? normalizePhone(raw, allowed.countries) : null;
  if (operator === CARD_OPERATOR) return { operator, phone: phone ?? '' };
  if (!phone) throw new PaymentRuleError('PAYER_PHONE_INVALID');
  return { operator, phone };
}

/**
 * Empreinte courte des coordonnées : le code SMS qui autorise un changement n'est valable que pour
 * ces coordonnées-là (un code obtenu pour un numéro ne valide pas un autre numéro).
 */
export function payerFingerprint(payer: Payer): string {
  return createHash('sha256').update(`${payer.operator}|${payer.phone}`).digest('hex').slice(0, 32);
}

const OPERATOR_LABELS: Record<string, string> = {
  MTN: 'MTN Mobile Money',
  MOOV: 'Moov Money',
  WAVE: 'Wave',
  ORANGE: 'Orange Money',
  [CARD_OPERATOR]: 'Carte bancaire',
  [BANK_OPERATOR]: 'Virement bancaire',
};

const METHODS: Record<string, string> = {
  WALLET: 'WALLET',
  COMPANY: 'COMPANY',
  [CARD_OPERATOR]: 'CARD',
  [BANK_OPERATOR]: 'BANK_TRANSFER',
};

/** Moyen de paiement inscrit sur les transactions et les reçus. */
export const methodOf = (operator: string | null | undefined): string =>
  METHODS[operator ?? ''] ?? 'MOBILE_MONEY';

/** Opérateurs configurés (payments.mobileMoneyOperators), dans l'ordre du paramètre. */
export function operatorChoices(codes: readonly string[]): { code: string; label: string }[] {
  return codes.map((code) => ({ code, label: OPERATOR_LABELS[code] ?? code }));
}
