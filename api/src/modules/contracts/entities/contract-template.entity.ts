import type { ContractLanguage } from '../domain/contract-wording';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { TemplateSection } from '../domain/contract-template';
import { TemplateStatus, TemplateType } from '../domain/contract-template';

/** Tous pays de l'UEMOA : modèle utilisé à défaut d'un modèle propre au pays du véhicule. */
export const ALL_COUNTRIES = '*';

/**
 * Modèle de contrat versionné (MFC-07F). Seul un brouillon se modifie ; un trigger PostgreSQL
 * interdit de toucher au contenu d'un modèle soumis, publié ou archivé, et de supprimer un modèle
 * qui n'est pas un brouillon.
 */
@Entity('contract_templates')
@Index('uq_contract_templates_version', ['type', 'countryCode', 'language', 'version'], {
  unique: true,
})
@Index('uq_contract_templates_published', ['type', 'countryCode', 'language'], {
  unique: true,
  where: `status = 'PUBLISHED'`,
})
export class ContractTemplate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  type: TemplateType;

  /** Code pays ISO, ou `*` pour tous les pays. */
  @Column({ type: 'varchar', length: 2 })
  countryCode: string;

  @Column({ type: 'varchar', length: 5 })
  language: ContractLanguage;

  @Column({ type: 'int' })
  version: number;

  @Column({ type: 'varchar', length: 20 })
  status: TemplateStatus;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'jsonb' })
  sections: TemplateSection[];

  /** Modèle par défaut du code, créé automatiquement : à remplacer par un modèle validé. */
  @Column({ type: 'boolean', default: false })
  builtIn: boolean;

  @Column({ type: 'uuid', nullable: true })
  createdById: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  publishedById: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  archivedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  retiredAt: Date | null;

  /** Motif du dernier refus de publication. */
  @Column({ type: 'text', nullable: true })
  reviewComment: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
