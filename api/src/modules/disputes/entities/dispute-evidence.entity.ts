import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { EvidenceKind, EvidenceStatus } from '../domain/dispute-evidence';
import type { DisputeActorRole } from './dispute.entity';

export type EvidenceSource = 'UPLOAD' | 'LINKED';

/**
 * Pièce d'un dossier (MFC-11B) : fichier chiffré au repos avec son empreinte, ou rattachement à
 * un document de la plateforme (contrat, état des lieux, paiement). Suppression logique tracée.
 */
@Entity('dispute_evidence')
@Index(['disputeId', 'createdAt'])
@Index('uq_dispute_evidence_sha256', ['disputeId', 'sha256'], {
  unique: true,
  where: `"sha256" IS NOT NULL AND "status" <> 'DELETED'`,
})
@Index('uq_dispute_evidence_linked', ['disputeId', 'linkedId'], {
  unique: true,
  where: `"linkedId" IS NOT NULL`,
})
export class DisputeEvidence {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  disputeId: string;

  @Column({ type: 'varchar', length: 14 })
  kind: EvidenceKind;

  @Column({ type: 'varchar', length: 6 })
  source: EvidenceSource;

  @Column({ type: 'varchar', length: 10 })
  status: EvidenceStatus;

  @Column({ type: 'varchar', length: 255, nullable: true })
  storageKey: string | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  mime: string | null;

  @Column({ type: 'integer', nullable: true })
  bytes: number | null;

  @Column({ type: 'char', length: 64, nullable: true })
  sha256: string | null;

  /** Contrat, état des lieux ou paiement rattaché. */
  @Column({ type: 'uuid', nullable: true })
  linkedId: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  label: string | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  capturedAt: Date | null;

  @Column({ type: 'double precision', nullable: true })
  latitude: number | null;

  @Column({ type: 'double precision', nullable: true })
  longitude: number | null;

  /** null : rattachée par la plateforme. */
  @Column({ type: 'uuid', nullable: true })
  uploadedById: string | null;

  @Column({ type: 'varchar', length: 10 })
  uploaderRole: DisputeActorRole;

  /** Nouvelle version d'une pièce (MFC-11B §3 « historique des versions »). */
  @Column({ type: 'uuid', nullable: true })
  replacesId: string | null;

  @Column({ type: 'uuid', nullable: true })
  reviewedById: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  rejectionReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  deletedById: string | null;

  /** Fichier effacé : suppression définitive par l'administration ou fin de conservation. */
  @Column({ type: 'timestamptz', nullable: true })
  purgedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
