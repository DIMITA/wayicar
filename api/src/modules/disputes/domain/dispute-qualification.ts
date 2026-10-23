import { DisputeRuleError } from './dispute-rule-error';

/** Catégories de MFC-11A §4, configurables (`disputes.categories`). */
export enum DisputeCategory {
  Damage = 'DAMAGE',
  LateReturn = 'LATE_RETURN',
  /** Annulation ou non-présentation. */
  NoShow = 'NO_SHOW',
  /** Paiement ou caution. */
  Payment = 'PAYMENT',
  /** Fraude ou usurpation. */
  Fraud = 'FRAUD',
  /** Non-conformité du véhicule. */
  NotAsDescribed = 'NOT_AS_DESCRIBED',
  /** Comportement inapproprié. */
  Behaviour = 'BEHAVIOUR',
  Other = 'OTHER',
}

export enum Severity {
  Low = 'LOW',
  Medium = 'MEDIUM',
  High = 'HIGH',
  Critical = 'CRITICAL',
}

export enum Priority {
  Low = 'LOW',
  Normal = 'NORMAL',
  High = 'HIGH',
  Urgent = 'URGENT',
}

export interface CategoryRule {
  severity: Severity;
  /** false : la qualification attend l'équipe (statut TO_QUALIFY). */
  autoQualify: boolean;
}

export interface QualificationSettings {
  categories: Partial<Record<string, CategoryRule>>;
  /** Montant réclamé à partir duquel la gravité monte (FCFA). */
  amountThresholds: { medium: number; high: number; critical: number };
}

export interface Qualification {
  severity: Severity;
  priority: Priority;
  autoQualified: boolean;
}

const SEVERITIES = [Severity.Low, Severity.Medium, Severity.High, Severity.Critical];
const PRIORITIES = [Priority.Low, Priority.Normal, Priority.High, Priority.Urgent];

export function assertCategory(category: string, settings: QualificationSettings): CategoryRule {
  const rule = settings.categories[category];
  if (!rule) throw new DisputeRuleError('DISPUTE_CATEGORY_UNKNOWN', { category });
  return rule;
}

function severityOfAmount(
  amount: number | null,
  thresholds: QualificationSettings['amountThresholds'],
): Severity {
  if (amount === null) return Severity.Low;
  if (amount >= thresholds.critical) return Severity.Critical;
  if (amount >= thresholds.high) return Severity.High;
  if (amount >= thresholds.medium) return Severity.Medium;
  return Severity.Low;
}

const higher = (a: Severity, b: Severity) =>
  SEVERITIES.indexOf(a) >= SEVERITIES.indexOf(b) ? a : b;

/** La gravité donne la priorité ; un montant au-delà de la caution (reste à recouvrer) la relève. */
export function priorityOf(severity: Severity, exceedsDeposit: boolean): Priority {
  const index = SEVERITIES.indexOf(severity) + (exceedsDeposit ? 1 : 0);
  return PRIORITIES[Math.min(index, PRIORITIES.length - 1)];
}

export function autoQualify(
  input: { category: string; claimedAmount: number | null; depositAmount: number },
  settings: QualificationSettings,
): Qualification {
  const rule = assertCategory(input.category, settings);
  const severity = higher(
    rule.severity,
    severityOfAmount(input.claimedAmount, settings.amountThresholds),
  );
  const exceedsDeposit = input.claimedAmount !== null && input.claimedAmount > input.depositAmount;
  return {
    severity,
    priority: priorityOf(severity, exceedsDeposit),
    autoQualified: rule.autoQualify,
  };
}

export function slaDueAt(from: Date, priority: Priority, slaHours: Record<Priority, number>): Date {
  return new Date(from.getTime() + slaHours[priority] * 3_600_000);
}

export function assertDescription(description: string, limits: { min: number; max: number }): void {
  const length = description.trim().length;
  if (length < limits.min)
    throw new DisputeRuleError('DISPUTE_DESCRIPTION_REQUIRED', { min: limits.min });
  if (length > limits.max)
    throw new DisputeRuleError('DISPUTE_DESCRIPTION_TOO_LONG', { max: limits.max });
}

export function assertAmount(amount: number, max: number): void {
  if (!Number.isInteger(amount) || amount < 0) throw new DisputeRuleError('DISPUTE_AMOUNT_INVALID');
  if (amount > max) throw new DisputeRuleError('DISPUTE_AMOUNT_TOO_HIGH', { max });
}

export function assertClaim(amount: number | null, max: number): void {
  if (amount !== null) assertAmount(amount, max);
}
