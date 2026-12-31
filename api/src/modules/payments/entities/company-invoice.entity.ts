import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Company } from '../../companies/entities/company.entity';

export interface CompanyInvoiceLine {
  /** Écriture du journal, facturée une seule fois. */
  entryId: string;
  bookingReference: string | null;
  driver: string | null;
  /** Négatif : caution rendue ou remboursement. */
  amount: number;
  at: string;
}

/** Facture mensuelle d'une entreprise (D-105) : ses locations, cautions et remboursements. */
@Entity('company_invoices')
@Index(['companyId', 'issuedAt'])
export class CompanyInvoice {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  companyId: string;

  @ManyToOne(() => Company, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'companyId' })
  company?: Company;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 30 })
  number: string;

  @Column({ type: 'int' })
  amount: number;

  @Column({ type: 'jsonb' })
  lines: CompanyInvoiceLine[];

  @Column({ type: 'timestamptz' })
  issuedAt: Date;

  @Column({ type: 'timestamptz' })
  dueAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  overdueNotifiedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  /** Référence du virement, ou WALLET. */
  @Column({ type: 'varchar', length: 100, nullable: true })
  paymentReference: string | null;

  @Column({ type: 'uuid', nullable: true })
  paidBy: string | null;
}
