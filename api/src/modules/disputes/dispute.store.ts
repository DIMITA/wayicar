import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ArrayContains, EntityManager, Repository } from 'typeorm';
import { User, UserRole } from '../users/entities/user.entity';
import { DisputeAction, DisputeStatus, nextDisputeStatus } from './domain/dispute-status';
import { applyDisputeRule, disputeNotFound, statusChanged } from './disputes.errors';
import { Actor, DisputeJournal } from './dispute-journal';
import { DisputeEvidence } from './entities/dispute-evidence.entity';
import { DisputeEventType } from './entities/dispute-event.entity';
import { DisputeMessage } from './entities/dispute-message.entity';
import { Dispute, DisputeParty } from './entities/dispute.entity';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const newReference = () =>
  `LIT-${Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

export interface MoveCommand {
  dispute: Dispute;
  action: DisputeAction;
  actor: Actor;
  event: DisputeEventType;
  changes?: Partial<Dispute>;
  details?: Record<string, unknown>;
  /** Statut d'arrivée choisi par le service (reprise, issue d'un recours). */
  to?: DisputeStatus;
  alongside?: (manager: EntityManager) => Promise<void>;
}

/** Accès aux dossiers : changements de statut conditionnels et journalisés. */
@Injectable()
export class DisputeStore {
  constructor(
    @InjectRepository(Dispute) readonly disputes: Repository<Dispute>,
    @InjectRepository(DisputeEvidence) readonly evidence: Repository<DisputeEvidence>,
    @InjectRepository(DisputeMessage) readonly messages: Repository<DisputeMessage>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly journal: DisputeJournal,
  ) {}

  async get(id: string, manager?: EntityManager): Promise<Dispute> {
    const repository = manager?.getRepository(Dispute) ?? this.disputes;
    const dispute = await repository.findOneBy({ id });
    if (!dispute) throw disputeNotFound();
    return dispute;
  }

  /**
   * Applique une transition si le dossier n'a pas changé entre-temps (condition sur le statut),
   * et l'inscrit au journal dans la même transaction.
   */
  async move(command: MoveCommand): Promise<Dispute> {
    const { dispute, action } = command;
    const from = dispute.status;
    const next = applyDisputeRule(() => nextDisputeStatus(from, action));
    const to = command.to ?? next ?? from;
    return this.disputes.manager.transaction(async (manager) => {
      const result = await manager.update(
        Dispute,
        { id: dispute.id, status: from },
        { ...command.changes, status: to },
      );
      if (result.affected !== 1) throw statusChanged();
      await this.journal.record(
        dispute.id,
        command.event,
        command.actor,
        { from, to, ...command.details },
        manager,
      );
      await command.alongside?.(manager);
      return this.get(dispute.id, manager);
    });
  }

  partyOf(dispute: Dispute, userId: string): DisputeParty | null {
    if (dispute.renterId === userId) return 'RENTER';
    if (dispute.ownerId === userId) return 'OWNER';
    return null;
  }

  async staffIds(roles: UserRole[] = [UserRole.Admin]): Promise<string[]> {
    const ids = new Set<string>();
    for (const role of roles) {
      const users = await this.users.find({
        where: { roles: ArrayContains([role]) },
        select: { id: true },
      });
      for (const user of users) ids.add(user.id);
    }
    return [...ids];
  }

  async firstName(userId: string | null): Promise<string> {
    if (!userId) return 'Wayicar';
    return (await this.users.findOneBy({ id: userId }))?.firstName ?? 'l’autre partie';
  }

  async isStaffUser(userId: string): Promise<boolean> {
    const user = await this.users.findOneBy({ id: userId });
    return !!user?.roles.some((role) => role === UserRole.Support || role === UserRole.Admin);
  }
}
