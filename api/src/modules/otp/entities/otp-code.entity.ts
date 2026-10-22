import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { OtpStatus } from '../domain/otp-challenge';

export enum OtpPurpose {
  Registration = 'REGISTRATION',
  Login = 'LOGIN',
  PasswordReset = 'PASSWORD_RESET',
  EmailVerification = 'EMAIL_VERIFICATION',
  ContractSignature = 'CONTRACT_SIGNATURE',
  PayoutAccountChange = 'PAYOUT_ACCOUNT_CHANGE',
}

export enum OtpChannel {
  Sms = 'SMS',
  Email = 'EMAIL',
}

/** Le code lui-même n'est jamais stocké : seulement son empreinte salée. */
@Entity('otp_codes')
@Index(['destination', 'purpose', 'issuedAt'])
export class OtpCode {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  @Column({ type: 'citext' })
  destination: string;

  @Column({ type: 'varchar', length: 30 })
  purpose: OtpPurpose;

  @Column({ type: 'varchar', length: 10 })
  channel: OtpChannel;

  @Column({ type: 'varchar', length: 64 })
  codeHash: string;

  @Column({ type: 'varchar', length: 32 })
  salt: string;

  @Column({ type: 'timestamptz' })
  issuedAt: Date;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'int', default: 0 })
  attempts: number;

  @Column({ type: 'int' })
  maxAttempts: number;

  @Column({ type: 'varchar', length: 20 })
  status: OtpStatus;

  @Column({ type: 'varchar', length: 64, nullable: true })
  subject: string | null;
}
