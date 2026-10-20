import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

/**
 * Coordonnées de versement Mobile Money du propriétaire (WF-05). Numéro chiffré (AES-256-GCM,
 * clé dérivée de PRIVATE_STORAGE_KEY), affiché masqué.
 */
@Entity('payout_accounts')
export class PayoutAccount {
  @PrimaryColumn({ type: 'uuid' })
  ownerId: string;

  @OneToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  @Column({ type: 'varchar', length: 20, default: 'MOBILE_MONEY' })
  method: string;

  @Column({ type: 'varchar', length: 20 })
  operator: string;

  /** IV | tag | chiffré, en base64. */
  @Column({ type: 'text' })
  phoneEncrypted: string;

  @Column({ type: 'varchar', length: 30 })
  phoneMasked: string;

  @Column({ type: 'varchar', length: 100 })
  holderName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** Retenue imposée par l'administration sur le dû d'une réservation (MFC-06E §9). */
@Entity('payout_holds')
export class PayoutHold {
  @PrimaryColumn({ type: 'uuid' })
  bookingId: string;

  @Column({ type: 'varchar', length: 300 })
  reason: string;

  @Column({ type: 'uuid' })
  heldBy: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
