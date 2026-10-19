import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import type { KycAnomaly, KycDocumentType } from '../domain/kyc-documents';
import type { KycRejectionReason } from '../domain/kyc-dossier';
import { KycStatus } from '../domain/kyc-status';

/** Dossier KYC : un par utilisateur, son historique est dans kyc_status_history. */
@Entity('kyc_files')
@Index(['status', 'submittedAt'])
export class KycFile {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'varchar', length: 30, default: KycStatus.NotStarted })
  status: KycStatus;

  @Column({ type: 'int', default: 0 })
  rejectionCount: number;

  @Column({ type: 'int', default: 0 })
  appealCount: number;

  @Column({ type: 'int', default: 0 })
  selfieFailureCount: number;

  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastRejectedAt: Date | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  rejectionReason: KycRejectionReason | null;

  /** Message adressé à l'utilisateur avec une demande de compléments. */
  @Column({ type: 'text', nullable: true })
  userMessage: string | null;

  @Column({ type: 'jsonb', default: [] })
  requestedDocuments: KycDocumentType[];

  @Column({ type: 'text', nullable: true })
  appealMessage: string | null;

  @Column({ type: 'jsonb', default: [] })
  anomalies: KycAnomaly[];

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  verifiedAt: Date | null;

  @Column({ type: 'date', nullable: true })
  expiresOn: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  expiryReminderSentAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
