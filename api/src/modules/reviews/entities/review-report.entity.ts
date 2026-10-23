import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { ReportReason } from '../domain/moderation';
import type { ReviewTarget } from './review-case.entity';

/** Signalement d'un utilisateur (MFC-10D) ; un seul par personne et par contenu. */
@Entity('review_reports')
@Index('uq_review_reports_reporter', ['reviewId', 'target', 'reporterId'], { unique: true })
@Index(['caseId'])
export class ReviewReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  caseId: string;

  @Column({ type: 'uuid' })
  reviewId: string;

  @Column({ type: 'varchar', length: 10 })
  target: ReviewTarget;

  @Column({ type: 'uuid' })
  reporterId: string;

  @Column({ type: 'varchar', length: 24 })
  reason: ReportReason;

  @Column({ type: 'text', nullable: true })
  details: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
