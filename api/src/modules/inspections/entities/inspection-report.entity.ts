import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ClaimStatus } from '../domain/damage';
import type { ComparisonItem, ComparisonStatus } from '../domain/inspection-comparison';
import type { ReturnFee } from '../domain/return-fees';

export interface DamageFee {
  kind: 'DAMAGE';
  damageId: string;
  amount: number;
}

export type ClaimLine = ReturnFee | DamageFee;

/**
 * Rapport de comparaison départ / retour (MFC-08D) et, s'il y a des frais, la demande présentée au
 * locataire (écrans 26 et 27, D-056). Un par réservation.
 */
@Entity('inspection_reports')
@Index(['bookingId'], { unique: true })
@Index(['claimStatus', 'claimDeadline'])
export class InspectionReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @Column({ type: 'varchar', length: 24 })
  status: ComparisonStatus;

  @Column({ type: 'jsonb' })
  items: ComparisonItem[];

  /** Frais calculés et dommages chiffrés par le propriétaire. */
  @Column({ type: 'jsonb', default: [] })
  lines: ClaimLine[];

  @Column({ type: 'int', default: 0 })
  totalAmount: number;

  @Column({ type: 'int', default: 0 })
  depositAmount: number;

  @Column({ type: 'int', default: 0 })
  retainedAmount: number;

  @Column({ type: 'int', default: 0 })
  refundedAmount: number;

  /** Au-delà de la caution : signalé au support, sans encaissement automatique (D-055). */
  @Column({ type: 'int', default: 0 })
  outstandingAmount: number;

  /** null : rien à réclamer. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  claimStatus: ClaimStatus | null;

  @Column({ type: 'timestamptz', nullable: true })
  claimDeadline: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  respondedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  respondedById: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  contestReason: string | null;

  @Column({ type: 'char', length: 64 })
  sha256: string;

  @CreateDateColumn({ type: 'timestamptz' })
  generatedAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
