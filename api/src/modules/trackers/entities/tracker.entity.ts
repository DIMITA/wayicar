import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Vehicle } from '../../vehicles/entities/vehicle.entity';
import { PositionPurpose } from '../domain/tracker-access';

export enum TrackerStatus {
  /** Pose demandée par le propriétaire. */
  Requested = 'REQUESTED',
  /** Identifiant enregistré par l'équipe. */
  Installed = 'INSTALLED',
  Active = 'ACTIVE',
  Disabled = 'DISABLED',
  Removed = 'REMOVED',
}

@Entity('vehicle_trackers')
@Index('uq_vehicle_trackers_live', ['vehicleId'], {
  unique: true,
  where: `status <> 'REMOVED'`,
})
export class VehicleTracker {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @Column({ type: 'varchar', length: 10 })
  status: TrackerStatus;

  /** Identifiant chez le fournisseur du boîtier ; vu de l'équipe seulement. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  deviceId: string | null;

  /** Le propriétaire accepte la pose et s'engage à informer ses locataires. */
  @Column({ type: 'timestamptz' })
  ownerConsentAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  removedAt: Date | null;
}

/** Chaque lecture de position, en ajout seul. La position lue n'est pas conservée. */
@Entity('tracker_accesses')
@Index(['vehicleId', 'occurredAt'])
@Index(['bookingId'])
export class TrackerAccess {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  /** Location en cours au moment de la lecture. */
  @Column({ type: 'uuid', nullable: true })
  bookingId: string | null;

  @Column({ type: 'uuid' })
  actorId: string;

  @Column({ type: 'boolean' })
  staff: boolean;

  @Column({ type: 'varchar', length: 20 })
  purpose: PositionPurpose;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reason: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  occurredAt: Date;
}
