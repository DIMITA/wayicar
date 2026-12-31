import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/** Lien temporaire vers un document (MFC-07E §3, §6). Seule l'empreinte du jeton est gardée. */
@Entity('contract_shares')
export class ContractShare {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  @Index()
  documentId: string;

  @Column({ type: 'uuid' })
  createdBy: string;

  @Column({ type: 'varchar', length: 64, unique: true })
  tokenHash: string;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  revokedAt: Date | null;

  @Column({ type: 'int', default: 0 })
  openings: number;

  @Column({ type: 'timestamptz' })
  createdAt: Date;
}
