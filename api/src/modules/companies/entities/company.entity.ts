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
import type { CompanyPolicy } from '../domain/company-policy';

export enum CompanyStatus {
  Pending = 'PENDING',
  Active = 'ACTIVE',
  Rejected = 'REJECTED',
  Suspended = 'SUSPENDED',
}

export enum CompanyRole {
  Manager = 'MANAGER',
  Driver = 'DRIVER',
}

export enum CompanyMemberStatus {
  Invited = 'INVITED',
  Active = 'ACTIVE',
  Declined = 'DECLINED',
  Removed = 'REMOVED',
}

/** Compte entreprise (WF-40), utilisable après validation par l'administration. */
@Entity('companies')
@Index('uq_companies_registration_live', ['registrationNumber'], {
  unique: true,
  where: `status <> 'REJECTED'`,
})
export class Company {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  /** RCCM. */
  @Column({ type: 'varchar', length: 40 })
  registrationNumber: string;

  /** IFU ou équivalent. */
  @Column({ type: 'varchar', length: 40, nullable: true })
  taxNumber: string | null;

  @Column({ type: 'varchar', length: 255 })
  address: string;

  @Column({ type: 'varchar', length: 254 })
  billingEmail: string;

  @Column({ type: 'varchar', length: 10 })
  status: CompanyStatus;

  @Column({ type: 'varchar', length: 500, nullable: true })
  decisionReason: string | null;

  @Column({ type: 'jsonb' })
  policy: CompanyPolicy;

  /** Facture à échéance (D-105) : null, valeur par défaut des réglages ; 0, non accordée. */
  @Column({ type: 'int', nullable: true })
  creditLimit: number | null;

  @Column({ type: 'smallint', nullable: true })
  paymentTermDays: number | null;

  @Column({ type: 'uuid' })
  createdBy: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

@Entity('company_members')
@Index('uq_company_members_live', ['companyId', 'phone'], {
  unique: true,
  where: `status IN ('INVITED', 'ACTIVE')`,
})
@Index(['userId', 'status'])
export class CompanyMember {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  companyId: string;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company?: Company;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({ type: 'uuid', nullable: true })
  userId: string | null;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'varchar', length: 10 })
  role: CompanyRole;

  /** Dépense mensuelle permise ; null : seul le budget de l'entreprise limite. */
  @Column({ type: 'int', nullable: true })
  monthlyBudget: number | null;

  @Column({ type: 'varchar', length: 10 })
  status: CompanyMemberStatus;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

/** Journal des changements d'une entreprise, en ajout seul. */
@Entity('company_events')
@Index(['companyId', 'occurredAt'])
export class CompanyEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  companyId: string;

  @Column({ type: 'uuid' })
  actorId: string;

  @Column({ type: 'varchar', length: 30 })
  type: string;

  @Column({ type: 'jsonb', default: {} })
  details: Record<string, unknown>;

  @CreateDateColumn({ type: 'timestamptz' })
  occurredAt: Date;
}
