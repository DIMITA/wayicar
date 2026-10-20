import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { LedgerAccount, LedgerMovement } from '../domain/ledger';

/**
 * Écriture comptable équilibrée (MFC-06F « journal d'audit financier infalsifiable »). En ajout
 * seul : un trigger PostgreSQL refuse toute modification ou suppression. `key` rend chaque
 * écriture idempotente (rejeu d'un webhook, double traitement).
 */
@Entity('ledger_postings')
@Index('uq_ledger_postings_key', ['key'], { unique: true })
@Index(['bookingId'])
export class LedgerPosting {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 120 })
  key: string;

  /** CHARGE, REFUND, DEPOSIT_SETTLEMENT, PAYOUT_INITIATED, PAYOUT_SUCCEEDED, PAYOUT_FAILED. */
  @Column({ type: 'varchar', length: 30 })
  type: string;

  @Column({ type: 'uuid', nullable: true })
  bookingId: string | null;

  /** Transaction, remboursement ou versement à l'origine de l'écriture. */
  @Column({ type: 'uuid' })
  sourceId: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

@Entity('ledger_entries')
@Index(['bookingId', 'account'])
@Index(['account', 'partyId'])
@Index(['postingId'])
export class LedgerEntry {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  postingId: string;

  @ManyToOne(() => LedgerPosting, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'postingId' })
  posting?: LedgerPosting;

  @Column({ type: 'varchar', length: 30 })
  account: LedgerAccount;

  @Column({ type: 'varchar', length: 30 })
  movement: LedgerMovement;

  /** Débit positif, crédit négatif, en XOF entiers. */
  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'char', length: 3, default: 'XOF' })
  currency: 'XOF';

  @Column({ type: 'uuid', nullable: true })
  partyId: string | null;

  @Column({ type: 'uuid', nullable: true })
  bookingId: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
