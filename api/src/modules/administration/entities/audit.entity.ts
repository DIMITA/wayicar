import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Action d'administration (MFC-13E F02), en ajout seul. Chaque ligne porte l'empreinte de la
 * précédente : une ligne modifiée ou retirée rompt la chaîne.
 */
@Entity('audit_events')
@Index(['actorId', 'occurredAt'])
@Index(['objectId', 'occurredAt'])
@Index(['occurredAt'])
export class AuditEvent {
  @PrimaryGeneratedColumn('identity', { type: 'int' })
  id: number;

  @Column({ type: 'timestamptz' })
  occurredAt: Date;

  @Column({ type: 'uuid', nullable: true })
  actorId: string | null;

  @Column({ type: 'jsonb' })
  actorRoles: string[];

  /** « POST /admin/users/:id/suspend ». */
  @Column({ type: 'varchar', length: 200 })
  action: string;

  @Column({ type: 'varchar', length: 40 })
  module: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  objectId: string | null;

  /** Corps de la requête, secrets et coordonnées masqués. */
  @Column({ type: 'jsonb' })
  input: Record<string, unknown>;

  @Column({ type: 'varchar', length: 1000, nullable: true })
  reason: string | null;

  @Column({ type: 'smallint' })
  statusCode: number;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ip: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  userAgent: string | null;

  /** Relie les traces d'une même requête (F16). */
  @Column({ type: 'uuid' })
  correlationId: string;

  @Column({ type: 'char', length: 64 })
  previousHash: string;

  @Column({ type: 'char', length: 64 })
  hash: string;
}
