import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum AlertSeverity {
  Info = 'INFO',
  Warning = 'WARNING',
  Critical = 'CRITICAL',
}

export enum PlatformAlertStatus {
  Open = 'OPEN',
  InProgress = 'IN_PROGRESS',
  /** L'indicateur est revenu sous son seuil, sans intervention. */
  Resolved = 'RESOLVED',
  Closed = 'CLOSED',
}

/** Alerte d'un indicateur (MFC-13C) ou incident ouvert à la main (MFC-13E, `metric` null). */
@Entity('platform_alerts')
@Index(['status', 'createdAt'])
@Index('uq_platform_alerts_open', ['metric'], {
  unique: true,
  where: `"status" IN ('OPEN', 'IN_PROGRESS')`,
})
export class PlatformAlert {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  metric: string | null;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'varchar', length: 10 })
  severity: AlertSeverity;

  @Column({ type: 'varchar', length: 12 })
  status: PlatformAlertStatus;

  /** Valeur la plus haute observée, et seuil au moment de l'alerte. */
  @Column({ type: 'double precision', nullable: true })
  value: number | null;

  @Column({ type: 'double precision', nullable: true })
  threshold: number | null;

  @Column({ type: 'uuid', nullable: true })
  assignedTo: string | null;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  conclusion: string | null;

  /** null : ouverte par la surveillance. */
  @Column({ type: 'uuid', nullable: true })
  openedBy: string | null;

  @Column({ type: 'uuid', nullable: true })
  closedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}

/** Seuil modifié par l'administration ; sans ligne, celui du catalogue d'indicateurs. */
@Entity('alert_rules')
export class AlertRule {
  @PrimaryColumn({ type: 'varchar', length: 60 })
  metric: string;

  @Column({ type: 'double precision' })
  threshold: number;

  @Column({ type: 'varchar', length: 10 })
  severity: AlertSeverity;

  @Column({ type: 'boolean' })
  enabled: boolean;

  @Column({ type: 'uuid' })
  updatedBy: string;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
