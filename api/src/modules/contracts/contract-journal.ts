import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { maskIp } from '../../common/masking/mask';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { ContractEvent, ContractEventType } from './entities/contract-event.entity';

export interface Actor {
  id: string | null;
  /** RENTER, OWNER, SUPPORT, ADMIN ou SYSTEM. */
  role: string;
  client?: ClientContext | null;
}

export const SYSTEM: Actor = { id: null, role: 'SYSTEM' };

export interface JournalEntry {
  contractId: string;
  documentId?: string | null;
  type: ContractEventType;
  actor: Actor;
  details?: Record<string, unknown>;
}

const NO_CLIENT: ClientContext = { ip: null, userAgent: null };

/**
 * Journal d'audit des contrats (ajout seul) et, pour les actions sensibles, journal de sécurité.
 * IP masquée seulement ; jamais de code OTP ni de numéro complet.
 */
@Injectable()
export class ContractJournal {
  private readonly logger = new Logger('Contracts');

  constructor(
    @InjectRepository(ContractEvent) private readonly events: Repository<ContractEvent>,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  async record(entry: JournalEntry, manager?: EntityManager): Promise<void> {
    const repository = manager?.getRepository(ContractEvent) ?? this.events;
    await repository.save(
      repository.create({
        contractId: entry.contractId,
        documentId: entry.documentId ?? null,
        type: entry.type,
        actorId: entry.actor.id,
        actorRole: entry.actor.role,
        ipMasked: maskIp(entry.actor.client?.ip ?? null),
        details: entry.details ?? {},
      }),
    );
  }

  async security(
    type: SecurityEventType,
    actor: Actor,
    metadata: Record<string, unknown>,
    result: 'SUCCESS' | 'FAILURE' = 'SUCCESS',
  ): Promise<void> {
    await this.securityEvents.record({
      type,
      userId: actor.id,
      actorId: actor.id ?? undefined,
      client: actor.client ?? NO_CLIENT,
      result,
      metadata,
    });
  }

  /** Alerte technique (SIG-007, PRV-001) : journal applicatif et journal de sécurité. */
  async alert(type: SecurityEventType, metadata: Record<string, unknown>): Promise<void> {
    this.logger.error(`${type} ${JSON.stringify(metadata)}`);
    await this.security(type, SYSTEM, metadata, 'FAILURE');
  }
}
