import {
  Column,
  CreateDateColumn,
  Entity,
  Generated,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BookingStatus } from '../domain/booking-status';
import { Booking } from './booking.entity';

/**
 * Chronologie d'une réservation (MFC-05G §3, MFC-05 §11 « chaque changement de statut est
 * historisé »). Journal en ajout seul : un trigger refuse UPDATE et DELETE.
 */
@Entity('booking_events')
@Index(['bookingId', 'sequence'])
export class BookingEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Ordre d'écriture : plusieurs événements d'une même transaction partagent l'horodatage. */
  @Column({ type: 'bigint' })
  @Generated('increment')
  sequence: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bookingId' })
  booking?: Booking;

  @Column({ type: 'varchar', length: 40 })
  type: string;

  /** null : action du système (échéance, paiement confirmé par le prestataire). */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  fromStatus: BookingStatus | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  toStatus: BookingStatus | null;

  @Column({ type: 'jsonb', default: {} })
  details: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  occurredAt: Date;
}
