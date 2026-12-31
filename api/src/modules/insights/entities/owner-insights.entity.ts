import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import type { DashboardView } from '../domain/dashboard-layout';
import type { AdviceAction } from '../domain/owner-advice';
import { AdviceType } from '../domain/owner-advice';
import { ReportFormat, ReportFrequency, ReportType } from '../domain/owner-report';

/** Disposition du tableau de bord et objectif du propriétaire (MFC-12A §8, MFC-12G phase 2). */
@Entity('owner_dashboard_preferences')
export class OwnerDashboardPreferences {
  @PrimaryColumn({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  @Column({ type: 'jsonb' })
  views: DashboardView[];

  @Column({ type: 'int', nullable: true })
  monthlyRevenueGoal: number | null;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** Conseil appliqué ou ignoré : la décision et ses raisons restent consultables (MFC-12O §4). */
@Entity('owner_advice_decisions')
@Index(['ownerId', 'decidedAt'])
export class OwnerAdviceDecision {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  @Column({ type: 'varchar', length: 80 })
  key: string;

  @Column({ type: 'varchar', length: 30 })
  type: AdviceType;

  @Column({ type: 'uuid', nullable: true })
  vehicleId: string | null;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text' })
  explanation: string;

  @Column({ type: 'jsonb', nullable: true })
  action: AdviceAction | null;

  @Column({ type: 'boolean' })
  applied: boolean;

  @Column({ type: 'timestamptz' })
  decidedAt: Date;
}

/** Rapport généré : le fichier chiffré disparaît à l'échéance, la ligne reste (MFC-12N §5). */
@Entity('owner_reports')
@Index(['ownerId', 'createdAt'])
export class OwnerReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  @Column({ type: 'varchar', length: 20 })
  type: ReportType;

  @Column({ type: 'varchar', length: 5 })
  format: ReportFormat;

  @Column({ type: 'date' })
  from: string;

  @Column({ type: 'date' })
  to: string;

  @Column({ type: 'uuid', nullable: true })
  vehicleId: string | null;

  @Column({ type: 'int' })
  rowCount: number;

  /** null : fichier supprimé après l'échéance. */
  @Column({ type: 'varchar', length: 120, nullable: true })
  storageKey: string | null;

  /** null : demandé à la main. */
  @Column({ type: 'uuid', nullable: true })
  scheduleId: string | null;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  downloadedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}

@Entity('owner_report_schedules')
@Index(['nextRunOn'])
export class OwnerReportSchedule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  @Index()
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  @Column({ type: 'varchar', length: 20 })
  type: ReportType;

  @Column({ type: 'varchar', length: 5 })
  format: ReportFormat;

  @Column({ type: 'varchar', length: 10 })
  frequency: ReportFrequency;

  /** Jour où le rapport de la période écoulée est préparé. */
  @Column({ type: 'date' })
  nextRunOn: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
