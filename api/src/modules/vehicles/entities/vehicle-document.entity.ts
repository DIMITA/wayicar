import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { VehicleDocumentStatus, VehicleDocumentType } from '../domain/vehicle-documents';
import { Vehicle } from './vehicle.entity';

/**
 * Document administratif versionné (MFC-03B). Les fichiers sont chiffrés dans le stockage privé ;
 * une nouvelle version passe la précédente en REPLACED à sa validation.
 */
@Entity('vehicle_documents')
@Index(['vehicleId', 'type', 'status'])
@Index(['status', 'expiryDate'])
export class VehicleDocument {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @Column({ type: 'varchar', length: 30 })
  type: VehicleDocumentType;

  @Column({ type: 'varchar', length: 20 })
  status: VehicleDocumentStatus;

  @Column({ type: 'varchar', length: 60, nullable: true })
  documentNumber: string | null;

  /** Titulaire inscrit sur la carte grise, comparé au propriétaire (MFC-02E). */
  @Column({ type: 'varchar', length: 150, nullable: true })
  holderName: string | null;

  @Column({ type: 'date', nullable: true })
  issueDate: string | null;

  @Column({ type: 'date', nullable: true })
  expiryDate: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  issuingAuthority: string | null;

  @Column({ type: 'varchar', length: 120 })
  frontKey: string;

  @Column({ type: 'varchar', length: 30 })
  frontMime: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  backKey: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  backMime: string | null;

  @Column({ type: 'uuid' })
  uploadedBy: string;

  @Column({ type: 'uuid', nullable: true })
  reviewedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;

  @Column({ type: 'varchar', length: 40, nullable: true })
  rejectionReason: string | null;

  /** Message au propriétaire : motif de refus ou demande de remplacement. */
  @Column({ type: 'text', nullable: true })
  reviewMessage: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  replacementRequestedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  expiryReminderSentAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
