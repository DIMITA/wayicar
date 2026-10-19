import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { IdentityDocumentKind, KycDocumentStatus, KycDocumentType } from '../domain/kyc-documents';

/**
 * Pièce KYC versionnée. Le numéro du document n'est stocké qu'en empreinte HMAC (détection des
 * doublons) et en 4 derniers caractères ; les images sont chiffrées dans le stockage privé.
 */
@Entity('kyc_documents')
@Index(['userId', 'type', 'status'])
@Index(['documentNumberHash'])
export class KycDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'varchar', length: 20 })
  type: KycDocumentType;

  @Column({ type: 'varchar', length: 20 })
  status: KycDocumentStatus;

  @Column({ type: 'varchar', length: 30, nullable: true })
  kind: IdentityDocumentKind | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  documentNumberHash: string | null;

  @Column({ type: 'varchar', length: 4, nullable: true })
  documentNumberLast4: string | null;

  @Column({ type: 'char', length: 2, nullable: true })
  issuingCountry: string | null;

  @Column({ type: 'char', length: 2, nullable: true })
  nationality: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  firstName: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  lastName: string | null;

  @Column({ type: 'date', nullable: true })
  birthDate: string | null;

  @Column({ type: 'date', nullable: true })
  issueDate: string | null;

  @Column({ type: 'date', nullable: true })
  expiryDate: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  issuingAuthority: string | null;

  @Column({ type: 'varchar', length: 5, array: true, default: '{}' })
  categories: string[];

  @Column({ type: 'varchar', length: 255, nullable: true })
  restrictions: string | null;

  @Column({ type: 'varchar', length: 120 })
  frontKey: string;

  @Column({ type: 'varchar', length: 30 })
  frontMime: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  backKey: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  backMime: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;
}
