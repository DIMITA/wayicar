import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export type ContractEventType =
  | 'GENERATED'
  | 'GENERATION_FAILED'
  | 'VIEWED'
  | 'DOWNLOADED'
  | 'SIGNATURE_CODE_SENT'
  | 'SIGNATURE_FAILED'
  | 'SIGNED'
  | 'FULLY_SIGNED'
  | 'ARCHIVED'
  | 'ARCHIVING_FAILED'
  | 'REFUSED'
  | 'EXPIRED'
  | 'CANCELLED'
  | 'SUPERSEDED'
  | 'REMINDER_SENT'
  | 'INVITATION_RESENT'
  | 'INTEGRITY_CHECKED'
  | 'INTEGRITY_ANOMALY'
  | 'PROOF_VIEWED'
  | 'PROOF_EXPORTED'
  | 'ACCESS_DENIED'
  | 'SHARED'
  | 'SHARE_OPENED'
  | 'SHARE_REVOKED';

/**
 * Journal d'audit du dossier contractuel (MFC-07G §4 « Journal d'audit », MFC-07E §6 « chaque
 * consultation est historisée »). Ajout seul : un trigger refuse modification et suppression.
 */
@Entity('contract_events')
@Index(['contractId', 'occurredAt'])
@Index(['documentId', 'occurredAt'])
export class ContractEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  contractId: string;

  @Column({ type: 'uuid', nullable: true })
  documentId: string | null;

  @Column({ type: 'varchar', length: 30 })
  type: ContractEventType;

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
