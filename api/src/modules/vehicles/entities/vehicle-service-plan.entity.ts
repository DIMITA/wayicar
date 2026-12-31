import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Vehicle } from './vehicle.entity';

/** Entretien périodique : vidange, pneus, courroie… (MFC-12I). */
@Entity('vehicle_service_plans')
@Index(['vehicleId'])
export class VehicleServicePlan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @Column({ type: 'varchar', length: 80 })
  label: string;

  @Column({ type: 'smallint', nullable: true })
  everyMonths: number | null;

  @Column({ type: 'int', nullable: true })
  everyKm: number | null;

  @Column({ type: 'date' })
  lastDoneOn: string;

  @Column({ type: 'int', nullable: true })
  lastDoneKm: number | null;

  /** Rappel de l'échéance en cours ; effacé quand l'entretien est fait. */
  @Column({ type: 'timestamptz', nullable: true })
  remindedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
