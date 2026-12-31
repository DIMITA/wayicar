import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum SessionRevocationReason {
  Logout = 'LOGOUT',
  LogoutAll = 'LOGOUT_ALL',
  PasswordReset = 'PASSWORD_RESET',
  PasswordChanged = 'PASSWORD_CHANGED',
  RefreshReuse = 'REFRESH_REUSE',
  Suspension = 'SUSPENSION',
  Deactivation = 'DEACTIVATION',
  StaffRightsChanged = 'STAFF_RIGHTS_CHANGED',
}

@Entity('sessions')
@Index(['userId', 'revokedAt'])
export class Session {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'varchar', length: 64 })
  refreshTokenHash: string;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ip: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  userAgent: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz' })
  lastUsedAt: Date;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  /** Second facteur vérifié pendant cette session. */
  @Column({ type: 'timestamptz', nullable: true })
  mfaAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  revokedAt: Date | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  revocationReason: SessionRevocationReason | null;
}
