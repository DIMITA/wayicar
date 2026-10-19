import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { VehicleStatus } from '../domain/vehicle-status';

/**
 * Historique des modifications et décisions (MFC-03A, MFC-03G, MFC-03I). Sans clé étrangère pour
 * survivre à la suppression définitive ; un trigger interdit UPDATE et DELETE (historique inviolable).
 */
@Entity('vehicle_history')
@Index(['vehicleId', 'occurredAt'])
export class VehicleHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  /** null : action du système (expiration, contrôle automatique). */
  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @Column({ type: 'varchar', length: 40 })
  action: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  fromStatus: VehicleStatus | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  toStatus: VehicleStatus | null;

  @Column({ type: 'jsonb', default: {} })
  details: Record<string, unknown>;

  @Column({ type: 'varchar', length: 40, nullable: true })
  reason: string | null;

  @Column({ type: 'text', nullable: true })
  comment: string | null;

  @CreateDateColumn({ type: 'timestamptz', default: () => 'clock_timestamp()' })
  occurredAt: Date;
}
