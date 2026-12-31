import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { FleetPermission } from '../../common/auth/delegation';
import { Clock } from '../../common/clock/clock';
import { conflict, DomainError, notFound } from '../../common/errors/domain-error';
import { maskPhone } from '../../common/masking/mask';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { FleetAction, FleetMember, MembershipStatus } from './entities/fleet.entity';
import { InviteManagerDto } from './fleet.dto';

const LIVE = In([MembershipStatus.Invited, MembershipStatus.Active]);
const MAX_MEMBERS = 20;
const ACTIONS_LIMIT = 200;
const memberNotFound = () => notFound('FLEET_MEMBER_NOT_FOUND', 'Gestionnaire introuvable.');
const nameOf = (user?: User | null) => (user ? `${user.firstName} ${user.lastName}` : null);

/** Gestionnaires d'un parc et leurs droits (WF-36). */
@Injectable()
export class FleetMembersService {
  constructor(
    @InjectRepository(FleetMember) private readonly members: Repository<FleetMember>,
    @InjectRepository(FleetAction) private readonly actions: Repository<FleetAction>,
    private readonly users: UsersService,
    private readonly notifications: NotificationService,
    private readonly clock: Clock,
  ) {}

  async list(ownerId: string) {
    const members = await this.members.find({
      where: { ownerId, status: LIVE },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });
    return members.map(toMemberView);
  }

  /** La réponse ne dit pas si un compte existe à ce numéro. */
  async invite(ownerId: string, dto: InviteManagerDto) {
    const phone = this.users.normalizePhone(dto.phone);
    const owner = await this.users.getById(ownerId);
    if (!phone || phone === owner.phone) {
      throw new DomainError(
        'FLEET_PHONE_INVALID',
        'Indiquez le numéro d’une autre personne, avec son indicatif.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    if (await this.members.existsBy({ ownerId, phone, status: LIVE })) {
      throw conflict('FLEET_MEMBER_EXISTS', 'Cette personne est déjà invitée.');
    }
    if ((await this.members.countBy({ ownerId, status: LIVE })) >= MAX_MEMBERS) {
      throw conflict('FLEET_MEMBER_LIMIT', `Vous pouvez inviter ${MAX_MEMBERS} personnes au plus.`);
    }
    const member = await this.members.save(
      this.members.create({
        ownerId,
        phone,
        permissions: dto.permissions,
        status: MembershipStatus.Invited,
      }),
    );
    const invited = await this.users.findLiveByPhone(phone);
    if (invited) {
      await this.notifications.notify({
        userId: invited.id,
        template: NotificationTemplate.FleetInvitation,
        params: { owner: owner.firstName },
        link: { type: 'INVITATION', id: member.id },
      });
    }
    return toMemberView(member);
  }

  async setPermissions(ownerId: string, id: string, permissions: FleetPermission[]) {
    const member = await this.members.findOne({
      where: { id, ownerId, status: LIVE },
      relations: { user: true },
    });
    if (!member) throw memberNotFound();
    await this.members.update({ id }, { permissions });
    return toMemberView({ ...member, permissions });
  }

  async remove(ownerId: string, id: string): Promise<void> {
    const member = await this.members.findOne({
      where: { id, ownerId, status: LIVE },
      relations: { owner: true },
    });
    if (!member) throw memberNotFound();
    await this.members.update(
      { id },
      { status: MembershipStatus.Removed, removedAt: this.clock.now() },
    );
    if (member.userId) {
      await this.notifications.notify({
        userId: member.userId,
        template: NotificationTemplate.FleetAccessRemoved,
        params: { owner: member.owner!.firstName },
      });
    }
  }

  /** Parcs que je gère et invitations à mon numéro. */
  async memberships(userId: string) {
    const { phone } = await this.users.getById(userId);
    const members = await this.members.find({
      where: [
        { phone, status: MembershipStatus.Invited },
        { userId, status: MembershipStatus.Active },
      ],
      relations: { owner: true },
      order: { createdAt: 'DESC' },
    });
    return members.map(({ id, ownerId, owner, permissions, status }) => ({
      id,
      ownerId,
      ownerName: nameOf(owner),
      permissions,
      status,
    }));
  }

  async answer(userId: string, id: string, accept: boolean): Promise<void> {
    const { phone, firstName } = await this.users.getById(userId);
    const member = await this.members.findOneBy({ id, phone, status: MembershipStatus.Invited });
    if (!member) throw notFound('INVITATION_NOT_FOUND', 'Invitation introuvable.');
    const { affected } = await this.members.update(
      { id, status: MembershipStatus.Invited },
      {
        userId,
        status: accept ? MembershipStatus.Active : MembershipStatus.Declined,
        answeredAt: this.clock.now(),
      },
    );
    if (!affected || !accept) return;
    await this.notifications.notify({
      userId: member.ownerId,
      template: NotificationTemplate.FleetInvitationAccepted,
      params: { manager: firstName },
    });
  }

  async leave(userId: string, id: string): Promise<void> {
    const { affected } = await this.members.update(
      { id, userId, status: MembershipStatus.Active },
      { status: MembershipStatus.Removed, removedAt: this.clock.now() },
    );
    if (!affected) throw memberNotFound();
  }

  async history(ownerId: string) {
    const actions = await this.actions.find({
      where: { ownerId },
      order: { occurredAt: 'DESC' },
      take: ACTIONS_LIMIT,
    });
    const actors = await this.members.find({ where: { ownerId }, relations: { user: true } });
    const names = new Map(actors.map((member) => [member.userId, nameOf(member.user)]));
    return actions.map(({ id, actorId, permission, method, path, occurredAt }) => ({
      id,
      actorName: names.get(actorId) ?? null,
      permission,
      method,
      path,
      occurredAt,
    }));
  }
}

function toMemberView(member: FleetMember) {
  return {
    id: member.id,
    name: nameOf(member.user),
    phoneMasked: maskPhone(member.phone),
    permissions: member.permissions,
    status: member.status,
    createdAt: member.createdAt,
  };
}
