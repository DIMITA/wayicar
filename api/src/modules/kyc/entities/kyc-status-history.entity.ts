import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { KycStatus } from '../domain/kyc-status';

/**
 * Journal des décisions KYC (MFC-02G §5). Sans clé étrangère, pour survivre à la suppression du
 * compte ; un trigger interdit UPDATE et DELETE (journal inviolable, MFC-02G §9).
 */
@Entity('kyc_status_history')
@Index(['fileId', 'occurredAt'])
export class KycStatusHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  fileId: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 30 })
  fromStatus: KycStatus;

  @Column({ type: 'varchar', length: 30 })
  toStatus: KycStatus;

  /** null : transition décidée par le système (contrôles automatiques, expiration). */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  reason: string | null;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  /** clock_timestamp() : plusieurs transitions d'une même transaction restent ordonnées. */
  @CreateDateColumn({ type: 'timestamptz', default: () => 'clock_timestamp()' })
  occurredAt: Date;
}
