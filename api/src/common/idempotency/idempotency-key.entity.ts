import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import type { IdempotencyStatus } from './idempotency';

/**
 * Réponse mémorisée d'une requête envoyée avec l'en-tête Idempotency-Key : même clé, même
 * utilisateur, même route (chemin concret) dans la fenêtre `idempotency.ttlHours`.
 */
@Entity('idempotency_keys')
@Index('uq_idempotency_keys_scope', ['userId', 'route', 'key'], { unique: true })
@Index(['expiresAt'])
export class IdempotencyKey {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  /** Méthode et chemin concret, ex. « POST /me/vehicles/<id>/photos ». */
  @Column({ type: 'varchar', length: 200 })
  route: string;

  @Column({ type: 'varchar', length: 100 })
  key: string;

  @Column({ type: 'char', length: 64 })
  requestHash: string;

  @Column({ type: 'varchar', length: 12 })
  status: IdempotencyStatus;

  @Column({ type: 'smallint', nullable: true })
  responseStatus: number | null;

  @Column({ type: 'jsonb', nullable: true })
  responseBody: unknown;

  @Column({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;
}
