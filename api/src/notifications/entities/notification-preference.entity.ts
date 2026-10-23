import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { ExternalChannel } from '../domain/notification-catalog';
import type { QuietHours } from '../domain/preferences';

/** Préférences personnalisées (MFC-09B). Sans ligne : configuration par défaut. */
@Entity('notification_preferences')
export class NotificationPreference {
  @PrimaryColumn('uuid')
  userId: string;

  @Column({ type: 'jsonb' })
  channels: Record<ExternalChannel, boolean>;

  @Column({ type: 'jsonb' })
  categories: Record<string, boolean>;

  @Column({ type: 'varchar', length: 5 })
  language: string;

  @Column({ type: 'jsonb', nullable: true })
  quietHours: QuietHours | null;

  /** Synchronisation entre appareils : une modification fondée sur une version dépassée échoue. */
  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ type: 'timestamptz' })
  updatedAt: Date;

  @Column({ type: 'uuid', nullable: true })
  updatedBy: string | null;
}
