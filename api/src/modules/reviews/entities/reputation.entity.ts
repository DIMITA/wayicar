import { Column, Entity, Index, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';
import type { Distribution, ReputationSummary } from '../domain/reputation';
import { Badge, ReputationStatus } from '../domain/reputation';

/** OWNER et RENTER : une personne selon son rôle ; VEHICLE : un véhicule. */
export type ReputationSubject = 'OWNER' | 'RENTER' | 'VEHICLE';

/** Réputation calculée (MFC-10B), recalculée à chaque avis publié, modifié ou modéré. */
@Entity('reputations')
@Index(['computedAt'])
export class Reputation {
  @PrimaryColumn({ type: 'varchar', length: 8 })
  subjectType: ReputationSubject;

  @PrimaryColumn({ type: 'uuid' })
  subjectId: string;

  @Column({ type: 'int', default: 0 })
  count: number;

  @Column({ type: 'numeric', precision: 3, scale: 2, nullable: true, transformer: decimal() })
  average: number | null;

  @Column({ type: 'numeric', precision: 3, scale: 2, nullable: true, transformer: decimal() })
  weightedScore: number | null;

  @Column({ type: 'jsonb' })
  distribution: Distribution;

  @Column({ type: 'jsonb', default: {} })
  criteria: ReputationSummary['criteria'];

  @Column({ type: 'varchar', length: 20, array: true, default: '{}' })
  badges: Badge[];

  @Column({ type: 'varchar', length: 12 })
  status: ReputationStatus;

  /** Dossiers d'anomalie encore ouverts sur la personne ou le véhicule. */
  @Column({ type: 'int', default: 0 })
  anomalies: number;

  @Column({ type: 'int' })
  algorithmVersion: number;

  @Column({ type: 'timestamptz' })
  computedAt: Date;
}

/** Historique de la réputation (MFC-10E §6) : une ligne quand la note, les badges ou le statut changent. */
@Entity('reputation_snapshots')
@Index(['subjectType', 'subjectId', 'recordedAt'])
export class ReputationSnapshot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 8 })
  subjectType: ReputationSubject;

  @Column({ type: 'uuid' })
  subjectId: string;

  @Column({ type: 'int' })
  count: number;

  @Column({ type: 'numeric', precision: 3, scale: 2, nullable: true, transformer: decimal() })
  average: number | null;

  @Column({ type: 'numeric', precision: 3, scale: 2, nullable: true, transformer: decimal() })
  weightedScore: number | null;

  @Column({ type: 'varchar', length: 20, array: true, default: '{}' })
  badges: Badge[];

  @Column({ type: 'varchar', length: 12 })
  status: ReputationStatus;

  @Column({ type: 'varchar', length: 20 })
  reason: string;

  @Column({ type: 'timestamptz' })
  recordedAt: Date;
}

function decimal() {
  return {
    to: (value: number | null) => value,
    from: (value: string | null) => (value === null ? null : Number(value)),
  };
}
