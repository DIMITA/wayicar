import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { KycStatus } from '../../kyc/domain/kyc-status';

export enum UserRole {
  Driver = 'DRIVER',
  Owner = 'OWNER',
  Support = 'SUPPORT',
  Admin = 'ADMIN',
}

export enum UserStatus {
  Active = 'ACTIVE',
  Suspended = 'SUSPENDED',
  Deactivated = 'DEACTIVATED',
  Deleted = 'DELETED',
}

export { KycStatus } from '../../kyc/domain/kyc-status';

export const SELF_SERVICE_ROLES = [UserRole.Driver, UserRole.Owner] as const;

@Entity('users')
@Index('uq_users_phone_active', ['phone'], {
  unique: true,
  where: `status <> 'DELETED'`,
})
@Index('uq_users_email_active', ['email'], {
  unique: true,
  where: `status <> 'DELETED'`,
})
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({ type: 'timestamptz' })
  phoneVerifiedAt: Date;

  @Column({ type: 'citext' })
  email: string;

  @Column({ type: 'timestamptz', nullable: true })
  emailVerifiedAt: Date | null;

  @Column({ type: 'citext', nullable: true })
  pendingEmail: string | null;

  @Column({ type: 'varchar', length: 255 })
  passwordHash: string;

  @Column({ type: 'timestamptz' })
  passwordChangedAt: Date;

  @Column({ type: 'varchar', length: 100 })
  firstName: string;

  @Column({ type: 'varchar', length: 100 })
  lastName: string;

  @Column({ type: 'date', nullable: true })
  birthDate: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  address: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  city: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  secondaryPhone: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  photoUrl: string | null;

  @Column({ type: 'enum', enum: UserRole, array: true, enumName: 'user_role' })
  roles: UserRole[];

  @Column({
    type: 'enum',
    enum: UserStatus,
    enumName: 'user_status',
    default: UserStatus.Active,
  })
  status: UserStatus;

  /** Copie du statut du dossier KYC (kyc_files), lue par les modules qui en dépendent. */
  @Column({ type: 'varchar', length: 30, default: KycStatus.NotStarted })
  kycStatus: KycStatus;

  @Column({ type: 'int', default: 0 })
  failedLoginCount: number;

  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @Column({ type: 'text', nullable: true })
  statusReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  suspendedUntil: Date | null;

  @Column({ type: 'timestamptz' })
  termsAcceptedAt: Date;

  @Column({ type: 'varchar', length: 20 })
  termsVersion: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
