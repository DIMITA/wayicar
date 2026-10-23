import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CaseStatus, ModerationDecision, SanctionType } from '../domain/moderation';

export type ReviewTarget = 'REVIEW' | 'RESPONSE';
export type CaseSource = 'USER' | 'AUTO' | 'STAFF';

/**
 * Dossier de modération d'un avis ou d'une réponse (MFC-10D) : les signalements d'un même contenu
 * y sont regroupés ; un seul dossier actif par contenu.
 */
@Entity('review_cases')
@Index('uq_review_cases_reference', ['reference'], { unique: true })
@Index('uq_review_cases_active', ['reviewId', 'target'], {
  unique: true,
  where: `status IN ('OPEN', 'IN_REVIEW', 'INFO_REQUIRED', 'CONTESTED')`,
})
@Index(['status', 'createdAt'])
export class ReviewCase {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Identifiant communiqué aux parties (MFC-10D §6). */
  @Column({ type: 'varchar', length: 12 })
  reference: string;

  @Column({ type: 'uuid' })
  reviewId: string;

  @Column({ type: 'varchar', length: 10 })
  target: ReviewTarget;

  @Column({ type: 'varchar', length: 14 })
  status: CaseStatus;

  /** USER : signalement ; AUTO : détection d'anomalie ; STAFF : décision directe du support. */
  @Column({ type: 'varchar', length: 5 })
  source: CaseSource;

  @Column({ type: 'uuid', nullable: true })
  assigneeId: string | null;

  @Column({ type: 'text', nullable: true })
  infoRequest: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  decision: ModerationDecision | null;

  @Column({ type: 'text', nullable: true })
  decisionReason: string | null;

  @Column({ type: 'uuid', nullable: true })
  decidedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @Column({ type: 'varchar', length: 16, nullable: true })
  sanction: SanctionType | null;

  @Column({ type: 'int', default: 0 })
  appeals: number;

  @Column({ type: 'uuid', nullable: true })
  contestedBy: string | null;

  @Column({ type: 'text', nullable: true })
  contestReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
