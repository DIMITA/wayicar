import type { ContractLanguage } from '../domain/contract-wording';
import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { AmendmentKind, ContractData } from '../domain/contract-data';
import { DocumentKind } from '../domain/contract-deadlines';
import type { IntegrityStatus } from '../domain/contract-integrity';
import { ContractStatus } from '../domain/contract-status';
import type { TemplateSection } from '../domain/contract-template';
import { ContractTemplate } from './contract-template.entity';
import { Contract } from './contract.entity';

/** Avenant : ce qui le distingue des conditions précédentes. */
export interface AmendmentFacts {
  kind: AmendmentKind;
  note: string | null;
  /** Document dont les conditions sont modifiées (dernière version signée). */
  previousDocumentId: string;
  previous: ContractData;
}

export type GenerationReason =
  'BOOKING_CONFIRMED' | 'BOOKING_CHANGED' | 'ADMIN_REGENERATED' | 'ADMIN_AMENDMENT' | 'REISSUED';

/**
 * Une version du contrat (séquence 0) ou d'un avenant (séquence n). Contenu figé et empreinte
 * immuables : un trigger PostgreSQL refuse toute modification des colonnes de contenu, tout retour
 * en arrière d'un document signé et toute suppression (MFC-07 §6, MFC-07D RM « immuables »).
 */
@Entity('contract_documents')
@Index('uq_contract_documents_version', ['contractId', 'sequence', 'version'], { unique: true })
@Index('uq_contract_documents_active', ['contractId', 'sequence'], {
  unique: true,
  where: `status <> 'SUPERSEDED'`,
})
@Index(['renterId', 'generatedAt'])
@Index(['ownerId', 'generatedAt'])
@Index(['status', 'signatureDeadline'])
@Index(['bookingId'])
@Check('ck_contract_documents_sequence', `"sequence" >= 0 AND "version" >= 1`)
export class ContractDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  contractId: string;

  @ManyToOne(() => Contract, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'contractId' })
  contract?: Contract;

  @Column({ type: 'uuid' })
  bookingId: string;

  @Column({ type: 'uuid' })
  renterId: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @Column({ type: 'varchar', length: 12 })
  kind: DocumentKind;

  /** 0 : contrat ; n : avenant n° n (MFC-07C §6). */
  @Column({ type: 'int' })
  sequence: number;

  @Column({ type: 'int' })
  version: number;

  @Column({ type: 'varchar', length: 24 })
  number: string;

  @Column({ type: 'varchar', length: 20 })
  status: ContractStatus;

  @Column({ type: 'uuid' })
  templateId: string;

  @ManyToOne(() => ContractTemplate, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'templateId' })
  template?: ContractTemplate;

  @Column({ type: 'int' })
  templateVersion: number;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  /** Langue du texte signé (MFC-07A). */
  @Column({ type: 'varchar', length: 2, default: 'fr' })
  language: ContractLanguage;

  /** Données figées de la réservation (RG-DOC-01). */
  @Column({ type: 'jsonb' })
  data: ContractData;

  @Column({ type: 'jsonb', nullable: true })
  amendment: AmendmentFacts | null;

  /** Texte rendu, identique au PDF : prévisualisation dans l'application (MFC-07A §3). */
  @Column({ type: 'jsonb' })
  sections: TemplateSection[];

  @Column({ type: 'varchar', length: 120 })
  storageKey: string;

  @Column({ type: 'char', length: 64 })
  sha256: string;

  @Column({ type: 'int' })
  sizeBytes: number;

  @Column({ type: 'timestamptz' })
  generatedAt: Date;

  /** null : génération automatique. */
  @Column({ type: 'uuid', nullable: true })
  generatedById: string | null;

  @Column({ type: 'varchar', length: 30 })
  generationReason: GenerationReason;

  @Column({ type: 'text', nullable: true })
  generationComment: string | null;

  /** Version remplacée par celle-ci. */
  @Column({ type: 'uuid', nullable: true })
  supersedesId: string | null;

  @Column({ type: 'timestamptz' })
  signatureDeadline: Date;

  @Column({ type: 'timestamptz', nullable: true })
  reminderSentAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  signedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  refusedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  refusedById: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  refusalReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  expiredAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  cancellationReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  supersededAt: Date | null;

  /** Document scellé : PDF présenté + certificat de signature (MFC-07G §5.7). */
  @Column({ type: 'varchar', length: 120, nullable: true })
  signedStorageKey: string | null;

  @Column({ type: 'char', length: 64, nullable: true })
  signedSha256: string | null;

  @Column({ type: 'int', nullable: true })
  signedSizeBytes: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  sealedAt: Date | null;

  /** Échéance de conservation (MFC-07D §6) ; aucune suppression avant (MFC-07G RM-08). */
  @Column({ type: 'date', nullable: true })
  retentionUntil: string | null;

  @Column({ type: 'varchar', length: 10, nullable: true })
  integrityStatus: IntegrityStatus | null;

  @Column({ type: 'timestamptz', nullable: true })
  integrityCheckedAt: Date | null;

  /** Dernier échec d'archivage (SIG-007), rejoué par le balayage. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  archivingError: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
