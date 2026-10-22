import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { Clock } from '../clock/clock';
import { ReplayDecision, replayDecision } from './idempotency';
import { IdempotencyKey } from './idempotency-key.entity';

export interface IdempotencyScope {
  userId: string;
  route: string;
  key: string;
}

export type Begun =
  | { decision: 'PROCEED'; id: string }
  | { decision: Exclude<ReplayDecision, 'REPLAY'> }
  | { decision: 'REPLAY'; status: number; body: unknown };

const PURGE_BATCH = 100;

@Injectable()
export class IdempotencyStore {
  constructor(
    @InjectRepository(IdempotencyKey) private readonly keys: Repository<IdempotencyKey>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /**
   * Réserve la clé (insertion atomique) ou lit la réponse déjà enregistrée. Une clé expirée, ou
   * restée « en cours » au-delà du délai (processus interrompu), est libérée.
   */
  async begin(scope: IdempotencyScope, requestHash: string): Promise<Begun> {
    const now = this.clock.now();
    await this.release(scope, now);
    const expiresAt = new Date(
      now.getTime() + this.settings.get('idempotency.ttlHours') * 3_600_000,
    );
    const inserted = await this.keys
      .createQueryBuilder()
      .insert()
      .values({ ...scope, requestHash, status: 'IN_PROGRESS', createdAt: now, expiresAt })
      .orIgnore()
      .returning(['id'])
      .execute();
    const id = (inserted.raw as { id: string }[])[0]?.id;
    if (id) return { decision: 'PROCEED', id };
    const existing = await this.keys.findOneByOrFail({ ...scope });
    const decision = replayDecision(existing, requestHash);
    if (decision !== 'REPLAY') return { decision };
    return { decision, status: existing.responseStatus!, body: existing.responseBody };
  }

  /** La réponse est mémorisée telle qu'envoyée au client (sérialisation JSON). */
  async complete(id: string, status: number, body: unknown): Promise<void> {
    await this.keys.query(
      `UPDATE idempotency_keys
          SET status = 'COMPLETED', "responseStatus" = $2, "responseBody" = $3::jsonb
        WHERE id = $1`,
      [id, status, JSON.stringify(body ?? null)],
    );
  }

  /** Requête en échec : rien n'est mémorisé, le client peut réessayer avec la même clé. */
  async abandon(id: string): Promise<void> {
    await this.keys.delete({ id });
  }

  private async release(scope: IdempotencyScope, now: Date): Promise<void> {
    const stale = new Date(
      now.getTime() - this.settings.get('idempotency.inProgressTimeoutSeconds') * 1000,
    );
    await this.keys.query(
      `DELETE FROM idempotency_keys
        WHERE ("userId" = $1 AND route = $2 AND key = $3
               AND ("expiresAt" <= $4 OR (status = 'IN_PROGRESS' AND "createdAt" <= $5)))
           OR id IN (SELECT id FROM idempotency_keys WHERE "expiresAt" <= $4 LIMIT ${PURGE_BATCH})`,
      [scope.userId, scope.route, scope.key, now, stale],
    );
  }
}
