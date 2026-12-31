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

export enum BlockSource {
  Manual = 'MANUAL',
  Ical = 'ICAL',
}

/** Blocage manuel du calendrier par le propriétaire (MFC-03D). Période [startAt, endAt[. */
@Entity('vehicle_blocks')
@Index(['vehicleId', 'startAt'])
export class VehicleBlock {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  vehicleId: string;

  @ManyToOne(() => Vehicle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vehicleId' })
  vehicle?: Vehicle;

  @Column({ type: 'timestamptz' })
  startAt: Date;

  @Column({ type: 'timestamptz' })
  endAt: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  note: string | null;

  /** Blocages créés ensemble par une répétition (MFC-12C). */
  @Column({ type: 'uuid', nullable: true })
  @Index()
  seriesId: string | null;

  /** ICAL : importé d'un autre calendrier, remplacé à l'import suivant. */
  @Column({ type: 'varchar', length: 10, default: BlockSource.Manual })
  source: BlockSource;

  @Column({ type: 'uuid' })
  createdBy: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
