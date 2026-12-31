import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Booking } from '../../bookings/entities/booking.entity';

export enum RefundRequestStatus {
  Pending = 'PENDING',
  Approved = 'APPROVED',
  Rejected = 'REJECTED',
}

/**
 * Remboursement exceptionnel demandé par un membre du staff, exécuté après l'accord d'un autre
 * (WF-32 « double validation au-delà d'un seuil »).
 */
@Entity('refund_requests')
@Check('ck_refund_requests_amounts', `"rentalAmount" >= 0 AND "serviceFeeAmount" >= 0`)
@Index(['status', 'createdAt'])
@Index(['bookingId'])
export class RefundRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bookingId' })
  booking?: Booking;

  @Column({ type: 'varchar', length: 20 })
  status: RefundRequestStatus;

  @Column({ type: 'int' })
  rentalAmount: number;

  @Column({ type: 'int', default: 0 })
  serviceFeeAmount: number;

  @Column({ type: 'varchar', length: 30 })
  reason: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  comment: string | null;

  @Column({ type: 'uuid' })
  requestedBy: string;

  /** Le demandeur lui-même sous le seuil ; toujours un autre membre du staff au-delà. */
  @Column({ type: 'uuid', nullable: true })
  decidedBy: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  decisionComment: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
