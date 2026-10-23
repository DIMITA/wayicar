import { createHash } from 'node:crypto';
import { NotificationRuleError } from './notification-rule-error';

/** MFC-09E §4. Marketing et transactionnel relèvent de la phase 2 (§15). */
export enum CampaignType {
  Administrative = 'ADMINISTRATIVE',
  Security = 'SECURITY',
}

/** MFC-09E §8. */
export enum CampaignStatus {
  Draft = 'DRAFT',
  PendingApproval = 'PENDING_APPROVAL',
  Scheduled = 'SCHEDULED',
  Running = 'RUNNING',
  Suspended = 'SUSPENDED',
  Completed = 'COMPLETED',
  Cancelled = 'CANCELLED',
}

/** Segmentation simple du MVP (§5, §15). */
export interface CampaignSegment {
  roles?: string[];
  cities?: string[];
  kycStatuses?: string[];
}

const S = CampaignStatus;

const invalid = (status: CampaignStatus) =>
  new NotificationRuleError('CAMPAIGN_STATUS_INVALID', { status });

function requireStatus(status: CampaignStatus, ...allowed: CampaignStatus[]): void {
  if (!allowed.includes(status)) throw invalid(status);
}

/** Validation obligatoire au-delà du seuil de destinataires (RM-03). */
export function submit(status: CampaignStatus, recipients: number, threshold: number) {
  requireStatus(status, S.Draft);
  if (recipients === 0) throw new NotificationRuleError('CAMPAIGN_SEGMENT_EMPTY');
  return recipients > threshold ? S.PendingApproval : S.Scheduled;
}

export function approve(
  campaign: { status: CampaignStatus; authorId: string },
  approverId: string,
): CampaignStatus {
  requireStatus(campaign.status, S.PendingApproval);
  if (campaign.authorId === approverId) throw new NotificationRuleError('CAMPAIGN_SELF_APPROVAL');
  return S.Scheduled;
}

export function start(status: CampaignStatus): CampaignStatus {
  requireStatus(status, S.Scheduled);
  return S.Running;
}

export function suspend(status: CampaignStatus): CampaignStatus {
  requireStatus(status, S.Scheduled, S.Running);
  return S.Suspended;
}

export function resume(campaign: { status: CampaignStatus; startedAt: Date | null }) {
  requireStatus(campaign.status, S.Suspended);
  return campaign.startedAt ? S.Running : S.Scheduled;
}

export function complete(status: CampaignStatus): CampaignStatus {
  requireStatus(status, S.Running);
  return S.Completed;
}

/** Annulation avant ou pendant la diffusion (RM-07, §8 « non envoyée ou arrêtée »). */
export function cancel(status: CampaignStatus): CampaignStatus {
  if (status === S.Completed || status === S.Cancelled) throw invalid(status);
  return S.Cancelled;
}

export function assertEditable(status: CampaignStatus): void {
  requireStatus(status, S.Draft);
}

const PLACEHOLDER = /\{(\w+)\}/g;
const CAMPAIGN_PLACEHOLDERS = ['firstName'];

export const placeholdersOf = (text: string) =>
  [...text.matchAll(PLACEHOLDER)].map((match) => match[1]);

/** Variables connues et accolades appariées : sinon le texte partirait cassé. */
export function assertPlaceholders(
  texts: string[],
  allowed: readonly string[],
  code = 'CAMPAIGN_TEMPLATE_INCOMPLETE',
): void {
  for (const text of texts) {
    const unknown = placeholdersOf(text).filter((name) => !allowed.includes(name));
    const stray = /[{}]/.test(text.replace(PLACEHOLDER, ''));
    if (unknown.length > 0 || stray) {
      throw new NotificationRuleError(code, { unknown, allowed });
    }
  }
}

export function assertCampaignContent(title: string, body: string): void {
  if (!title.trim() || !body.trim())
    throw new NotificationRuleError('CAMPAIGN_TEMPLATE_INCOMPLETE');
  assertPlaceholders([title, body], CAMPAIGN_PLACEHOLDERS);
}

const sorted = (values: string[] | undefined) => [...(values ?? [])].sort();

/** Même type, même texte et même segment : candidat au double envoi (CMP-006). */
export function fingerprintOf(
  type: string,
  title: string,
  body: string,
  segment: CampaignSegment,
): string {
  const canonical = JSON.stringify([
    type,
    title.trim().toLowerCase(),
    body.trim().toLowerCase(),
    sorted(segment.roles),
    sorted(segment.cities?.map((city) => city.toLowerCase())),
    sorted(segment.kycStatuses),
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}
