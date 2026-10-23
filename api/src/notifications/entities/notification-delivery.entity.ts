import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { ExternalChannel } from '../domain/notification-catalog';
import { DeliveryStatus } from '../domain/delivery';
import { InboxNotification } from './inbox-notification.entity';

/** Un envoi sur un canal (MFC-09C §7, MFC-09F §4). */
@Entity('notification_deliveries')
@Index(['status', 'nextAttemptAt'])
@Index(['userId', 'channel', 'createdAt'])
export class NotificationDelivery {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  @Index()
  notificationId: string;

  @ManyToOne(() => InboxNotification, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'notificationId' })
  notification?: InboxNotification;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 10 })
  channel: ExternalChannel;

  /** Numéro ou adresse e-mail ; null pour le push (appareils de l'utilisateur). */
  @Column({ type: 'varchar', length: 255, nullable: true })
  destination: string | null;

  @Column({ type: 'varchar', length: 10, default: DeliveryStatus.Pending })
  status: DeliveryStatus;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'timestamptz', nullable: true })
  nextAttemptAt: Date | null;

  /** Tentative en cours : une seconde exécution ne renvoie pas le message. */
  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  lastErrorCode: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  lastErrorMessage: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  @Index()
  providerMessageId: string | null;

  /** Envoi remplacé après son échec (bascule de canal). */
  @Column({ type: 'uuid', nullable: true })
  fallbackOf: string | null;

  @Column({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  sentAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  deliveredAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  failedAt: Date | null;
}
