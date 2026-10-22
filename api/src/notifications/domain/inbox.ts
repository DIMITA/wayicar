import { assertPlaceholders, placeholdersOf } from './campaign';
import { NotificationPriority } from './notification-catalog';
import { NotificationRuleError } from './notification-rule-error';

/** MFC-09D §7 ; « Expirée » se déduit de la date de fin de conservation. */
export enum InboxStatus {
  Unread = 'UNREAD',
  Read = 'READ',
  Archived = 'ARCHIVED',
  Deleted = 'DELETED',
}

/** Une notification critique reste visible jusqu'à son acquittement (lecture). */
export function assertCanHide(notification: {
  priority: NotificationPriority;
  readAt: Date | null;
}): void {
  if (notification.priority === NotificationPriority.Critical && !notification.readAt) {
    throw new NotificationRuleError('NOTIFICATION_CRITICAL_UNACKNOWLEDGED');
  }
}

export const isExpired = (notification: { expiresAt: Date }, now: Date) =>
  notification.expiresAt.getTime() <= now.getTime();

/** Nouvelle version d'un modèle : non vide, et seulement les variables fournies par l'événement. */
export function assertTemplateVersion(
  base: { subject: string; body: string },
  subject: string,
  body: string,
): void {
  if (!subject.trim() || !body.trim()) throw new NotificationRuleError('TEMPLATE_INCOMPLETE');
  const allowed = [...new Set(['firstName', ...placeholdersOf(base.subject + base.body)])];
  assertPlaceholders([subject, body], allowed, 'TEMPLATE_INCOMPLETE');
}
