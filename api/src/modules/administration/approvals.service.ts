import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ArrayContains, Not, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { conflict, forbidden, notFound } from '../../common/errors/domain-error';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { User, UserRole, UserStatus } from '../users/entities/user.entity';
import { AdminApproval, ApprovalStatus, ApprovalType } from './entities/approval.entity';

export interface ApprovalContext {
  requestedBy: string;
  decidedBy: string;
  reason: string;
  client: ClientContext;
}

type Executor = (payload: Record<string, unknown>, context: ApprovalContext) => Promise<unknown>;

const LABELS: Record<ApprovalType, string> = {
  [ApprovalType.GrantStaffRole]: 'donner un rôle d’équipe',
  [ApprovalType.RevokeAdminRole]: 'retirer le rôle administrateur',
  [ApprovalType.ChangeSetting]: 'changer un réglage critique',
  [ApprovalType.DeleteAccount]: 'supprimer un compte',
  [ApprovalType.LiftHold]: 'lever un gel de preuves',
};

/**
 * Double validation (MFC-13 §6) : deux administrateurs différents. Tant qu'un seul compte porte le
 * rôle ADMIN, l'opération s'exécute aussitôt, sinon personne ne pourrait nommer le second. Un autre
 * administrateur suspendu compte toujours : le suspendre ne lève pas la double validation.
 */
@Injectable()
export class ApprovalsService {
  private readonly executors = new Map<ApprovalType, Executor>();

  constructor(
    @InjectRepository(AdminApproval) private readonly approvals: Repository<AdminApproval>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly notifications: NotificationService,
  ) {}

  register(type: ApprovalType, execute: Executor): void {
    this.executors.set(type, execute);
  }

  async request(
    type: ApprovalType,
    payload: Record<string, unknown>,
    { actorId, reason, client }: { actorId: string; reason: string; client: ClientContext },
  ) {
    const others = await this.otherAdmins(actorId);
    const approval = await this.approvals.save(
      this.approvals.create({
        type,
        payload,
        reason,
        requestedBy: actorId,
        status: ApprovalStatus.Pending,
      }),
    );
    if (!others.length) return this.execute(approval, actorId, client);
    for (const { id: userId } of others.filter(({ status }) => status === UserStatus.Active)) {
      await this.notifications.notify({
        userId,
        template: NotificationTemplate.AdminApprovalRequested,
        params: { operation: LABELS[type], reason },
        eventKey: `approval:${approval.id}:${userId}`,
      });
    }
    return approval;
  }

  list(status?: ApprovalStatus) {
    return this.approvals.find({
      where: status ? { status } : {},
      order: { createdAt: 'DESC' },
      take: 200,
    });
  }

  async approve(actorId: string, id: string, client: ClientContext) {
    const approval = await this.pending(id);
    if (approval.requestedBy === actorId) {
      throw forbidden('APPROVAL_SAME_PERSON', 'Une autre personne doit valider votre demande.');
    }
    return this.execute(approval, actorId, client);
  }

  /** L'auteur retire sa demande, un autre administrateur la refuse. */
  async reject(actorId: string, id: string) {
    const approval = await this.pending(id);
    const status =
      approval.requestedBy === actorId ? ApprovalStatus.Cancelled : ApprovalStatus.Rejected;
    await this.claim(approval, actorId, status);
    return { ...approval, status, decidedBy: actorId };
  }

  /** Réservée avant d'être exécutée ; rendue si l'exécution échoue. */
  private async execute(approval: AdminApproval, decidedBy: string, client: ClientContext) {
    await this.claim(approval, decidedBy, ApprovalStatus.Approved);
    try {
      await this.executors.get(approval.type)!(approval.payload, {
        requestedBy: approval.requestedBy,
        decidedBy,
        reason: approval.reason,
        client,
      });
    } catch (error) {
      await this.approvals.update(
        { id: approval.id },
        { status: ApprovalStatus.Pending, decidedBy: null, decidedAt: null },
      );
      throw error;
    }
    return { ...approval, status: ApprovalStatus.Approved, decidedBy };
  }

  private async claim(approval: AdminApproval, decidedBy: string, status: ApprovalStatus) {
    const { affected } = await this.approvals.update(
      { id: approval.id, status: ApprovalStatus.Pending },
      { status, decidedBy, decidedAt: new Date() },
    );
    if (!affected) throw conflict('APPROVAL_DECIDED', 'Cette demande est déjà traitée.');
  }

  private async pending(id: string): Promise<AdminApproval> {
    const approval = await this.approvals.findOneBy({ id });
    if (!approval) throw notFound('APPROVAL_NOT_FOUND', 'Demande introuvable.');
    if (approval.status !== ApprovalStatus.Pending) {
      throw conflict('APPROVAL_DECIDED', 'Cette demande est déjà traitée.');
    }
    return approval;
  }

  private otherAdmins(actorId: string): Promise<User[]> {
    return this.users.findBy({
      id: Not(actorId),
      status: Not(UserStatus.Deleted),
      roles: ArrayContains([UserRole.Admin]),
    });
  }
}
