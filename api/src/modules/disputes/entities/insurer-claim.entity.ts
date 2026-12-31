import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { InsurerClaimStatus } from '../domain/insurer-claim';
import { Dispute } from './dispute.entity';

/** Sinistre transmis à un assureur par l'équipe : un seul en cours par dossier. */
@Entity('insurer_claims')
@Index('uq_insurer_claims_open', ['disputeId'], {
  unique: true,
  where: `"status" IN ('SENT', 'ACCEPTED')`,
})
export class InsurerClaim {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  disputeId: string;

  @ManyToOne(() => Dispute, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'disputeId' })
  dispute?: Dispute;

  @Column({ type: 'varchar', length: 10 })
  status: InsurerClaimStatus;

  @Column({ type: 'varchar', length: 120 })
  insurer: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  policyNumber: string | null;

  /** Numéro de sinistre donné par l'assureur. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  claimNumber: string | null;

  @Column({ type: 'integer', nullable: true })
  claimedAmount: number | null;

  @Column({ type: 'integer', nullable: true })
  settledAmount: number | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  note: string | null;

  @Column({ type: 'uuid' })
  createdById: string;

  @CreateDateColumn({ type: 'timestamptz' })
  sentAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  answeredAt: Date | null;
}
