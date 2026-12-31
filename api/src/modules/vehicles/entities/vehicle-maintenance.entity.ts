import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { MaintenanceState, MaintenanceType } from '../domain/vehicle-maintenance';
import { Vehicle } from './vehicle.entity';

/** Maintenance, incident ou immobilisation (MFC-03H). Bloque le calendrier tant qu'il n'est pas clos. */
@Entity('vehicle_maintenances')
@Index(['vehicleId', 'state'])
export class VehicleMaintenance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @Column({ type: 'varchar', length: 40 })
  type: MaintenanceType;

  @Column({ type: 'varchar', length: 20 })
  state: MaintenanceState;

  @Column({ type: 'timestamptz' })
  startAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  endAt: Date | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'text', nullable: true })
  resolution: string | null;

  /** Suivi des dépenses (MFC-12I). */
  @Column({ type: 'int', nullable: true })
  cost: number | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  provider: string | null;

  @Column({ type: 'int', nullable: true })
  mileageKm: number | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  invoiceKey: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  invoiceMime: string | null;

  @Column({ type: 'uuid' })
  createdBy: string;

  @Column({ type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  closedBy: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
