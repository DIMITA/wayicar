import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { InspectionZone } from '../domain/inspection-checklist';
import { MediaKind, MediaStatus } from '../domain/inspection-media';
import { InspectionParty } from '../domain/inspection-signing';

/**
 * Photo ou vidéo d'un état des lieux (MFC-08C), dans le stockage privé chiffré. L'horodatage
 * serveur (`receivedAt`) fait foi ; l'heure et la position du téléphone sont des métadonnées.
 */
@Entity('inspection_media')
@Index(['inspectionId', 'status'])
export class InspectionMedia {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  inspectionId: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @Column({ type: 'varchar', length: 16 })
  zone: InspectionZone;

  @Column({ type: 'varchar', length: 8 })
  kind: MediaKind;

  @Column({ type: 'varchar', length: 12 })
  status: MediaStatus;

  @Column({ type: 'varchar', length: 80 })
  storageKey: string;

  @Column({ type: 'varchar', length: 20 })
  mime: string;

  @Column({ type: 'int' })
  bytes: number;

  @Column({ type: 'int', nullable: true })
  width: number | null;

  @Column({ type: 'int', nullable: true })
  height: number | null;

  @Column({ type: 'char', length: 64 })
  sha256: string;

  @Column({ type: 'timestamptz', nullable: true })
  capturedAt: Date | null;

  @Column({ type: 'timestamptz' })
  receivedAt: Date;

  @Column({ type: 'double precision', nullable: true })
  latitude: number | null;

  @Column({ type: 'double precision', nullable: true })
  longitude: number | null;

  @Column({ type: 'int', nullable: true })
  accuracyM: number | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  device: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  comment: string | null;

  @Column({ type: 'uuid' })
  uploadedById: string;

  /** null : administration. */
  @Column({ type: 'varchar', length: 10, nullable: true })
  uploadedBy: InspectionParty | null;

  @Column({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  deletedById: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  deletionReason: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
