import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { PaymentLine } from '../../bookings/domain/booking-price';
import { Booking } from '../../bookings/entities/booking.entity';
import { RefundStatus } from '../domain/refund';

export enum RefundKind {
  Refund = 'REFUND',
  /** Restitution de la caution, déduction faite d'une éventuelle retenue (D-001). */
  DepositSettlement = 'DEPOSIT_SETTLEMENT',
}

/** Remboursement ou mouvement de caution demandé par la réservation (MFC-06C, MFC-06D). */
@Entity('payment_refunds')
@Check('ck_payment_refunds_amounts', `"amount" >= 0 AND "retainedAmount" >= 0`)
@Index('uq_payment_refunds_booking_payment', ['bookingPaymentId'], { unique: true })
@Index(['bookingId', 'createdAt'])
@Index(['status'])
export class PaymentRefund {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  bookingPaymentId: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bookingId' })
  booking?: Booking;

  /** Bénéficiaire : le locataire. */
  @Column({ type: 'uuid' })
  payeeId: string;

  @Column({ type: 'varchar', length: 20 })
  kind: RefundKind;

  @Column({ type: 'varchar', length: 20 })
  status: RefundStatus;

  /** Montant rendu au locataire. */
  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'char', length: 3, default: 'XOF' })
  currency: 'XOF';

  @Column({ type: 'jsonb', default: [] })
  lines: PaymentLine[];

  @Column({ type: 'int', default: 0 })
  depositAmount: number;

  /** Retenue sur la caution, reversée au propriétaire. */
  @Column({ type: 'int', default: 0 })
  retainedAmount: number;

  @Column({ type: 'varchar', length: 40 })
  reason: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  failureReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  outcomeDeliveredAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
