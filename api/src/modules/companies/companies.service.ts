import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { conflict, DomainError, notFound } from '../../common/errors/domain-error';
import { maskPhone } from '../../common/masking/mask';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { UsersService } from '../users/users.service';
import { OPEN_POLICY } from './domain/company-policy';
import {
  Company,
  CompanyEvent,
  CompanyMember,
  CompanyMemberStatus,
  CompanyRole,
  CompanyStatus,
} from './entities/company.entity';
import {
  CompanyBillingDto,
  CompanyDecisionDto,
  CompanyMemberDto,
  CompanyPolicyDto,
  CreateCompanyDto,
  InviteCompanyMemberDto,
} from './companies.dto';

const LIVE = In([CompanyMemberStatus.Invited, CompanyMemberStatus.Active]);
const MAX_MEMBERS = 500;
const EVENTS_LIMIT = 200;
/** Hors de l'entreprise, même réponse qu'une entreprise inconnue. */
const companyNotFound = () => notFound('COMPANY_NOT_FOUND', 'Entreprise introuvable.');
const memberNotFound = () => notFound('COMPANY_MEMBER_NOT_FOUND', 'Membre introuvable.');
const lastManager = () =>
  conflict('COMPANY_LAST_MANAGER', 'L’entreprise doit garder au moins un gestionnaire.');

/** Compte entreprise, membres et politique (WF-40). */
@Injectable()
export class CompaniesService {
  constructor(
    @InjectRepository(Company) private readonly companies: Repository<Company>,
    @InjectRepository(CompanyMember) private readonly members: Repository<CompanyMember>,
    @InjectRepository(CompanyEvent) private readonly events: Repository<CompanyEvent>,
    private readonly users: UsersService,
    private readonly notifications: NotificationService,
  ) {}

  async create(userId: string, dto: CreateCompanyDto) {
    const { registrationNumber } = dto;
    const creator = await this.users.getById(userId);
    if (
      await this.companies.existsBy({
        registrationNumber,
        status: In([CompanyStatus.Pending, CompanyStatus.Active, CompanyStatus.Suspended]),
      })
    ) {
      throw conflict('COMPANY_EXISTS', 'Une entreprise porte déjà ce numéro RCCM.');
    }
    const company = await this.companies.manager.transaction(async (manager) => {
      const saved = await manager.save(
        manager.create(Company, {
          ...dto,
          taxNumber: dto.taxNumber ?? null,
          status: CompanyStatus.Pending,
          policy: OPEN_POLICY,
          createdBy: userId,
        }),
      );
      await manager.save(
        manager.create(CompanyMember, {
          companyId: saved.id,
          phone: creator.phone,
          userId,
          role: CompanyRole.Manager,
          status: CompanyMemberStatus.Active,
        }),
      );
      return saved;
    });
    await this.record(company.id, userId, 'CREATED');
    return company;
  }

  /** Mes entreprises et les invitations à mon numéro. */
  async mine(userId: string) {
    const { phone } = await this.users.getById(userId);
    const members = await this.members.find({
      where: [
        { userId, status: CompanyMemberStatus.Active },
        { phone, status: CompanyMemberStatus.Invited },
      ],
      relations: { company: true },
      order: { createdAt: 'ASC' },
    });
    return members.map(({ id, role, status, monthlyBudget, company }) => ({
      memberId: id,
      role,
      status,
      monthlyBudget,
      company: { id: company!.id, name: company!.name, status: company!.status },
    }));
  }

  async answer(userId: string, memberId: string, accept: boolean): Promise<void> {
    const { phone } = await this.users.getById(userId);
    const member = await this.members.findOneBy({
      id: memberId,
      phone,
      status: CompanyMemberStatus.Invited,
    });
    if (!member) throw notFound('INVITATION_NOT_FOUND', 'Invitation introuvable.');
    const status = accept ? CompanyMemberStatus.Active : CompanyMemberStatus.Declined;
    await this.members.update({ id: memberId }, { userId, status });
    await this.record(member.companyId, userId, accept ? 'MEMBER_JOINED' : 'MEMBER_DECLINED');
  }

  async detail(userId: string, companyId: string) {
    const company = await this.managed(userId, companyId);
    const members = await this.members.find({
      where: { companyId, status: LIVE },
      relations: { user: true },
      order: { createdAt: 'ASC' },
    });
    return { ...company, members: members.map(toMemberView) };
  }

  async setPolicy(userId: string, companyId: string, dto: CompanyPolicyDto) {
    await this.managed(userId, companyId);
    const { maxDays, maxDailyPrice, categories, monthlyBudget } = dto;
    const policy = { maxDays, maxDailyPrice, categories, monthlyBudget };
    await this.companies.update({ id: companyId }, { policy });
    await this.record(companyId, userId, 'POLICY_CHANGED', { policy });
    return policy;
  }

  async invite(userId: string, companyId: string, dto: InviteCompanyMemberDto) {
    const company = await this.managed(userId, companyId);
    const phone = this.users.normalizePhone(dto.phone);
    if (!phone) {
      throw new DomainError(
        'COMPANY_PHONE_INVALID',
        'Indiquez un numéro avec son indicatif.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    if (await this.members.existsBy({ companyId, phone, status: LIVE })) {
      throw conflict('COMPANY_MEMBER_EXISTS', 'Cette personne est déjà invitée.');
    }
    if ((await this.members.countBy({ companyId, status: LIVE })) >= MAX_MEMBERS) {
      throw conflict('COMPANY_MEMBER_LIMIT', `${MAX_MEMBERS} membres au plus.`);
    }
    const member = await this.members.save(
      this.members.create({
        companyId,
        phone,
        role: dto.role,
        monthlyBudget: dto.monthlyBudget,
        status: CompanyMemberStatus.Invited,
      }),
    );
    await this.record(companyId, userId, 'MEMBER_INVITED', { memberId: member.id, role: dto.role });
    const invited = await this.users.findLiveByPhone(phone);
    if (invited) {
      await this.notifications.notify({
        userId: invited.id,
        template: NotificationTemplate.CompanyInvitation,
        params: { company: company.name },
        link: { type: 'INVITATION', id: member.id },
      });
    }
    return toMemberView(member);
  }

  async updateMember(userId: string, companyId: string, id: string, dto: CompanyMemberDto) {
    await this.managed(userId, companyId);
    const member = await this.members.findOne({
      where: { id, companyId, status: LIVE },
      relations: { user: true },
    });
    if (!member) throw memberNotFound();
    if (dto.role !== CompanyRole.Manager) await this.assertNotLastManager(member);
    const { role, monthlyBudget } = dto;
    await this.members.update({ id }, { role, monthlyBudget });
    await this.record(companyId, userId, 'MEMBER_CHANGED', { memberId: id, role, monthlyBudget });
    return toMemberView({ ...member, role, monthlyBudget });
  }

  async removeMember(userId: string, companyId: string, id: string): Promise<void> {
    await this.managed(userId, companyId);
    const member = await this.members.findOneBy({ id, companyId, status: LIVE });
    if (!member) throw memberNotFound();
    await this.assertNotLastManager(member);
    await this.members.update({ id }, { status: CompanyMemberStatus.Removed });
    await this.record(companyId, userId, 'MEMBER_REMOVED', { memberId: id });
  }

  async history(userId: string, companyId: string) {
    await this.managed(userId, companyId);
    return this.events.find({
      where: { companyId },
      order: { occurredAt: 'DESC' },
      take: EVENTS_LIMIT,
    });
  }

  adminList(status?: CompanyStatus) {
    return this.companies.find({
      where: status && { status },
      order: { createdAt: 'DESC' },
      take: 200,
    });
  }

  async decide(actorId: string, companyId: string, { status, reason }: CompanyDecisionDto) {
    const company = await this.companies.findOneBy({ id: companyId });
    if (!company) throw companyNotFound();
    const allowed =
      company.status === CompanyStatus.Pending
        ? status !== CompanyStatus.Suspended
        : company.status !== CompanyStatus.Rejected &&
          status !== CompanyStatus.Rejected &&
          status !== company.status;
    if (!allowed) throw conflict('COMPANY_STATUS_INVALID', 'Ce changement n’est pas possible.');
    if (status !== CompanyStatus.Active && !reason) {
      throw new DomainError('REASON_REQUIRED', 'Indiquez le motif.');
    }
    const decisionReason = reason ?? null;
    await this.companies.update({ id: companyId }, { status, decisionReason });
    await this.record(companyId, actorId, status, { reason: decisionReason });
    await this.notifications.notify({
      userId: company.createdBy,
      template: NotificationTemplate.CompanyDecision,
      params: { company: company.name, decision: DECISIONS[status], reason: reason ?? '' },
    });
    return { ...company, status, decisionReason };
  }

  async setBilling(actorId: string, companyId: string, billing: CompanyBillingDto) {
    const { creditLimit, paymentTermDays } = billing;
    const changed = await this.companies.update(
      { id: companyId },
      { creditLimit, paymentTermDays },
    );
    if (!changed.affected) throw companyNotFound();
    await this.record(companyId, actorId, 'BILLING_UPDATED', { creditLimit, paymentTermDays });
    return this.companies.findOneByOrFail({ id: companyId });
  }

  /** Réservé aux gestionnaires actifs de l'entreprise. */
  async managed(userId: string, companyId: string): Promise<Company> {
    const member = await this.members.findOne({
      where: {
        companyId,
        userId,
        role: CompanyRole.Manager,
        status: CompanyMemberStatus.Active,
      },
      relations: { company: true },
    });
    if (!member) throw companyNotFound();
    return member.company!;
  }

  private async assertNotLastManager(member: CompanyMember): Promise<void> {
    const { companyId, role, status } = member;
    if (role !== CompanyRole.Manager || status !== CompanyMemberStatus.Active) return;
    if ((await this.members.countBy({ companyId, role, status })) <= 1) throw lastManager();
  }

  private record(
    companyId: string,
    actorId: string,
    type: string,
    details: Record<string, unknown> = {},
  ) {
    return this.events.save(this.events.create({ companyId, actorId, type, details }));
  }
}

const DECISIONS: Record<CompanyStatus, string> = {
  [CompanyStatus.Pending]: 'en attente',
  [CompanyStatus.Active]: 'actif',
  [CompanyStatus.Rejected]: 'refusé',
  [CompanyStatus.Suspended]: 'suspendu',
};

function toMemberView(member: CompanyMember) {
  const { id, role, status, monthlyBudget, user, userId } = member;
  return {
    id,
    userId,
    name: user ? `${user.firstName} ${user.lastName}` : null,
    phoneMasked: maskPhone(member.phone),
    role,
    status,
    monthlyBudget,
  };
}
