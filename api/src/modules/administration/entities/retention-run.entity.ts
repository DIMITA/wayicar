import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/** Trace d'une purge (D-106) : ce qui a été effacé, jamais le contenu. */
@Entity('retention_runs')
export class RetentionRun {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ type: 'timestamptz' })
  ranAt: Date;

  /** Réservations dont les messages ont été effacés. */
  @Column({ type: 'int', default: 0 })
  messages: number;

  /** Réservations dont les photos d'état des lieux ont été effacées. */
  @Column({ type: 'int', default: 0 })
  inspections: number;

  /** Avis dont le texte a été effacé, la note reste. */
  @Column({ type: 'int', default: 0 })
  reviews: number;

  /** Comptes supprimés dont les pièces d'identité ont été effacées. */
  @Column({ type: 'int', default: 0 })
  identities: number;
}
