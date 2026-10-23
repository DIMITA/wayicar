import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { ExternalChannel } from '../domain/notification-catalog';
import { CampaignSegment, CampaignStatus, CampaignType } from '../domain/campaign';

/** Campagne ou message administratif (MFC-09E). */
@Entity('notification_campaigns')
@Index(['fingerprint', 'createdAt'])
export class NotificationCampaign {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  type: CampaignType;

  @Column({ type: 'varchar', length: 20, default: CampaignStatus.Draft })
  status: CampaignStatus;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'jsonb' })
  channels: ExternalChannel[];

  @Column({ type: 'jsonb', default: {} })
  segment: CampaignSegment;

  /** null : envoi dès la validation. */
  @Column({ type: 'timestamptz', nullable: true })
  scheduledAt: Date | null;

  @Column({ type: 'varchar', length: 64 })
  fingerprint: string;

  @Column({ type: 'uuid' })
  authorId: string;

  @Column({ type: 'uuid', nullable: true })
  approvedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  approvedAt: Date | null;

  @Column({ type: 'int', default: 0 })
  recipientsCount: number;

  @Column({ type: 'int', default: 0 })
  processedCount: number;

  /** Reprise après incident : dernier destinataire traité (ordre des identifiants). */
  @Column({ type: 'uuid', nullable: true })
  cursor: string | null;

  @Column({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz' })
  updatedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  startedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'text', nullable: true })
  statusReason: string | null;
}
