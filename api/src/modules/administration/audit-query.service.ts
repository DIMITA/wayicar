import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { toCsv } from '../../common/csv/csv';
import { SecurityEvent } from '../security-events/security-event.entity';
import { AuditTrail } from './audit-trail';
import { AuditQueryDto } from './administration.dto';
import { brokenLink } from './domain/audit-chain';
import { AuditEvent } from './entities/audit.entity';

const EXPORT_LIMIT = 10_000;
const CHECK_BATCH = 2_000;

/** Consultation du journal d'audit (MFC-13E). */
@Injectable()
export class AuditQueryService {
  constructor(
    @InjectRepository(AuditEvent) private readonly events: Repository<AuditEvent>,
    @InjectRepository(SecurityEvent) private readonly security: Repository<SecurityEvent>,
    private readonly trail: AuditTrail,
  ) {}

  async search({ page = 1, pageSize = 50, ...filters }: AuditQueryDto) {
    const [items, total] = await this.filtered(filters)
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();
    return { items, total, page, pageSize };
  }

  async exportCsv(filters: AuditQueryDto): Promise<string> {
    const events = await this.filtered(filters).take(EXPORT_LIMIT).getMany();
    return toCsv(
      [
        'N°',
        'Date',
        'Auteur',
        'Rôles',
        'Action',
        'Objet',
        'Motif',
        'Résultat',
        'Adresse',
        'Requête',
      ],
      events.map((event) => [
        event.id,
        event.occurredAt,
        event.actorId,
        event.actorRoles.join(' '),
        event.action,
        event.objectId,
        event.reason,
        event.statusCode,
        event.ip,
        event.correlationId,
      ]),
    );
  }

  /** Vie d'un dossier : actions de l'équipe et événements de sécurité, du plus récent au plus ancien. */
  async timeline(objectId: string) {
    const take = 200;
    const [actions, events] = await Promise.all([
      this.events.find({ where: { objectId }, order: { id: 'DESC' }, take }),
      this.security.find({ where: { userId: objectId }, order: { occurredAt: 'DESC' }, take }),
    ]);
    return [
      ...actions.map(({ occurredAt, actorId, action, reason, statusCode }) => ({
        source: 'ADMINISTRATION' as const,
        occurredAt,
        actorId,
        action,
        reason,
        success: statusCode < 400,
      })),
      ...events.map(({ occurredAt, actorId, type, result }) => ({
        source: 'SECURITY' as const,
        occurredAt,
        actorId,
        action: type,
        reason: null,
        success: result === 'SUCCESS',
      })),
    ]
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())
      .slice(0, take);
  }

  /** Relit toute la chaîne d'empreintes (F15). */
  async integrity() {
    await this.trail.flush();
    let checked = 0;
    let last: AuditEvent | undefined;
    for (;;) {
      const batch = await this.events.find({
        where: { id: MoreThan(last?.id ?? 0) },
        order: { id: 'ASC' },
        take: CHECK_BATCH,
      });
      const brokenAt = brokenLink(batch, last?.hash);
      if (brokenAt !== null) return { intact: false, checked, brokenAt };
      checked += batch.length;
      last = batch.at(-1) ?? last;
      if (batch.length < CHECK_BATCH) return { intact: true, checked, brokenAt: null };
    }
  }

  private filtered(filters: Omit<AuditQueryDto, 'page' | 'pageSize'>) {
    const query = this.events.createQueryBuilder('e').orderBy('e.id', 'DESC');
    const { actorId, module, objectId, action, correlationId, refused, from, to } = filters;
    if (actorId) query.andWhere('e.actorId = :actorId', { actorId });
    if (module) query.andWhere('e.module = :module', { module });
    if (objectId) query.andWhere('e.objectId = :objectId', { objectId });
    if (action) query.andWhere('strpos(lower(e.action), lower(:action)) > 0', { action });
    if (correlationId) query.andWhere('e.correlationId = :correlationId', { correlationId });
    if (refused) {
      query.andWhere(`e.statusCode ${refused === 'true' ? 'IN' : 'NOT IN'} (401, 403)`);
    }
    if (from) query.andWhere('e.occurredAt >= :from', { from });
    if (to) query.andWhere('e.occurredAt < :to', { to });
    return query;
  }
}
