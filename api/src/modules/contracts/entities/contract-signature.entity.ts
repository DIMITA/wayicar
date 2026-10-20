import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ContractParty } from '../domain/contract-signing';
import { ContractDocument } from './contract-document.entity';

export type AuthenticationMethod = 'SMS_OTP' | 'SESSION';

/**
 * Preuve d'une signature électronique simple (MFC-07B §5, MFC-07G §4) : signataire authentifié,
 * horodatage serveur, empreinte de la version signée, consentement exact. Ajout seul (trigger).
 * IP masquée et appareil seulement : aucune donnée personnelle complète.
 */
@Entity('contract_signatures')
@Index('uq_contract_signatures_party', ['documentId', 'party'], { unique: true })
export class ContractSignature {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  documentId: string;

  @ManyToOne(() => ContractDocument, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'documentId' })
  document?: ContractDocument;

  @Column({ type: 'uuid' })
  signerId: string;

  @Column({ type: 'varchar', length: 10 })
  party: ContractParty;

  @Column({ type: 'varchar', length: 200 })
  signerName: string;

  @Column({ type: 'timestamptz' })
  signedAt: Date;

  @Column({ type: 'char', length: 64 })
  documentSha256: string;

  @Column({ type: 'varchar', length: 10 })
  level: 'SIMPLE';

  @Column({ type: 'varchar', length: 10 })
  authenticationMethod: AuthenticationMethod;

  @Column({ type: 'varchar', length: 30, nullable: true })
  phoneMasked: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  otpVerifiedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  sessionId: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ipMasked: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  userAgent: string | null;

  /** Texte exact du consentement donné (MFC-07G §4 « Consentement »). */
  @Column({ type: 'text' })
  consentText: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
