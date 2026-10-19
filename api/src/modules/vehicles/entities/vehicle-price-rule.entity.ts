import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PriceRuleKind } from '../domain/vehicle-pricing';
import { Vehicle } from './vehicle.entity';

/** Tarif saisonnier ou promotion sur une période de dates locales incluses (MFC-03E). */
@Entity('vehicle_price_rules')
@Index(['vehicleId', 'kind'])
export class VehiclePriceRule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @Column({ type: 'varchar', length: 20 })
  kind: PriceRuleKind;

  @Column({ type: 'varchar', length: 100, nullable: true })
  label: string | null;

  @Column({ type: 'date' })
  startDate: string;

  @Column({ type: 'date' })
  endDate: string;

  @Column({ type: 'int', nullable: true })
  dailyPrice: number | null;

  @Column({ type: 'smallint', nullable: true })
  discountPercent: number | null;

  /** Désactivation forcée par l'administration (MFC-03E §9). */
  @Column({ type: 'timestamptz', nullable: true })
  suspendedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  suspendedBy: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
