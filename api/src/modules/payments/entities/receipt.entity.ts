import { Column, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';
import type { PaymentLine } from '../../bookings/domain/booking-price';
import { ReceiptType } from '../domain/receipt';

export interface ReceiptDetails {
  bookingReference: string | null;
  lines: PaymentLine[];
  method: string | null;
  operator: string | null;
  phoneMasked: string | null;
  providerReference: string | null;
  /** Versement : réservations couvertes, dettes déduites. */
  items?: { bookingId: string; amount: number }[];
}

/**
 * Justificatif émis (MFC-06G) : numéro chronologique unique, jamais modifié (trigger en ajout
 * seul). Une correction passe par un nouveau document.
 */
@Entity('receipts')
@Index('uq_receipts_number', ['number'], { unique: true })
@Index('uq_receipts_source', ['type', 'sourceId'], { unique: true })
@Index(['userId', 'issuedAt'])
export class Receipt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 30 })
  number: string;

  @Column({ type: 'varchar', length: 30 })
  type: ReceiptType;

  /** Destinataire : locataire (reçu, remboursement) ou propriétaire (versement). */
  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'uuid', nullable: true })
  bookingId: string | null;

  @Column({ type: 'uuid' })
  sourceId: string;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'char', length: 3, default: 'XOF' })
  currency: 'XOF';

  @Column({ type: 'jsonb' })
  details: ReceiptDetails;

  @Column({ type: 'timestamptz' })
  issuedAt: Date;
}

@Entity('receipt_counters')
export class ReceiptCounter {
  @PrimaryColumn({ type: 'varchar', length: 4 })
  series: string;

  @PrimaryColumn({ type: 'smallint' })
  year: number;

  @Column({ type: 'int' })
  last: number;
}
