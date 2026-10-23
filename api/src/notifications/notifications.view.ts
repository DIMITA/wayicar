import { DeliveryStatus } from './domain/delivery';
import { maskEmail, maskPhone } from '../common/masking/mask';
import { NotificationChannel as Ch } from './domain/notification-catalog';
import { isExpired } from './domain/inbox';
import { InboxNotification } from './entities/inbox-notification.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';

export function inboxView(notification: InboxNotification, now: Date) {
  return {
    id: notification.id,
    category: notification.category,
    priority: notification.priority,
    title: notification.title,
    body: notification.body,
    link: notification.linkType ? { type: notification.linkType, id: notification.linkId } : null,
    status: isExpired(notification, now) ? 'EXPIRED' : notification.status,
    read: !!notification.readAt,
    readAt: notification.readAt,
    archivedAt: notification.archivedAt,
    createdAt: notification.createdAt,
  };
}

export const maskDestination = (delivery: NotificationDelivery) => {
  if (!delivery.destination) return null;
  return delivery.channel === Ch.Sms
    ? maskPhone(delivery.destination)
    : maskEmail(delivery.destination);
};

export function deliveryView(delivery: NotificationDelivery) {
  return {
    id: delivery.id,
    channel: delivery.channel,
    destination: maskDestination(delivery),
    status: delivery.status,
    attempts: delivery.attempts,
    nextAttemptAt: delivery.status === DeliveryStatus.Pending ? delivery.nextAttemptAt : null,
    errorCode: delivery.lastErrorCode,
    errorMessage: delivery.lastErrorMessage,
    providerMessageId: delivery.providerMessageId,
    fallbackOf: delivery.fallbackOf,
    createdAt: delivery.createdAt,
    sentAt: delivery.sentAt,
    deliveredAt: delivery.deliveredAt,
    readAt: delivery.readAt,
    failedAt: delivery.failedAt,
  };
}
