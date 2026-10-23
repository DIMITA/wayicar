import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type NotificationEventType =
  | 'CREATED'
  | 'DUPLICATE_IGNORED'
  | 'RECIPIENT_NOT_FOUND'
  | 'SCHEDULED'
  | 'SENT'
  | 'DELIVERED'
  | 'READ'
  | 'FAILED'
  | 'RETRY_SCHEDULED'
  | 'EXPIRED'
  | 'RATE_LIMITED'
  | 'FALLBACK'
  | 'RESENT'
  | 'RECEIPT_UNKNOWN'
  | 'MARKED_READ'
  | 'MARKED_UNREAD'
  | 'ARCHIVED'
  | 'UNARCHIVED'
  | 'DELETED'
  | 'HARD_DELETED'
  | 'PURGED'
  | 'EXPORTED'
  | 'TEMPLATE_VERSION_CREATED'
  | 'TEMPLATE_VERSION_ACTIVATED'
  | 'CAMPAIGN_CREATED'
  | 'CAMPAIGN_UPDATED'
  | 'CAMPAIGN_SUBMITTED'
  | 'CAMPAIGN_APPROVED'
  | 'CAMPAIGN_STARTED'
  | 'CAMPAIGN_SUSPENDED'
  | 'CAMPAIGN_RESUMED'
  | 'CAMPAIGN_CANCELLED'
  | 'CAMPAIGN_COMPLETED'
  | 'CAMPAIGN_TEST_SENT';

/** Journal d'audit des notifications (MFC-09F §3, MFC-09D §10). Ajout seul, trigger en base. */
@Entity('notification_events')
@Index(['notificationId', 'occurredAt'])
@Index(['campaignId', 'occurredAt'])
export class NotificationEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Sans clé étrangère : le journal survit à la purge de la notification. */
  @Column({ type: 'uuid', nullable: true })
  notificationId: string | null;

  @Column({ type: 'uuid', nullable: true })
  deliveryId: string | null;

  @Column({ type: 'uuid', nullable: true })
  campaignId: string | null;

  @Column({ type: 'varchar', length: 30 })
  type: NotificationEventType;

  /** null : système. */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  /** USER, SUPPORT, ADMIN, PROVIDER ou SYSTEM. */
  @Column({ type: 'varchar', length: 10 })
  actorRole: string;

  @Column({ type: 'jsonb', default: {} })
  details: Record<string, unknown>;

  @Column({ type: 'timestamptz' })
  occurredAt: Date;
}
