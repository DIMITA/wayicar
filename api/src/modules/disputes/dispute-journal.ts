import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { maskIp } from '../../common/masking/mask';
import { DisputeEvent, DisputeEventType } from './entities/dispute-event.entity';
import type { DisputeActorRole } from './entities/dispute.entity';

export interface Actor {
  id: string | null;
  role: DisputeActorRole;
  client?: ClientContext | null;
}

export const SYSTEM: Actor = { id: null, role: 'SYSTEM' };

export const isStaff = (actor: Actor) => actor.role === 'SUPPORT' || actor.role === 'ADMIN';

/** Événements que les parties voient dans la chronologie de leur dossier. */
export const PUBLIC_EVENTS: readonly DisputeEventType[] = [
  'OPENED',
  'QUALIFIED',
  'ASSIGNED',
  'REJECTED',
  'INFO_REQUESTED',
  'INFO_PROVIDED',
  'INFO_EXPIRED',
  'MEDIATION_STARTED',
  'SUSPENDED',
  'RESUMED',
  'DECISION_VALIDATED',
  'DECISION_CANCELLED',
  'DECISION_ACCEPTED',
  'APPEALED',
  'APPEAL_DECIDED',
  'AGREEMENT_LAPSED',
  'EXECUTED',
  'INSURER_NOTIFIED',
  'INSURER_ANSWERED',
  'CLOSED',
];

/** Journal du dossier : ajout seul (trigger), IP masquée (MFC-11E §6). */
@Injectable()
export class DisputeJournal {
  constructor(@InjectRepository(DisputeEvent) private readonly events: Repository<DisputeEvent>) {}

  async record(
    disputeId: string,
    type: DisputeEventType,
    actor: Actor,
    details: Record<string, unknown> = {},
    manager?: EntityManager,
  ): Promise<void> {
    const repository = manager?.getRepository(DisputeEvent) ?? this.events;
    await repository.save(
      repository.create({
        disputeId,
        type,
        actorId: actor.id,
        actorRole: actor.role,
        ipMasked: maskIp(actor.client?.ip ?? null),
        details,
      }),
    );
  }

  of(disputeId: string): Promise<DisputeEvent[]> {
    return this.events.find({ where: { disputeId }, order: { occurredAt: 'ASC' } });
  }
}
