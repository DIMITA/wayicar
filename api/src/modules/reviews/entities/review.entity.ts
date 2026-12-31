import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { CriteriaRatings } from '../domain/review-content';
import { ReviewerRole } from '../domain/review-eligibility';
import { ReviewStatus } from '../domain/review-lifecycle';

/**
 * Avis d'une partie sur l'autre (MFC-10A). Un par rôle et par réservation (RG-REV-02). Le
 * locataire note le propriétaire et le véhicule ; le propriétaire note le conducteur.
 */
@Entity('reviews')
@Index('uq_reviews_booking_role', ['bookingId', 'authorRole'], { unique: true })
@Index(['subjectId', 'authorRole', 'status'])
@Index(['vehicleId', 'status'])
@Index(['authorId', 'createdAt'])
@Index(['status', 'deadline'])
@Check('ck_reviews_rating', `"rating" IS NULL OR "rating" BETWEEN 1 AND 5`)
export class Review {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @Column({ type: 'uuid' })
  authorId: string;

  @Column({ type: 'varchar', length: 10 })
  authorRole: ReviewerRole;

  /** Personne notée : le propriétaire pour un avis du locataire, et inversement. */
  @Column({ type: 'uuid' })
  subjectId: string;

  @Column({ type: 'varchar', length: 12 })
  status: ReviewStatus;

  @Column({ type: 'smallint', nullable: true })
  rating: number | null;

  @Column({ type: 'jsonb', default: {} })
  criteria: CriteriaRatings;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  /** Fin du délai de dépôt ; à l'échéance l'avis en attente est publié seul. */
  @Column({ type: 'timestamptz' })
  deadline: Date;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @Column({ type: 'int', default: 0 })
  editCount: number;

  @Column({ type: 'timestamptz', nullable: true })
  editedAt: Date | null;

  /** Signaux de MFC-10B §6 relevés à l'envoi. */
  @Column({ type: 'varchar', length: 30, array: true, default: '{}' })
  anomalies: string[];

  /** Contrôle automatique du texte (D-107) ; null : à faire. */
  @Column({ type: 'timestamptz', nullable: true })
  aiCheckedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  response: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  responseAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  responseEditedAt: Date | null;

  /** PUBLISHED, FLAGGED, HIDDEN ou DELETED, comme l'avis ; null sans réponse. */
  @Column({ type: 'varchar', length: 12, nullable: true })
  responseStatus: ReviewStatus | null;

  @Column({ type: 'timestamptz', nullable: true })
  invitedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  remindedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
