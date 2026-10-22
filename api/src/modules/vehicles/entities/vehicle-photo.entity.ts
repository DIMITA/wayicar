import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PhotoAngle, VehiclePhotoStatus } from '../domain/vehicle-photos';
import { Vehicle } from './vehicle.entity';

/** Photo publique de l'annonce (MFC-03C). position 0 = photo principale. */
@Entity('vehicle_photos')
@Index(['vehicleId', 'status', 'position'])
@Index(['contentHash'])
export class VehiclePhoto {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @Column({ type: 'varchar', length: 20 })
  status: VehiclePhotoStatus;

  @Column({ type: 'smallint' })
  position: number;

  @Column({ type: 'varchar', length: 20, nullable: true })
  angle: PhotoAngle | null;

  @Column({ type: 'varchar', length: 120 })
  storageKey: string;

  @Column({ type: 'varchar', length: 500 })
  url: string;

  /**
   * Photo refusée ou retirée : fichier déplacé hors du dossier public, dans le stockage privé
   * chiffré (historique conservé). null tant que la photo est servie publiquement.
   */
  @Column({ type: 'varchar', length: 120, nullable: true })
  withdrawnKey: string | null;

  @Column({ type: 'varchar', length: 30 })
  mime: string;

  @Column({ type: 'int' })
  sizeBytes: number;

  /** SHA-256 du fichier : détection des doublons (MFC-03C §6). */
  @Column({ type: 'char', length: 64 })
  contentHash: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  rejectionReason: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  archivedAt: Date | null;
}
