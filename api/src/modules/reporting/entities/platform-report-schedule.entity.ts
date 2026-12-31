import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { ReportFormat, ReportFrequency } from '../../insights/domain/owner-report';
import { PlatformReport } from '../domain/platform-reports';

/** Rapport programmé d'un membre de l'équipe (MFC-14 §8). Le fichier est produit à l'ouverture. */
@Entity('platform_report_schedules')
export class PlatformReportSchedule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'varchar', length: 20 })
  report: PlatformReport;

  @Column({ type: 'varchar', length: 5 })
  format: ReportFormat;

  @Column({ type: 'varchar', length: 10 })
  frequency: ReportFrequency;

  @Column({ type: 'date' })
  @Index()
  nextRunOn: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
