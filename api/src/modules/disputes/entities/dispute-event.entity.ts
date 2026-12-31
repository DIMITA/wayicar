import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type DisputeEventType =
  | 'OPENED'
  | 'QUALIFIED'
  | 'ASSIGNED'
  | 'REJECTED'
  | 'INFO_REQUESTED'
  | 'INFO_PROVIDED'
  | 'INFO_EXPIRED'
  | 'MEDIATION_STARTED'
  | 'SUSPENDED'
  | 'RESUMED'
  | 'ESCALATED'
  | 'RECOMMENDED'
  | 'SENT_BACK'
  | 'DECISION_VALIDATED'
  | 'DECISION_CANCELLED'
  | 'DECISION_ACCEPTED'
  | 'APPEALED'
  | 'APPEAL_DECIDED'
  | 'AGREEMENT_LAPSED'
  | 'EXECUTION_STARTED'
  | 'EXECUTION_FAILED'
  | 'EXECUTED'
  | 'OUTSTANDING_REPORTED'
  | 'CLOSED'
  | 'ARCHIVED'
  | 'RESTORED'
  | 'ANONYMIZED'
  | 'EVIDENCE_ADDED'
  | 'EVIDENCE_LINKED'
  | 'EVIDENCE_VALIDATED'
  | 'EVIDENCE_REJECTED'
  | 'EVIDENCE_DELETED'
  | 'EVIDENCE_PURGED'
  | 'EVIDENCE_VIEWED'
  | 'EVIDENCE_CORRUPTED'
  | 'MESSAGE_POSTED'
  | 'EXPORTED'
  | 'INSURER_FILE'
  | 'INSURER_NOTIFIED'
  | 'INSURER_ANSWERED';

/**
 * Journal du dossier (MFC-11E §6 « les journaux d'audit sont immuables ») : ajout seul, trigger en
 * base. Chaque changement de statut, de qualification, chaque pièce, message et opération
 * financière y est inscrit avec son auteur et son horodatage.
 */
@Entity('dispute_events')
@Index(['disputeId', 'occurredAt'])
@Index(['type', 'occurredAt'])
export class DisputeEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  disputeId: string;

  @Column({ type: 'varchar', length: 24 })
  type: DisputeEventType;

  /** null : système. */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @Column({ type: 'varchar', length: 10 })
  actorRole: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ipMasked: string | null;

  @Column({ type: 'jsonb', default: {} })
  details: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  occurredAt: Date;
}
