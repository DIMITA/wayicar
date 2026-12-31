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
import { ChargeStatus } from '../domain/charge-status';

/**
 * Encaissement Mobile Money d'une demande de paiement de la réservation (MFC-06A). Une seule
 * transaction par demande (`bookingPaymentId`, clé d'idempotence). Aucune donnée sensible :
 * numéro masqué uniquement (RG-PAY-06).
 */
@Entity('payment_transactions')
@Check(
  'ck_payment_transactions_amounts',
  `"amount" >= 0 AND "refundedAmount" >= 0 AND "refundedAmount" <= "amount"`,
)
@Index('uq_payment_transactions_booking_payment', ['bookingPaymentId'], { unique: true })
@Index('uq_payment_transactions_provider_reference', ['provider', 'providerReference'], {
  unique: true,
  where: `"providerReference" IS NOT NULL`,
})
@Index(['bookingId', 'createdAt'])
@Index(['payerId', 'createdAt'])
@Index(['status', 'expiresAt'])
export class PaymentTransaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Demande côté réservation (booking_payments.id). */
  @Column({ type: 'uuid' })
  bookingPaymentId: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bookingId' })
  booking?: Booking;

  @Column({ type: 'uuid' })
  payerId: string;

  /** BOOKING ou CHANGE (supplément de modification). */
  @Column({ type: 'varchar', length: 20 })
  purpose: string;

  @Column({ type: 'varchar', length: 20 })
  status: ChargeStatus;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'char', length: 3, default: 'XOF' })
  currency: 'XOF';

  @Column({ type: 'jsonb', default: [] })
  lines: PaymentLine[];

  @Column({ type: 'int', default: 0 })
  refundedAmount: number;

  /** Frais retenus par le prestataire, relevés à la vérification de l'encaissement. */
  @Column({ type: 'int', default: 0 })
  providerFee: number;

  @Column({ type: 'varchar', length: 20, default: 'MOBILE_MONEY' })
  method: string;

  @Column({ type: 'varchar', length: 20 })
  operator: string;

  @Column({ type: 'varchar', length: 30 })
  payerPhoneMasked: string;

  @Column({ type: 'varchar', length: 20 })
  provider: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  providerReference: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  checkoutUrl: string | null;

  /** Échéance de la réservation : la session ne lui survit pas. */
  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'varchar', length: 100, nullable: true })
  failureReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  succeededAt: Date | null;

  /** Échec, expiration ou annulation. */
  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  /** Issue transmise à la réservation (BookingPaymentEvents) : rattrapée par le balayage sinon. */
  @Column({ type: 'timestamptz', nullable: true })
  outcomeDeliveredAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastCheckedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
