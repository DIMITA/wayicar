import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { DomainError } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { ContractJournal } from './contract-journal';
import { applyContractRule, templateNotFound, templateUnavailable } from './contracts.errors';
import {
  CreateTemplateDto,
  RejectTemplateDto,
  TemplateListQueryDto,
  UpdateTemplateDto,
} from './contracts.dto';
import {
  assertTemplateEditable,
  nextTemplateStatus,
  renderSections,
  requiredVariables,
  TemplateAction,
  TemplateSection,
  TemplateStatus,
  TemplateType,
  validateTemplate,
  variableCatalog,
} from './domain/contract-template';
import type { ContractLanguage } from './domain/contract-wording';
import { DEFAULT_TEMPLATES } from './domain/default-templates';
import { previewVariables } from './domain/template-preview';
import { ALL_COUNTRIES, ContractTemplate } from './entities/contract-template.entity';

/**
 * Modèles de contrat (MFC-07F) : brouillon, revue, publication, archivage, retrait. Un seul modèle
 * publié par type, pays et langue ; les anciennes versions restent liées aux contrats historiques.
 */
@Injectable()
export class ContractTemplatesService {
  constructor(
    @InjectRepository(ContractTemplate) private readonly templates: Repository<ContractTemplate>,
    private readonly journal: ContractJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /**
   * Modèle publié applicable : celui du pays du véhicule, sinon celui de tous les pays. À défaut de
   * tout modèle, le modèle par défaut du code est publié (à faire valider par un juriste, D-037).
   */
  async active(
    type: TemplateType,
    countryCode: string | null,
    language: ContractLanguage,
  ): Promise<ContractTemplate> {
    const scopes = [countryCode, ALL_COUNTRIES].filter((code): code is string => !!code);
    const published = await this.templates.find({
      where: { type, language, countryCode: In(scopes), status: TemplateStatus.Published },
    });
    const match = scopes
      .map((scope) => published.find((template) => template.countryCode === scope))
      .find(Boolean);
    if (match) return match;
    return this.publishBuiltIn(type, language);
  }

  async list(query: TemplateListQueryDto): Promise<ContractTemplate[]> {
    return this.templates.find({
      where: {
        ...(query.type && { type: query.type }),
        ...(query.status?.length && { status: In(query.status) }),
      },
      order: { type: 'ASC', countryCode: 'ASC', version: 'DESC' },
    });
  }

  async get(id: string): Promise<ContractTemplate> {
    const template = await this.templates.findOneBy({ id });
    if (!template) throw templateNotFound();
    return template;
  }

  catalog(type: TemplateType) {
    const labels = variableCatalog(type);
    const required = new Set(requiredVariables(type));
    return Object.entries(labels).map(([name, label]) => ({
      name,
      label,
      required: required.has(name),
    }));
  }

  async create(actorId: string, client: ClientContext, dto: CreateTemplateDto) {
    const source = dto.fromTemplateId ? await this.get(dto.fromTemplateId) : null;
    const type = source?.type ?? dto.type;
    const sections = dto.sections ?? source?.sections;
    const title = dto.title ?? source?.title;
    if (!type || !sections || !title) {
      throw new DomainError(
        'CONTRACT_TEMPLATE_INCOMPLETE',
        'Indiquez le type, le titre et les sections du modèle, ou le modèle de départ.',
        422,
      );
    }
    const countryCode = source?.countryCode ?? dto.countryCode ?? ALL_COUNTRIES;
    const language =
      source?.language ?? dto.language ?? this.settings.get('contracts.defaultLanguage');
    const created = await this.templates.manager.transaction(async (manager) => {
      await lockScope(manager, type, countryCode, language);
      const version = (await this.lastVersion(manager, type, countryCode, language)) + 1;
      return manager.save(
        manager.create(ContractTemplate, {
          type,
          countryCode,
          language,
          version,
          status: TemplateStatus.Draft,
          title,
          sections: plainSections(sections),
          createdById: actorId,
        }),
      );
    });
    await this.audit(actorId, client, created, 'CREATE');
    return created;
  }

  async update(actorId: string, client: ClientContext, id: string, dto: UpdateTemplateDto) {
    const template = await this.get(id);
    applyContractRule(() => assertTemplateEditable(template.status));
    await this.templates.update(
      { id, status: TemplateStatus.Draft },
      {
        ...(dto.title && { title: dto.title }),
        ...(dto.sections && { sections: plainSections(dto.sections) }),
      },
    );
    const updated = await this.get(id);
    await this.audit(actorId, client, updated, 'UPDATE');
    return updated;
  }

  async submit(actorId: string, client: ClientContext, id: string) {
    const template = await this.get(id);
    applyContractRule(() => validateTemplate(template.type, template.sections));
    return this.transition(actorId, client, template, TemplateAction.Submit, {
      submittedAt: this.clock.now(),
      reviewComment: null,
    });
  }

  async reject(actorId: string, client: ClientContext, id: string, dto: RejectTemplateDto) {
    const template = await this.get(id);
    return this.transition(actorId, client, template, TemplateAction.Reject, {
      reviewComment: dto.comment,
    });
  }

  /** Publie la version et archive la précédente du même type, pays et langue (MFC-07F §5). */
  async publish(actorId: string, client: ClientContext, id: string) {
    const template = await this.get(id);
    applyContractRule(() => validateTemplate(template.type, template.sections));
    const status = applyContractRule(() =>
      nextTemplateStatus(template.status, TemplateAction.Publish),
    );
    const now = this.clock.now();
    await this.templates.manager.transaction(async (manager) => {
      await lockScope(manager, template.type, template.countryCode, template.language);
      await manager.update(
        ContractTemplate,
        {
          type: template.type,
          countryCode: template.countryCode,
          language: template.language,
          status: TemplateStatus.Published,
        },
        { status: TemplateStatus.Archived, archivedAt: now },
      );
      const claimed = await manager.update(
        ContractTemplate,
        { id, status: template.status },
        { status, publishedAt: now, publishedById: actorId },
      );
      if (claimed.affected !== 1) throw templateChanged();
    });
    const published = await this.get(id);
    await this.audit(actorId, client, published, 'PUBLISH');
    return published;
  }

  async retire(actorId: string, client: ClientContext, id: string) {
    const template = await this.get(id);
    return this.transition(actorId, client, template, TemplateAction.Retire, {
      retiredAt: this.clock.now(),
    });
  }

  /** Suppression définitive : brouillon jamais publié seulement (MFC-07F §9). */
  async remove(actorId: string, client: ClientContext, id: string): Promise<void> {
    const template = await this.get(id);
    applyContractRule(() => assertTemplateEditable(template.status));
    await this.templates.delete({ id, status: TemplateStatus.Draft });
    await this.audit(actorId, client, template, 'DELETE');
  }

  /** Rendu avec des données fictives, avant publication (MFC-07F §3). */
  async preview(id: string): Promise<{ title: string; sections: TemplateSection[] }> {
    const template = await this.get(id);
    applyContractRule(() => validateTemplate(template.type, template.sections));
    const variables = previewVariables(template.type, this.clock.now(), template.language);
    return {
      title: template.title,
      sections: applyContractRule(() => renderSections(template.sections, variables)),
    };
  }

  private async transition(
    actorId: string,
    client: ClientContext,
    template: ContractTemplate,
    action: TemplateAction,
    changes: Partial<ContractTemplate>,
  ): Promise<ContractTemplate> {
    const status = applyContractRule(() => nextTemplateStatus(template.status, action));
    const claimed = await this.templates.update(
      { id: template.id, status: template.status },
      { ...changes, status },
    );
    if (claimed.affected !== 1) throw templateChanged();
    const updated = await this.get(template.id);
    await this.audit(actorId, client, updated, action);
    return updated;
  }

  /**
   * Modèle par défaut publié au premier besoin, tant qu'aucun modèle n'a jamais été publié pour
   * tous les pays. Un modèle retiré sans remplaçant rend la génération impossible (MFC-07A §8).
   */
  private async publishBuiltIn(
    type: TemplateType,
    language: ContractLanguage,
  ): Promise<ContractTemplate> {
    const builtIn = DEFAULT_TEMPLATES[language][type];
    return this.templates.manager.transaction(async (manager) => {
      await lockScope(manager, type, ALL_COUNTRIES, language);
      const scope = { type, language, countryCode: ALL_COUNTRIES };
      const published = await manager.findOneBy(ContractTemplate, {
        ...scope,
        status: TemplateStatus.Published,
      });
      if (published) return published;
      const everPublished = await manager.countBy(ContractTemplate, {
        ...scope,
        status: In([TemplateStatus.Archived, TemplateStatus.Retired]),
      });
      if (everPublished > 0) throw templateUnavailable();
      return manager.save(
        manager.create(ContractTemplate, {
          ...scope,
          version: (await this.lastVersion(manager, type, ALL_COUNTRIES, language)) + 1,
          status: TemplateStatus.Published,
          title: builtIn.title,
          sections: builtIn.sections,
          builtIn: true,
          publishedAt: this.clock.now(),
        }),
      );
    });
  }

  private async lastVersion(
    manager: EntityManager,
    type: TemplateType,
    countryCode: string,
    language: string,
  ): Promise<number> {
    const row = await manager
      .createQueryBuilder(ContractTemplate, 't')
      .select('COALESCE(MAX(t.version), 0)', 'max')
      .where({ type, countryCode, language })
      .getRawOne<{ max: number }>();
    return Number(row?.max ?? 0);
  }

  private async audit(
    actorId: string,
    client: ClientContext,
    template: ContractTemplate,
    action: string,
  ): Promise<void> {
    await this.journal.security(
      SecurityEventType.ContractTemplateChanged,
      { id: actorId, role: 'ADMIN', client },
      {
        action,
        templateId: template.id,
        type: template.type,
        countryCode: template.countryCode,
        version: template.version,
        status: template.status,
      },
    );
  }
}

const templateChanged = () =>
  new DomainError(
    'CONTRACT_TEMPLATE_CHANGED',
    'Le modèle vient d’être modifié par ailleurs. Rechargez-le.',
    409,
  );

const plainSections = (sections: TemplateSection[]): TemplateSection[] =>
  sections.map(({ title, body }) => ({ title, body }));

async function lockScope(
  manager: EntityManager,
  type: string,
  countryCode: string,
  language: string,
): Promise<void> {
  await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
    `contract-template:${type}:${countryCode}:${language}`,
  ]);
}
