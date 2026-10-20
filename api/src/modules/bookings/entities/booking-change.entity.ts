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
import { ChangeKind, ChangeStatus } from '../domain/booking-change';
import type { BookingPrice } from '../domain/booking-price';
import { BookingParty } from '../domain/booking-status';
import type { FrozenQuote } from './booking.entity';
import { Booking } from './booking.entity';

/** Demande de modification ou de prolongation (MFC-05C). Une seule ouverte par réservation. */
@Entity('booking_changes')
@Check('ck_booking_changes_period', `"endAt" > "startAt"`)
@Index(['bookingId', 'createdAt'])
@Index('uq_booking_changes_open', ['bookingId'], {
  unique: true,
  where: `status IN ('PENDING_APPROVAL', 'PENDING_PAYMENT')`,
})
export class BookingChange {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'bookingId' })
  booking?: Booking;

  @Column({ type: 'varchar', length: 20 })
  kind: ChangeKind;

  @Column({ type: 'varchar', length: 20 })
  status: ChangeStatus;

  @Column({ type: 'uuid' })
  requestedById: string;

  @Column({ type: 'varchar', length: 10 })
  requestedBy: BookingParty;

  @Column({ type: 'timestamptz' })
  startAt: Date;

  @Column({ type: 'timestamptz' })
  endAt: Date;

  @Column({ type: 'varchar', length: 40, array: true, default: '{}' })
  options: string[];

  @Column({ type: 'timestamptz' })
  previousStartAt: Date;

  @Column({ type: 'timestamptz' })
  previousEndAt: Date;

  @Column({ type: 'varchar', length: 40, array: true, default: '{}' })
  previousOptions: string[];

  /** Nouveau prix, commission et frais au taux figé de la réservation. */
  @Column({ type: 'jsonb' })
  price: BookingPrice;

  @Column({ type: 'jsonb' })
  quote: FrozenQuote;

  /** Écart sur ce que paie le locataire, caution exclue. */
  @Column({ type: 'int' })
  difference: number;

  @Column({ type: 'int' })
  chargeAmount: number;

  @Column({ type: 'int' })
  refundAmount: number;

  @Column({ type: 'text', nullable: true })
  message: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  responseDeadline: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  paymentDeadline: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  decidedById: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  appliedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
