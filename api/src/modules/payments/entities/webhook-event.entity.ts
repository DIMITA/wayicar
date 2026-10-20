import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Notification reçue d'un prestataire : une seule par identifiant d'événement (RG-PAY-02). */
@Entity('payment_webhook_events')
@Index('uq_payment_webhook_events_event', ['provider', 'eventId'], { unique: true })
export class PaymentWebhookEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  provider: string;

  @Column({ type: 'varchar', length: 120 })
  eventId: string;

  @Column({ type: 'varchar', length: 20 })
  operation: string;

  @Column({ type: 'varchar', length: 100 })
  providerReference: string;

  @Column({ type: 'timestamptz', nullable: true })
  processedAt: Date | null;

  /** Issue du traitement : PROCESSED, UNKNOWN_REFERENCE… */
  @Column({ type: 'varchar', length: 40, nullable: true })
  result: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  receivedAt: Date;
}
