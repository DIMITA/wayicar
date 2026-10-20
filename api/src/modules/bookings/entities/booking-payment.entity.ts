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
import type { PaymentLine } from '../domain/booking-price';
import { Booking } from './booking.entity';

export enum BookingPaymentKind {
  /** Encaissement demandé au locataire : réservation ou supplément de modification. */
  Charge = 'CHARGE',
  Refund = 'REFUND',
  /** Restitution ou retenue de la caution (D-001). */
  DepositSettlement = 'DEPOSIT_SETTLEMENT',
}

export enum BookingPaymentStatus {
  /** Envoyé au port de paiement, en attente du retour vérifié par MFC-06. */
  Pending = 'PENDING',
  Succeeded = 'SUCCEEDED',
  Failed = 'FAILED',
  /** Demande devenue sans objet : réservation expirée ou annulée avant paiement. */
  Cancelled = 'CANCELLED',
}

/**
 * Intention de paiement côté réservation (MFC-05 §6 « références de paiement »). MFC-06 exécute
 * auprès du prestataire, vérifie le statut puis rappelle BookingPaymentEvents. Aucune donnée de
 * moyen de paiement n'est stockée ici (RG-PAY-06).
 */
@Entity('booking_payments')
@Check('ck_booking_payments_amount', `"amount" >= 0`)
@Index(['bookingId', 'createdAt'])
@Index('uq_booking_payments_pending_charge', ['bookingId'], {
  unique: true,
  where: `kind = 'CHARGE' AND status = 'PENDING'`,
})
export class BookingPayment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bookingId' })
  booking?: Booking;

  /** Modification à l'origine d'un supplément ou d'un remboursement partiel. */
  @Column({ type: 'uuid', nullable: true })
  changeId: string | null;

  @Column({ type: 'varchar', length: 20 })
  kind: BookingPaymentKind;

  @Column({ type: 'varchar', length: 20 })
  status: BookingPaymentStatus;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'char', length: 3, default: 'XOF' })
  currency: 'XOF';

  @Column({ type: 'jsonb', default: [] })
  lines: PaymentLine[];

  /** Motif : BOOKING, CHANGE, CANCELLATION, LATE_PAYMENT, DEPOSIT_RELEASE, DISPUTE… */
  @Column({ type: 'varchar', length: 30 })
  purpose: string;

  /** Référence du prestataire, renseignée par MFC-06. */
  @Column({ type: 'varchar', length: 100, nullable: true })
  providerReference: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  failureReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  settledAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
