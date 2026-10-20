import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Booking } from '../../bookings/entities/booking.entity';

/**
 * Dossier contractuel d'une réservation : un seul par réservation (MFC-07 §6). Le contrat, ses
 * versions et ses avenants sont des `contract_documents`.
 */
@Entity('contracts')
@Index('uq_contracts_booking', ['bookingId'], { unique: true })
@Index('uq_contracts_number', ['number'], { unique: true })
export class Contract {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @ManyToOne(() => Booking, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'bookingId' })
  booking?: Booking;

  @Column({ type: 'varchar', length: 20 })
  number: string;

  @Column({ type: 'uuid' })
  renterId: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  /** Dernier échec de génération (MFC-07A §8), rejouée par le balayage ; null après succès. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  generationError: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  generationFailedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
