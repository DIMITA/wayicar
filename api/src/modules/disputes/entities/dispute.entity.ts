import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DecisionType } from '../domain/dispute-decision';
import { Priority, Severity } from '../domain/dispute-qualification';
import { DisputeStatus } from '../domain/dispute-status';

export type DisputeSource = 'MANUAL' | 'RETURN_CLAIM';
/** RENTER, OWNER, SUPPORT, ADMIN ou SYSTEM. */
export type DisputeActorRole = 'RENTER' | 'OWNER' | 'SUPPORT' | 'ADMIN' | 'SYSTEM';
export type DisputeParty = 'RENTER' | 'OWNER';
/** Partie(s) dont un complément est attendu. */
export type InfoTarget = DisputeParty | 'BOTH';
/** MFC-11E §7 ; « Expiré » se confond avec l'anonymisation en fin de conservation (D-083). */
export type ArchiveStatus = 'ACTIVE' | 'ARCHIVED' | 'RESTORED' | 'ANONYMIZED';

const int = { type: 'integer' as const, nullable: true };
const at = { type: 'timestamptz' as const, nullable: true };

/**
 * Dossier de litige (MFC-11) : un seul dossier actif par réservation (D-078), qui porte la
 * qualification, l'instruction, la décision et son exécution. La réservation porte le statut
 * DISPUTED et gèle la caution (MFC-05H) ; la décision lui est appliquée par BookingDisputeService.
 */
@Entity('disputes')
@Index('uq_disputes_reference', ['reference'], { unique: true })
@Index('uq_disputes_booking_active', ['bookingId'], { unique: true, where: `"status" <> 'CLOSED'` })
@Index(['status', 'slaDueAt'])
@Index(['bookingId', 'createdAt'])
@Index(['renterId', 'createdAt'])
@Index(['ownerId', 'createdAt'])
export class Dispute {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** Identifiant unique communiqué aux parties (MFC-11A §11), par exemple LIT-7KQ2MX. */
  @Column({ type: 'varchar', length: 12 })
  reference: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @Column({ type: 'uuid' })
  renterId: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @Column({ type: 'uuid', nullable: true })
  openedById: string | null;

  @Column({ type: 'varchar', length: 10 })
  openedByRole: DisputeActorRole;

  @Column({ type: 'varchar', length: 12 })
  source: DisputeSource;

  @Column({ type: 'varchar', length: 20 })
  category: string;

  @Column({ type: 'varchar', length: 10 })
  severity: Severity;

  @Column({ type: 'varchar', length: 10 })
  priority: Priority;

  @Column({ type: 'boolean' })
  autoQualified: boolean;

  @Column({ type: 'text' })
  description: string;

  /** Montant réclamé (frais du retour contestés, ou demande du propriétaire), FCFA. */
  @Column(int)
  claimedAmount: number | null;

  /** Caution de la réservation à l'ouverture. */
  @Column({ type: 'integer' })
  depositAmount: number;

  @Column({ type: 'varchar', length: 20 })
  status: DisputeStatus;

  @Column({ type: 'uuid', nullable: true })
  assigneeId: string | null;

  @Column(at)
  qualifiedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  qualifiedById: string | null;

  @Column(at)
  slaDueAt: Date | null;

  /** Temps restant gelé pendant une suspension. */
  @Column(int)
  slaRemainingSeconds: number | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  resumeStatus: DisputeStatus | null;

  @Column({ type: 'text', nullable: true })
  suspensionReason: string | null;

  @Column({ type: 'integer', default: 0 })
  escalationLevel: number;

  @Column(at)
  escalatedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  infoRequest: string | null;

  @Column({ type: 'varchar', length: 6, nullable: true })
  infoFrom: InfoTarget | null;

  @Column(at)
  infoDueAt: Date | null;

  @Column({ type: 'jsonb', default: [] })
  infoAnsweredBy: DisputeParty[];

  @Column({ type: 'varchar', length: 20, nullable: true })
  recommendedType: DecisionType | null;

  @Column(int)
  recommendedCompensation: number | null;

  @Column(int)
  recommendedRefund: number | null;

  @Column({ type: 'text', nullable: true })
  recommendationReason: string | null;

  @Column({ type: 'uuid', nullable: true })
  recommendedById: string | null;

  @Column(at)
  recommendedAt: Date | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  decisionType: DecisionType | null;

  @Column(int)
  ownerCompensation: number | null;

  @Column(int)
  retainedDepositAmount: number | null;

  /** Reste dû au-delà de la caution (D-055), à recouvrer par le support. */
  @Column(int)
  outstandingAmount: number | null;

  @Column(int)
  renterRefundAmount: number | null;

  @Column({ type: 'text', nullable: true })
  decisionReason: string | null;

  @Column({ type: 'uuid', nullable: true })
  decidedById: string | null;

  @Column(at)
  decidedAt: Date | null;

  /** Décision sur recours : définitive, exécutée aussitôt. */
  @Column({ type: 'boolean', default: false })
  final: boolean;

  @Column(at)
  appealDeadline: Date | null;

  @Column(at)
  renterAcceptedAt: Date | null;

  @Column(at)
  ownerAcceptedAt: Date | null;

  @Column({ type: 'integer', default: 0 })
  appeals: number;

  @Column({ type: 'varchar', length: 6, nullable: true })
  appealedBy: DisputeParty | null;

  @Column({ type: 'text', nullable: true })
  appealReason: string | null;

  @Column(at)
  appealedAt: Date | null;

  /** Statut décidé avant le recours, rétabli quand le recours confirme la décision. */
  @Column({ type: 'varchar', length: 20, nullable: true })
  appealedStatus: DisputeStatus | null;

  @Column(at)
  executedAt: Date | null;

  /** Échec de paiement (MFC-11D §8) : la décision reste à exécuter. */
  @Column({ type: 'text', nullable: true })
  executionError: string | null;

  /** Opérations de MFC-06 issues de la décision (restitution, remboursement). */
  @Column({ type: 'jsonb', default: [] })
  paymentIds: string[];

  @Column(at)
  closedAt: Date | null;

  @Column({ type: 'varchar', length: 10, default: 'ACTIVE' })
  archiveStatus: ArchiveStatus;

  @Column(at)
  archivedAt: Date | null;

  @Column(at)
  anonymizedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
