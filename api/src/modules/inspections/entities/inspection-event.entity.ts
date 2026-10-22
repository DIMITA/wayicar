import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type InspectionEventType =
  | 'OPENED'
  | 'READINGS_UPDATED'
  | 'MEDIA_ADDED'
  | 'MEDIA_DELETED'
  | 'DAMAGE_DECLARED'
  | 'DAMAGE_WITHDRAWN'
  | 'DAMAGE_REVISED'
  | 'SIGNED'
  | 'REFUSED'
  | 'VALIDATED'
  | 'CORRECTED'
  | 'ARCHIVED'
  | 'VIEWED'
  | 'MEDIA_VIEWED'
  | 'REPORT_GENERATED'
  | 'CLAIM_ACCEPTED'
  | 'CLAIM_CONTESTED'
  | 'CLAIM_EXPIRED'
  | 'OUTSTANDING_REPORTED'
  | 'INTEGRITY_CHECKED';

/** Journal d'audit des états des lieux (MFC-08 §8, MFC-08F §6). Ajout seul, trigger en base. */
@Entity('inspection_events')
@Index(['bookingId', 'occurredAt'])
@Index(['inspectionId', 'occurredAt'])
export class InspectionEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @Column({ type: 'uuid', nullable: true })
  inspectionId: string | null;

  @Column({ type: 'varchar', length: 24 })
  type: InspectionEventType;

  /** null : système. */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  /** RENTER, OWNER, SUPPORT, ADMIN ou SYSTEM. */
  @Column({ type: 'varchar', length: 10 })
  actorRole: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ipMasked: string | null;

  @Column({ type: 'jsonb', default: {} })
  details: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  occurredAt: Date;
}
