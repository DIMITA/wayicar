import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export enum SecurityEventType {
  Registered = 'REGISTERED',
  LoginSucceeded = 'LOGIN_SUCCEEDED',
  LoginFailed = 'LOGIN_FAILED',
  AccountLocked = 'ACCOUNT_LOCKED',
  Logout = 'LOGOUT',
  LogoutAll = 'LOGOUT_ALL',
  RefreshTokenReused = 'REFRESH_TOKEN_REUSED',
  PasswordChanged = 'PASSWORD_CHANGED',
  PasswordChangeFailed = 'PASSWORD_CHANGE_FAILED',
  PasswordResetRequested = 'PASSWORD_RESET_REQUESTED',
  PasswordReset = 'PASSWORD_RESET',
  OtpFailed = 'OTP_FAILED',
  EmailChangeRequested = 'EMAIL_CHANGE_REQUESTED',
  EmailVerified = 'EMAIL_VERIFIED',
  ProfileUpdated = 'PROFILE_UPDATED',
  RoleAdded = 'ROLE_ADDED',
  /** Rôles d'équipe et double authentification (MFC-13A). */
  StaffRoleGranted = 'STAFF_ROLE_GRANTED',
  StaffRoleRevoked = 'STAFF_ROLE_REVOKED',
  MfaEnabled = 'MFA_ENABLED',
  MfaDisabled = 'MFA_DISABLED',
  MfaReset = 'MFA_RESET',
  MfaFailed = 'MFA_FAILED',
  PersonalDataExported = 'PERSONAL_DATA_EXPORTED',
  AccountDeleted = 'ACCOUNT_DELETED',
  AccountDeactivated = 'ACCOUNT_DEACTIVATED',
  AccountSuspended = 'ACCOUNT_SUSPENDED',
  AccountReactivated = 'ACCOUNT_REACTIVATED',
  AdminActionDenied = 'ADMIN_ACTION_DENIED',
  KycDocumentUploaded = 'KYC_DOCUMENT_UPLOADED',
  KycSubmitted = 'KYC_SUBMITTED',
  KycAppealed = 'KYC_APPEALED',
  KycDecision = 'KYC_DECISION',
  KycDocumentViewed = 'KYC_DOCUMENT_VIEWED',
  VehicleDocumentViewed = 'VEHICLE_DOCUMENT_VIEWED',
  VehicleModerated = 'VEHICLE_MODERATED',
  VehiclePurged = 'VEHICLE_PURGED',
  BookingAdminAction = 'BOOKING_ADMIN_ACTION',
  /** Conversation lue ou modérée par l'équipe (cahier §9 « accès journalisé »). */
  ConversationStaffAccess = 'CONVERSATION_STAFF_ACCESS',
  PaymentSimulated = 'PAYMENT_SIMULATED',
  /** Le prestataire contredit un état ou renvoie un montant incohérent (MFC-06A §8). */
  PaymentAnomaly = 'PAYMENT_ANOMALY',
  PaymentWebhookRejected = 'PAYMENT_WEBHOOK_REJECTED',
  PaymentAdminAction = 'PAYMENT_ADMIN_ACTION',
  PayoutAccountChanged = 'PAYOUT_ACCOUNT_CHANGED',
  /** Code SMS absent, faux ou lié à d'autres coordonnées : tentative de détournement possible. */
  PayoutAccountChangeFailed = 'PAYOUT_ACCOUNT_CHANGE_FAILED',
  /** Contrats (MFC-07G RM-07, RM-09, PRV-001, PRV-007). */
  ContractSigned = 'CONTRACT_SIGNED',
  ContractSignatureFailed = 'CONTRACT_SIGNATURE_FAILED',
  ContractRefused = 'CONTRACT_REFUSED',
  ContractAccessDenied = 'CONTRACT_ACCESS_DENIED',
  ContractStaffAccess = 'CONTRACT_STAFF_ACCESS',
  ContractAdminAction = 'CONTRACT_ADMIN_ACTION',
  ContractIntegrityAnomaly = 'CONTRACT_INTEGRITY_ANOMALY',
  ContractProofExported = 'CONTRACT_PROOF_EXPORTED',
  ContractGenerationFailed = 'CONTRACT_GENERATION_FAILED',
  ContractArchivingFailed = 'CONTRACT_ARCHIVING_FAILED',
  ContractTemplateChanged = 'CONTRACT_TEMPLATE_CHANGED',
}

export type SecurityEventResult = 'SUCCESS' | 'FAILURE';

/** Journal de sécurité (RM-09). Ne contient jamais de mot de passe ni d'OTP. */
@Entity('security_events')
@Index(['userId', 'occurredAt'])
export class SecurityEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  @Column({ type: 'varchar', length: 40 })
  type: SecurityEventType;

  @CreateDateColumn({ type: 'timestamptz' })
  occurredAt: Date;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ip: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  userAgent: string | null;

  @Column({ type: 'varchar', length: 10 })
  result: SecurityEventResult;

  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @Column({ type: 'jsonb', default: {} })
  metadata: Record<string, unknown>;
}
