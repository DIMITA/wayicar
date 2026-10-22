import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DamageSeverity, DamageStatus, DamageType } from '../domain/damage';
import { InspectionZone } from '../domain/inspection-checklist';
import { InspectionParty } from '../domain/inspection-signing';
import type { InspectionPhase } from './inspection.entity';

/** Dommage ou réserve noté sur un état des lieux (MFC-08E). */
@Entity('inspection_damages')
@Index(['inspectionId'])
@Index(['bookingId', 'phase'])
export class InspectionDamage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  inspectionId: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @Column({ type: 'varchar', length: 10 })
  phase: InspectionPhase;

  @Column({ type: 'varchar', length: 20 })
  type: DamageType;

  @Column({ type: 'varchar', length: 10 })
  severity: DamageSeverity;

  @Column({ type: 'varchar', length: 16 })
  zone: InspectionZone;

  @Column({ type: 'varchar', length: 500 })
  description: string;

  @Column({ type: 'uuid', array: true, default: '{}' })
  mediaIds: string[];

  @Column({ type: 'varchar', length: 12 })
  status: DamageStatus;

  @Column({ type: 'uuid' })
  declaredById: string;

  @Column({ type: 'varchar', length: 10, nullable: true })
  declaredBy: InspectionParty | null;

  /** Coût de réparation estimé par le propriétaire, révisable après expertise (MFC-08E §6). */
  @Column({ type: 'int', nullable: true })
  estimatedAmount: number | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
