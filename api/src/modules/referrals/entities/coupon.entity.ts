import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum CouponStatus {
  /** Créé, en attente d'un second administrateur. */
  Pending = 'PENDING',
  Active = 'ACTIVE',
  Disabled = 'DISABLED',
}

/** Coupon offert par Wayicar (WF-37) : l'échanger crédite un avoir, utilisable au paiement. */
@Entity('coupons')
@Check('ck_coupons_amount', `"amount" > 0 AND "maxRedemptions" > 0`)
export class Coupon {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20, unique: true })
  code: string;

  /** Motif lu par l'utilisateur sur son avoir. */
  @Column({ type: 'varchar', length: 200 })
  label: string;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'int' })
  maxRedemptions: number;

  @Column({ type: 'int', default: 0 })
  redemptions: number;

  /** Réservé aux comptes sans location terminée. */
  @Column({ type: 'boolean', default: false })
  newUsersOnly: boolean;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  /** Durée de l'avoir obtenu. */
  @Column({ type: 'int' })
  creditValidityDays: number;

  @Column({ type: 'varchar', length: 20, default: CouponStatus.Pending })
  status: CouponStatus;

  @Column({ type: 'uuid' })
  createdBy: string;

  @Column({ type: 'uuid', nullable: true })
  approvedBy: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

@Entity('coupon_redemptions')
@Index('uq_coupon_redemptions_user', ['couponId', 'userId'], { unique: true })
export class CouponRedemption {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  couponId: string;

  @ManyToOne(() => Coupon, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'couponId' })
  coupon?: Coupon;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
