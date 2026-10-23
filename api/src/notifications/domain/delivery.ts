import { DeliveryFailure, FailureKind } from '../../messaging/delivery-failure';

/** MFC-09C §7 et MFC-09F §7. */
export enum DeliveryStatus {
  Pending = 'PENDING',
  Sent = 'SENT',
  Delivered = 'DELIVERED',
  Read = 'READ',
  Failed = 'FAILED',
  Expired = 'EXPIRED',
}

export interface RetryPolicy {
  maxAttempts: number;
  retryDelaysSeconds: number[];
  quotaRetryDelaySeconds: number;
}

/** Prochaine tentative après `attempts` essais, ou null : l'envoi est en échec définitif. */
export function nextAttemptAt(
  attempts: number,
  kind: FailureKind,
  now: Date,
  policy: RetryPolicy,
): Date | null {
  if (kind === FailureKind.Permanent || attempts >= policy.maxAttempts) return null;
  const delays = policy.retryDelaysSeconds;
  const seconds =
    kind === FailureKind.Quota
      ? policy.quotaRetryDelaySeconds
      : delays[Math.min(attempts - 1, delays.length - 1)];
  return new Date(now.getTime() + seconds * 1000);
}

export interface ClassifiedFailure {
  code: string;
  kind: FailureKind;
  message: string;
}

export function classifyFailure(error: unknown): ClassifiedFailure {
  if (error instanceof DeliveryFailure) {
    return { code: error.code, kind: error.kind, message: error.message };
  }
  return {
    code: 'PROVIDER_UNAVAILABLE',
    kind: FailureKind.Transient,
    message: error instanceof Error ? error.message : String(error),
  };
}

const RANK: Partial<Record<DeliveryStatus, number>> = {
  [DeliveryStatus.Sent]: 1,
  [DeliveryStatus.Delivered]: 2,
  [DeliveryStatus.Read]: 3,
};

/** Nouveau statut après un accusé, ou null s'il ferait reculer l'envoi. */
export function advanceStatus(
  current: DeliveryStatus,
  next: DeliveryStatus,
): DeliveryStatus | null {
  if (next === DeliveryStatus.Failed) return current === DeliveryStatus.Sent ? next : null;
  const from = RANK[current] ?? (current === DeliveryStatus.Failed ? 1 : 0);
  return (RANK[next] ?? 0) > from ? next : null;
}

const RECEIPTS: Record<string, DeliveryStatus> = {
  sent: DeliveryStatus.Sent,
  delivered: DeliveryStatus.Delivered,
  read: DeliveryStatus.Read,
  opened: DeliveryStatus.Read,
  failed: DeliveryStatus.Failed,
  undelivered: DeliveryStatus.Failed,
  bounced: DeliveryStatus.Failed,
  rejected: DeliveryStatus.Failed,
};

/** Statut d'un accusé fournisseur, ou null pour un code inconnu (MFC-09F §8). */
export const receiptStatusOf = (code: string): DeliveryStatus | null =>
  RECEIPTS[code.toLowerCase()] ?? null;

/** Texte tenant dans `max` caractères, coupé sur un mot quand c'est possible. */
export function fitText(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  const head = space > max / 2 ? cut.slice(0, space) : cut;
  return `${head.replace(/[\s,;:.]+$/, '')}…`;
}
