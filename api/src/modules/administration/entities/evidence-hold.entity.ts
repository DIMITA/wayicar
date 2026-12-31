import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export enum HeldObject {
  User = 'USER',
  Vehicle = 'VEHICLE',
  Booking = 'BOOKING',
  Dispute = 'DISPUTE',
}

/** Gel de preuves (MFC-13E) : tant qu'il court, l'objet ne peut être ni supprimé ni purgé. */
@Entity('evidence_holds')
@Index('uq_evidence_holds_active', ['objectId'], { unique: true, where: '"liftedAt" IS NULL' })
export class EvidenceHold {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 20 })
  objectType: HeldObject;

  @Column({ type: 'uuid' })
  objectId: string;

  @Column({ type: 'varchar', length: 500 })
  reason: string;

  @Column({ type: 'uuid' })
  placedBy: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  liftedAt: Date | null;

  @Column({ type: 'uuid', nullable: true })
  liftedBy: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  liftReason: string | null;
}
