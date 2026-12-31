import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { NextFunction, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { AuthenticatedRequest } from '../../common/auth/auth-user';
import { auditHash, auditInput, FIRST_HASH, objectOf } from './domain/audit-chain';
import { AuditEvent } from './entities/audit.entity';

type Draft = Omit<AuditEvent, 'id' | 'hash' | 'previousHash'>;

/** Lectures journalisées : données personnelles, pièces, exports, journal lui-même (F05, RM10). */
const SENSITIVE_READS =
  /\/(file|files|export|exports|position|conversation|documents|audit|report|reports|statement|users|kyc)(\/|$)/;
const WRITE_ATTEMPTS = 3;

/** Journal des actions d'administration (MFC-13E). */
@Injectable()
export class AuditTrail {
  private readonly logger = new Logger('AuditTrail');
  private pending: Promise<void> = Promise.resolve();

  constructor(@InjectRepository(AuditEvent) private readonly events: Repository<AuditEvent>) {}

  /** L'écriture suit la réponse ; les écritures se suivent pour garder la chaîne. */
  enqueue(draft: Draft): void {
    this.pending = this.pending.then(() => this.write(draft));
  }

  flush(): Promise<void> {
    return this.pending;
  }

  private async write(draft: Draft, attempt = 1): Promise<void> {
    try {
      await this.append(draft);
    } catch (error) {
      if (attempt < WRITE_ATTEMPTS) return this.write(draft, attempt + 1);
      // Dernier recours : la trace part dans le journal technique, jamais perdue en silence.
      this.logger.error(`Trace non enregistrée ${JSON.stringify(draft)} : ${String(error)}`);
    }
  }

  private append(draft: Draft): Promise<void> {
    return this.events.manager.transaction(async (manager) => {
      await manager.query(`SELECT pg_advisory_xact_lock(hashtext('audit_events'))`);
      const [last] = await manager.find(AuditEvent, { order: { id: 'DESC' }, take: 1 });
      const event = { ...draft, previousHash: last?.hash ?? FIRST_HASH };
      await manager.insert(AuditEvent, { ...event, hash: auditHash(event) } as never);
    });
  }
}

@Injectable()
export class AuditMiddleware implements NestMiddleware {
  constructor(private readonly trail: AuditTrail) {}

  use(request: AuthenticatedRequest, response: Response, next: NextFunction): void {
    const correlationId = randomUUID();
    response.setHeader('X-Correlation-Id', correlationId);
    response.on('finish', () => {
      const { statusCode } = response;
      const path = request.originalUrl.split('?')[0];
      const refused = statusCode === 401 || statusCode === 403;
      if (request.method === 'GET' && !refused && !SENSITIVE_READS.test(path)) return;
      const route = (request.route as { path?: string } | undefined)?.path ?? path;
      const input = auditInput({ ...(request.body as object), ...request.query });
      this.trail.enqueue({
        occurredAt: new Date(),
        actorId: request.user?.id ?? null,
        actorRoles: request.user?.roles ?? [],
        action: `${request.method} ${route}`.slice(0, 200),
        module: (path.split('/')[2] ?? '').slice(0, 40),
        objectId: objectOf(request.params),
        input,
        reason: typeof input.reason === 'string' ? input.reason : null,
        statusCode,
        ip: request.ip ?? null,
        userAgent: request.get('user-agent')?.slice(0, 255) ?? null,
        correlationId,
      });
    });
    next();
  }
}
