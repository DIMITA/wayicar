import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type ReviewEventType =
  | 'INVITED'
  | 'REMINDED'
  | 'DRAFT_SAVED'
  | 'SUBMITTED'
  | 'PUBLISHED'
  | 'EDITED'
  | 'RESPONDED'
  | 'RESPONSE_EDITED'
  | 'REPORTED'
  | 'ANOMALY_DETECTED'
  | 'CASE_ASSIGNED'
  | 'INFO_REQUESTED'
  | 'INFO_PROVIDED'
  | 'MODERATED'
  | 'CONTESTED'
  | 'CASE_CLOSED'
  | 'SANCTIONED'
  | 'SANCTION_LIFTED'
  | 'RECOMPUTED'
  | 'EXPORTED';

/**
 * Journal des avis et de la modération (MFC-10 §8, MFC-10D §10 « historique infalsifiable ») :
 * ajout seul, trigger en base. Les versions précédentes d'un avis modifié y sont conservées.
 */
@Entity('review_events')
@Index(['reviewId', 'occurredAt'])
@Index(['caseId', 'occurredAt'])
@Index(['type', 'occurredAt'])
export class ReviewEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  reviewId: string | null;

  @Column({ type: 'uuid', nullable: true })
  caseId: string | null;

  @Column({ type: 'varchar', length: 20 })
  type: ReviewEventType;

  /** null : système. */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  /** RENTER, OWNER, USER, SUPPORT, ADMIN ou SYSTEM. */
  @Column({ type: 'varchar', length: 10 })
  actorRole: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ipMasked: string | null;

  @Column({ type: 'jsonb', default: {} })
  details: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  occurredAt: Date;
}
