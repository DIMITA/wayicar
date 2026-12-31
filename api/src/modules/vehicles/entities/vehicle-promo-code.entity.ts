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
import { Vehicle } from './vehicle.entity';

/** Code promo d'un propriétaire, valable sur ses seuls véhicules (MFC-12E). */
@Entity('vehicle_promo_codes')
@Index('uq_vehicle_promo_codes_owner_code', ['ownerId', 'code'], { unique: true })
export class VehiclePromoCode {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner?: User;

  /** null : tous les véhicules du propriétaire. */
  @Column({ type: 'uuid', nullable: true })
  vehicleId: string | null;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @Column({ type: 'varchar', length: 20 })
  code: string;

  @Column({ type: 'smallint' })
  discountPercent: number;

  /** Jours où la réservation peut être faite, dates locales incluses. */
  @Column({ type: 'date' })
  startDate: string;

  @Column({ type: 'date' })
  endDate: string;

  @Column({ type: 'int', nullable: true })
  maxUses: number | null;

  @Column({ type: 'timestamptz', nullable: true })
  disabledAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
