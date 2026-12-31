import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { SettingValue } from '../administrable-settings';

export enum ScheduleStatus {
  Planned = 'PLANNED',
  Applied = 'APPLIED',
  Cancelled = 'CANCELLED',
  /** Devenue incohérente avec les autres réglages à sa date d'effet. */
  Failed = 'FAILED',
}

/** Changement de réglage à une date d'effet future (MFC-16 §4). */
@Entity('scheduled_settings')
@Index(['status', 'applyAt'])
export class ScheduledSetting {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 80 })
  key: string;

  @Column({ type: 'jsonb' })
  value: SettingValue;

  @Column({ type: 'timestamptz' })
  applyAt: Date;

  @Column({ type: 'varchar', length: 10 })
  status: ScheduleStatus;

  @Column({ type: 'uuid' })
  actorId: string;

  @Column({ type: 'uuid', nullable: true })
  cancelledBy: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
