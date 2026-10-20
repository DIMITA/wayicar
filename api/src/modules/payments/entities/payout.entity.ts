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
import { User } from '../../users/entities/user.entity';
import { PayoutBlocker, PayoutItem, PayoutStatus } from '../domain/payout';

/**
 * Versement au propriétaire (MFC-06E), net des commissions, retenues et dettes. Un seul versement
 * ouvert (retenu, prêt ou en cours) par propriétaire à la fois.
 */
@Entity('payouts')
@Check('ck_payouts_amount', `"amount" >= 0`)
@Index('uq_payouts_open_owner', ['ownerId'], {
  unique: true,
  where: `status IN ('HELD', 'READY', 'IN_PROGRESS')`,
})
@Index('uq_payouts_provider_reference', ['provider', 'providerReference'], {
  unique: true,
  where: `"providerReference" IS NOT NULL`,
})
@Index(['ownerId', 'createdAt'])
@Index(['status'])
export class Payout {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  @Column({ type: 'varchar', length: 20 })
  status: PayoutStatus;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'char', length: 3, default: 'XOF' })
  currency: 'XOF';

  /** Détail par réservation ; un montant négatif est une dette déduite. */
  @Column({ type: 'jsonb', default: [] })
  items: PayoutItem[];

  /** Conditions manquantes d'un versement retenu. */
  @Column({ type: 'varchar', length: 40, array: true, default: '{}' })
  blockers: PayoutBlocker[];

  @Column({ type: 'varchar', length: 20, nullable: true })
  operator: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  recipientPhoneMasked: string | null;

  @Column({ type: 'varchar', length: 20 })
  provider: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  providerReference: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  failureReason: string | null;

  /** Membre du staff à l'origine d'un versement manuel. */
  @Column({ type: 'uuid', nullable: true })
  requestedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
