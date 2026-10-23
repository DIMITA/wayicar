import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { NotificationPreferences } from '../domain/preferences';

/** Historique des préférences (MFC-09B §6). Ajout seul, trigger en base. */
@Entity('notification_preference_changes')
@Index(['userId', 'occurredAt'])
export class NotificationPreferenceChange {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'uuid' })
  actorId: string;

  /** USER ou ADMIN. */
  @Column({ type: 'varchar', length: 10 })
  actorRole: string;

  @Column({ type: 'boolean', default: false })
  reset: boolean;

  @Column({ type: 'jsonb' })
  before: NotificationPreferences;

  @Column({ type: 'jsonb' })
  after: NotificationPreferences;

  @Column({ type: 'timestamptz' })
  occurredAt: Date;
}
