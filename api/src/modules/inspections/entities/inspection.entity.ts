import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { FuelLevel } from '../domain/inspection-checklist';
import { InspectionParty, InspectionStatus } from '../domain/inspection-signing';

export type InspectionPhase = 'CHECK_IN' | 'CHECK_OUT';

export interface InspectionSignature {
  party: InspectionParty;
  userId: string;
  version: number;
  signedAt: string;
  latitude: number | null;
  longitude: number | null;
}

export interface InspectionRefusal {
  party: InspectionParty;
  reason: string;
  refusedAt: string;
}

/**
 * État des lieux d'entrée ou de sortie (MFC-08A, MFC-08B), un par phase et par réservation.
 * Immuable après validation (MFC-08 §6) : seule l'administration le corrige, en le traçant.
 */
@Entity('inspections')
@Index(['bookingId', 'phase'], { unique: true })
@Index(['status', 'updatedAt'])
export class Inspection {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  bookingId: string;

  @Column({ type: 'varchar', length: 10 })
  phase: InspectionPhase;

  @Column({ type: 'varchar', length: 20 })
  status: InspectionStatus;

  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ type: 'int', nullable: true })
  mileageKm: number | null;

  @Column({ type: 'varchar', length: 16, nullable: true })
  fuelLevel: FuelLevel | null;

  /** Clés, papiers et accessoires présents (codes de `inspections.accessoryCatalog`). */
  @Column({ type: 'varchar', length: 40, array: true, default: '{}' })
  accessories: string[];

  @Column({ type: 'jsonb', default: {} })
  notes: Partial<Record<InspectionParty, string>>;

  @Column({ type: 'jsonb', default: [] })
  signatures: InspectionSignature[];

  @Column({ type: 'jsonb', nullable: true })
  refusal: InspectionRefusal | null;

  @Column({ type: 'uuid' })
  openedById: string;

  /** Première signature : au retour, heure de restitution retenue pour le retard (D-054). */
  @Column({ type: 'timestamptz', nullable: true })
  firstSignedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  validatedAt: Date | null;

  /** Empreinte du contenu validé (relevés, dommages, empreintes des médias, signatures). */
  @Column({ type: 'char', length: 64, nullable: true })
  contentSha256: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  archivedAt: Date | null;

  /** Photos et textes effacés à la fin de la conservation (D-106). */
  @Column({ type: 'timestamptz', nullable: true })
  purgedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
