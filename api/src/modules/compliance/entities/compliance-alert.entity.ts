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
import { User } from '../../users/entities/user.entity';
import { AlertStatus } from '../domain/alert-status';
import { RiskLevel, RiskSignal } from '../domain/risk';

export enum ScreenedOperation {
  BookingPayment = 'BOOKING_PAYMENT',
  WalletTopUp = 'WALLET_TOP_UP',
  WalletWithdrawal = 'WALLET_WITHDRAWAL',
  OwnerPayout = 'OWNER_PAYOUT',
}

export enum AlertDecision {
  /** Faux positif : l'utilisateur peut de nouveau payer. */
  Cleared = 'CLEARED',
  ConfirmedFraud = 'CONFIRMED_FRAUD',
  /** Déclaration faite à l'autorité compétente, hors de l'application. */
  Reported = 'REPORTED',
}

/** Alerte de conformité (MFC-06H), une seule ouverte par utilisateur. */
@Entity('compliance_alerts')
@Index('uq_compliance_alerts_open', ['userId'], { unique: true, where: `"status" <> 'CLOSED'` })
@Index(['status', 'createdAt'])
export class ComplianceAlert {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'varchar', length: 20 })
  status: AlertStatus;

  @Column({ type: 'varchar', length: 20 })
  level: RiskLevel;

  @Column({ type: 'int' })
  score: number;

  @Column({ type: 'jsonb' })
  signals: RiskSignal[];

  @Column({ type: 'varchar', length: 30 })
  operation: ScreenedOperation;

  /** Total des opérations refusées pendant l'alerte (MFC-06H §13). */
  @Column({ type: 'int', default: 0 })
  blockedAmount: number;

  @Column({ type: 'uuid', nullable: true })
  assignedTo: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  decision: AlertDecision | null;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** Journal des signaux et des décisions, en ajout seul (MFC-06H §11). */
@Entity('compliance_alert_events')
@Index(['alertId', 'occurredAt'])
export class ComplianceAlertEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  alertId: string;

  /** null : moteur de risque. */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @Column({ type: 'varchar', length: 30 })
  action: string;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  note: string | null;

  @Column({ type: 'jsonb', default: {} })
  details: Record<string, unknown>;

  @Column({ type: 'timestamptz' })
  occurredAt: Date;
}
