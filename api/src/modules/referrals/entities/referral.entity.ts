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
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ReferralStatus } from '../domain/referral';

/** Code personnel à partager (WF-37). */
@Entity('referral_codes')
export class ReferralCode {
  @PrimaryColumn({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'varchar', length: 12, unique: true })
  code: string;
}

/** Un filleul n'a qu'un parrain, pour toujours. Les montants promis sont figés à la saisie. */
@Entity('referrals')
@Check('ck_referrals_distinct', `"referrerId" <> "refereeId"`)
@Index(['referrerId', 'createdAt'])
@Index(['status', 'createdAt'])
export class Referral {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  referrerId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'referrerId' })
  referrer?: User;

  @Column({ type: 'uuid', unique: true })
  refereeId: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'refereeId' })
  referee?: User;

  @Column({ type: 'varchar', length: 20, default: ReferralStatus.Pending })
  status: ReferralStatus;

  @Column({ type: 'int' })
  referrerAmount: number;

  @Column({ type: 'int' })
  refereeAmount: number;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  /** Location qui a déclenché la récompense. */
  @Column({ type: 'uuid', nullable: true })
  bookingId: string | null;

  /** Reçu par le parrain : 0 au-delà du plafond annuel. */
  @Column({ type: 'int', nullable: true })
  referrerRewarded: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  decidedBy: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  decisionReason: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
