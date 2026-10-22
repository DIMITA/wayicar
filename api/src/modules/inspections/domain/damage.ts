import { InspectionZone } from './inspection-checklist';
import { InspectionRuleError } from './inspection-rule-error';
import { InspectionParty } from './inspection-signing';

const HOUR_MS = 3_600_000;

/** MFC-08E §4. Carburant, kilométrage et retard sont calculés par la comparaison (MFC-08D). */
export enum DamageType {
  ScratchDent = 'SCRATCH_DENT',
  Glass = 'GLASS',
  Interior = 'INTERIOR',
  TyresWheels = 'TYRES_WHEELS',
  MissingAccessory = 'MISSING_ACCESSORY',
  Cleaning = 'CLEANING',
  Other = 'OTHER',
}

export enum DamageSeverity {
  Minor = 'MINOR',
  Major = 'MAJOR',
  Critical = 'CRITICAL',
}

/** MFC-08E §7. */
export enum DamageStatus {
  Declared = 'DECLARED',
  ToAnalyse = 'TO_ANALYSE',
  Contested = 'CONTESTED',
  Validated = 'VALIDATED',
  Resolved = 'RESOLVED',
  Archived = 'ARCHIVED',
}

export interface DamageInput {
  phase: 'CHECK_IN' | 'CHECK_OUT';
  party: InspectionParty;
  type: DamageType;
  severity: DamageSeverity;
  zone: InspectionZone;
  mediaCount: number;
  estimatedAmount: number | null;
  /** Dommages déjà notés sur le même état des lieux. */
  existing: readonly { zone: InspectionZone; type: DamageType }[];
  maxAmount: number;
}

/**
 * Au départ, un dommage existant se note sans montant (« ne vous sera pas reproché au retour »).
 * Au retour, seul le propriétaire chiffre ; la réparation est réestimable après expertise.
 */
export function assertDamage(input: DamageInput): void {
  if (input.mediaCount < 1) throw new InspectionRuleError('DAMAGE_EVIDENCE_REQUIRED');
  if (input.existing.some((damage) => damage.zone === input.zone && damage.type === input.type)) {
    throw new InspectionRuleError('DAMAGE_DUPLICATE');
  }
  if (input.estimatedAmount === null) return;
  if (input.phase === 'CHECK_IN' || input.party !== InspectionParty.Owner) {
    throw new InspectionRuleError('DAMAGE_AMOUNT_NOT_ALLOWED');
  }
  assertAmount(input.estimatedAmount, input.maxAmount);
}

export function assertAmount(amount: number, maxAmount: number): void {
  if (!Number.isInteger(amount) || amount < 0 || amount > maxAmount) {
    throw new InspectionRuleError('DAMAGE_AMOUNT_INVALID', { max: maxAmount });
  }
}

/** Frais du retour présentés au locataire (écrans 26 et 27, D-056). */
export enum ClaimStatus {
  PendingResponse = 'PENDING_RESPONSE',
  Accepted = 'ACCEPTED',
  Contested = 'CONTESTED',
  /** Sans réponse dans le délai : la retenue s'applique. */
  Expired = 'EXPIRED',
}

export type ClaimResponse = 'ACCEPT' | 'CONTEST' | 'EXPIRE';

export const claimDeadline = (createdAt: Date, responseHours: number): Date =>
  new Date(createdAt.getTime() + responseHours * HOUR_MS);

export function respondToClaim(
  status: ClaimStatus,
  response: ClaimResponse,
  now: Date,
  deadline: Date,
): ClaimStatus {
  if (status !== ClaimStatus.PendingResponse) throw new InspectionRuleError('CLAIM_NOT_PENDING');
  const open = now.getTime() < deadline.getTime();
  if (response === 'EXPIRE') {
    if (open) throw new InspectionRuleError('CLAIM_RESPONSE_OPEN', { deadline });
    return ClaimStatus.Expired;
  }
  if (!open) throw new InspectionRuleError('CLAIM_RESPONSE_CLOSED', { deadline });
  return response === 'ACCEPT' ? ClaimStatus.Accepted : ClaimStatus.Contested;
}
