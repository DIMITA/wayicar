import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export enum ApprovalType {
  GrantStaffRole = 'GRANT_STAFF_ROLE',
  RevokeAdminRole = 'REVOKE_ADMIN_ROLE',
  ChangeSetting = 'CHANGE_SETTING',
  DeleteAccount = 'DELETE_ACCOUNT',
  LiftHold = 'LIFT_HOLD',
}

export enum ApprovalStatus {
  Pending = 'PENDING',
  Approved = 'APPROVED',
  Rejected = 'REJECTED',
  Cancelled = 'CANCELLED',
}

/** Opération sensible en attente d'une seconde personne (MFC-13 §6). */
@Entity('admin_approvals')
@Index(['status', 'createdAt'])
export class AdminApproval {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 30 })
  type: ApprovalType;

  @Column({ type: 'jsonb' })
  payload: Record<string, unknown>;

  @Column({ type: 'varchar', length: 500 })
  reason: string;

  @Column({ type: 'varchar', length: 10 })
  status: ApprovalStatus;

  @Column({ type: 'uuid' })
  requestedBy: string;

  @Column({ type: 'uuid', nullable: true })
  decidedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
