import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ChargeStatus } from '../domain/charge-status';
import { WalletStatus } from '../domain/wallet';

/**
 * Wallet d'un utilisateur (MFC-06B), un seul par compte. Le solde n'est pas stocké : il est la
 * somme des écritures USER_WALLET du journal comptable, qui fait foi.
 */
@Entity('wallets')
export class Wallet {
  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'varchar', length: 20, default: WalletStatus.Active })
  status: WalletStatus;

  @Column({ type: 'varchar', length: 300, nullable: true })
  statusReason: string | null;

  /** Destination choisie des remboursements Mobile Money et des cautions rendues. */
  @Column({ type: 'boolean', default: false })
  refundToWallet: boolean;

  /** Destination choisie des versements propriétaire (MFC-06E). */
  @Column({ type: 'boolean', default: false })
  payoutToWallet: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** Rechargement : mêmes états qu'un encaissement, crédité après vérification du prestataire. */
@Entity('wallet_top_ups')
@Check('ck_wallet_top_ups_amount', `"amount" > 0`)
@Index('uq_wallet_top_ups_provider_reference', ['provider', 'providerReference'], {
  unique: true,
  where: `"providerReference" IS NOT NULL`,
})
@Index(['userId', 'createdAt'])
@Index(['status', 'expiresAt'])
export class WalletTopUp {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 20 })
  status: ChargeStatus;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'char', length: 3, default: 'XOF' })
  currency: 'XOF';

  @Column({ type: 'int', default: 0 })
  providerFee: number;

  @Column({ type: 'varchar', length: 20 })
  operator: string;

  @Column({ type: 'varchar', length: 30 })
  phoneMasked: string;

  @Column({ type: 'varchar', length: 20 })
  provider: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  providerReference: string | null;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'varchar', length: 100, nullable: true })
  failureReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

export enum WithdrawalStatus {
  /** Montant réservé, pas encore transmis au prestataire. */
  Requested = 'REQUESTED',
  InProgress = 'IN_PROGRESS',
  Paid = 'PAID',
  Failed = 'FAILED',
}

@Entity('wallet_withdrawals')
@Check('ck_wallet_withdrawals_amount', `"amount" > 0`)
@Index('uq_wallet_withdrawals_provider_reference', ['provider', 'providerReference'], {
  unique: true,
  where: `"providerReference" IS NOT NULL`,
})
@Index(['userId', 'requestedAt'])
@Index(['status'])
export class WalletWithdrawal {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 20 })
  status: WithdrawalStatus;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'char', length: 3, default: 'XOF' })
  currency: 'XOF';

  @Column({ type: 'varchar', length: 20 })
  operator: string;

  @Column({ type: 'varchar', length: 30 })
  phoneMasked: string;

  @Column({ type: 'varchar', length: 20 })
  provider: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  providerReference: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  failureReason: string | null;

  @Column({ type: 'timestamptz' })
  requestedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;
}

export enum AdjustmentStatus {
  Pending = 'PENDING',
  Approved = 'APPROVED',
  Rejected = 'REJECTED',
}

export enum AdjustmentKind {
  /** Correction du solde : l'argent est celui de l'utilisateur, retirable. */
  Correction = 'CORRECTION',
  /** Avoir (MFC-06D) : à dépenser sur Wayicar, avec une fin de validité. */
  Credit = 'CREDIT',
}

/** Ajustement administratif : un administrateur le demande, un autre l'exécute. */
@Entity('wallet_adjustments')
@Check('ck_wallet_adjustments_amount', `"amount" <> 0`)
@Check(
  'ck_wallet_adjustments_two_people',
  `"status" <> 'APPROVED' OR ("decidedBy" IS NOT NULL AND "decidedBy" <> "requestedBy")`,
)
@Check('ck_wallet_adjustments_credit', `"kind" <> 'CREDIT' OR "amount" > 0`)
@Index(['status', 'createdAt'])
@Index(['userId'])
export class WalletAdjustment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  /** Signé : positif crédite, négatif débite. */
  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'varchar', length: 20, default: AdjustmentKind.Correction })
  kind: AdjustmentKind;

  /** Avoir seulement ; null : sans fin. */
  @Column({ type: 'int', nullable: true })
  validityDays: number | null;

  @Column({ type: 'varchar', length: 300 })
  reason: string;

  @Column({ type: 'varchar', length: 20 })
  status: AdjustmentStatus;

  @Column({ type: 'uuid' })
  requestedBy: string;

  @Column({ type: 'uuid', nullable: true })
  decidedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

/** Avoir accordé (MFC-06D §4). Ce qu'il en reste se calcule depuis le journal comptable. */
@Entity('wallet_credits')
@Check('ck_wallet_credits_amount', `"amount" > 0`)
@Index('uq_wallet_credits_key', ['key'], { unique: true })
@Index(['userId'])
@Index(['expiresAt'])
export class WalletCredit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Origine unique : un même événement n'accorde jamais deux avoirs. */
  @Column({ type: 'varchar', length: 120 })
  key: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'varchar', length: 300 })
  reason: string;

  @Column({ type: 'timestamptz' })
  grantedAt: Date;

  @Column({ type: 'int', nullable: true })
  validityDays: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  expiresAt: Date | null;
}
