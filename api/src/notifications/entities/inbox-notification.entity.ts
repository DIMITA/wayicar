import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { NotificationCategory, NotificationPriority } from '../domain/notification-catalog';
import { InboxStatus } from '../domain/inbox';

/** Notification reçue par un utilisateur (MFC-09D), quel que soit le canal. */
@Entity('notifications')
@Index(['userId', 'createdAt'])
@Index('uq_notifications_event_key', ['userId', 'eventKey'], {
  unique: true,
  where: '"eventKey" IS NOT NULL',
})
export class InboxNotification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  /** Modèle d'origine ; null pour une campagne. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  template: string | null;

  @Column({ type: 'int', default: 1 })
  templateVersion: number;

  @Column({ type: 'varchar', length: 20 })
  category: NotificationCategory;

  @Column({ type: 'varchar', length: 10 })
  priority: NotificationPriority;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text' })
  body: string;

  /** Contexte métier ouvert depuis la notification (MFC-09D §3). */
  @Column({ type: 'varchar', length: 20, nullable: true })
  linkType: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  linkId: string | null;

  @Column({ type: 'varchar', length: 10, default: InboxStatus.Unread })
  status: InboxStatus;

  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  archivedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  /** Identifiant de l'événement d'origine : un même événement ne notifie qu'une fois (MFC-09A §6). */
  @Column({ type: 'varchar', length: 200, nullable: true })
  eventKey: string | null;

  @Column({ type: 'uuid', nullable: true })
  @Index()
  campaignId: string | null;

  @Column({ type: 'timestamptz' })
  createdAt: Date;

  /** Fin de visibilité dans le centre de notifications (« Expirée »). */
  @Column({ type: 'timestamptz' })
  expiresAt: Date;
}
