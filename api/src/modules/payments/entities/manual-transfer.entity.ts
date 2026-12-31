import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { ProviderOperation } from '../providers/payment-provider';

export enum ManualTransferStatus {
  /** À exécuter dans le tableau de bord du prestataire. */
  Todo = 'TODO',
  /** Exécuté selon un membre du staff ; un autre doit le confirmer. */
  Declared = 'DECLARED',
  Confirmed = 'CONFIRMED',
  /** Impossible (numéro invalide…) : l'opération passe en échec. */
  Failed = 'FAILED',
}

/** Virement fait à la main par le staff : versement ou remboursement que l'API du PSP ne sait pas faire. */
@Entity('manual_transfers')
@Check('ck_manual_transfers_amount', `"amount" > 0`)
@Check('ck_manual_transfers_two_people', `"confirmedBy" IS NULL OR "confirmedBy" <> "declaredBy"`)
@Index('uq_manual_transfers_external_reference', ['externalReference'], {
  unique: true,
  where: `"externalReference" IS NOT NULL`,
})
@Index(['status', 'createdAt'])
export class ManualTransfer {
  /** Identifiant du versement ou de la part de remboursement. */
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ type: 'varchar', length: 20 })
  operation: ProviderOperation;

  @Column({ type: 'varchar', length: 20 })
  status: ManualTransferStatus;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'varchar', length: 100, nullable: true })
  chargeReference: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  operator: string | null;

  /** Titulaire du compte : la banque le demande pour un virement. */
  @Column({ type: 'varchar', length: 100, nullable: true })
  holderName: string | null;

  /** Numéro ou IBAN du bénéficiaire : IV | tag | chiffré, en base64. */
  @Column({ type: 'text', nullable: true })
  phoneEncrypted: string | null;

  /** Référence de l'opération chez le prestataire, saisie par le staff. */
  @Column({ type: 'varchar', length: 100, nullable: true })
  externalReference: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  failureReason: string | null;

  @Column({ type: 'uuid', nullable: true })
  declaredBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  declaredAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  confirmedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
