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
import { RefundPartStatus } from '../domain/refund';
import { PaymentRefund } from './payment-refund.entity';
import { PaymentTransaction } from './payment-transaction.entity';

/** Part d'un remboursement imputée sur un encaissement, soumise au prestataire. */
@Entity('payment_refund_parts')
@Check('ck_payment_refund_parts_amount', `"amount" > 0`)
@Index('uq_payment_refund_parts_provider_reference', ['provider', 'providerReference'], {
  unique: true,
  where: `"providerReference" IS NOT NULL`,
})
@Index(['refundId'])
@Index(['transactionId', 'status'])
export class RefundPart {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  refundId: string;

  @ManyToOne(() => PaymentRefund, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'refundId' })
  refund?: PaymentRefund;

  @Column({ type: 'uuid' })
  transactionId: string;

  @ManyToOne(() => PaymentTransaction, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'transactionId' })
  transaction?: PaymentTransaction;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'varchar', length: 20 })
  status: RefundPartStatus;

  @Column({ type: 'varchar', length: 20 })
  provider: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  providerReference: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  failureReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
