import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { placeholdersOf } from './domain/campaign';
import { assertTemplateVersion } from './domain/inbox';
import { ruleOf } from './domain/notification-catalog';
import { NotificationTemplateVersion } from './entities/notification-template-version.entity';
import { NotificationActor, NotificationJournal } from './notification-journal';
import {
  applyNotificationRule,
  templateNotFound,
  templateVersionNotFound,
} from './notifications.errors';
import { defaultTemplate, fillTemplate, NotificationTemplate } from './templates';

export interface RenderedTemplate {
  subject: string;
  text: string;
  version: number;
}

export interface TemplateView {
  template: NotificationTemplate;
  category: string;
  priority: string;
  version: number;
  subject: string;
  body: string;
  placeholders: string[];
  customized: boolean;
}

const isTemplate = (code: string): code is NotificationTemplate =>
  (Object.values(NotificationTemplate) as string[]).includes(code);

/** Modèles versionnés (MFC-09 §6, MFC-09A « Créer un modèle ») : la version active s'applique. */
@Injectable()
export class TemplateCatalogService {
  constructor(
    @InjectRepository(NotificationTemplateVersion)
    private readonly versions: Repository<NotificationTemplateVersion>,
    private readonly journal: NotificationJournal,
    private readonly clock: Clock,
  ) {}

  async render(
    template: NotificationTemplate,
    params: Record<string, string>,
  ): Promise<RenderedTemplate> {
    const active = await this.versions.findOneBy({ template, active: true });
    const { subject, body } = active ?? defaultTemplate(template);
    return {
      subject: fillTemplate(subject, params),
      text: fillTemplate(body, params),
      version: active?.version ?? 1,
    };
  }

  async list(): Promise<TemplateView[]> {
    const active = await this.versions.findBy({ active: true });
    return Object.values(NotificationTemplate).map((template) =>
      this.view(
        template,
        active.find((version) => version.template === String(template)),
      ),
    );
  }

  async history(code: string) {
    const template = this.known(code);
    const custom = await this.versions.find({ where: { template }, order: { version: 'DESC' } });
    const base = defaultTemplate(template);
    return [
      ...custom.map((version) => ({
        version: version.version,
        subject: version.subject,
        body: version.body,
        active: version.active,
        authorId: version.authorId,
        createdAt: version.createdAt,
      })),
      {
        version: 1,
        ...base,
        active: !custom.some((version) => version.active),
        authorId: null,
        createdAt: null,
      },
    ];
  }

  async createVersion(code: string, subject: string, body: string, actor: NotificationActor) {
    const template = this.known(code);
    applyNotificationRule(() => assertTemplateVersion(defaultTemplate(template), subject, body));
    const created = await this.versions.manager.transaction(async (manager) => {
      const repository = manager.getRepository(NotificationTemplateVersion);
      const last = await repository.findOne({
        where: { template },
        order: { version: 'DESC' },
        lock: { mode: 'pessimistic_write' },
      });
      await repository.update({ template, active: true }, { active: false });
      return repository.save(
        repository.create({
          template,
          version: (last?.version ?? 1) + 1,
          subject: subject.trim(),
          body: body.trim(),
          active: true,
          authorId: actor.id!,
          createdAt: this.clock.now(),
        }),
      );
    });
    await this.journal.record({
      type: 'TEMPLATE_VERSION_CREATED',
      actor,
      details: { template, version: created.version },
    });
    return this.view(template, created);
  }

  /** Version 1 : retour au texte du code. */
  async activate(code: string, version: number, actor: NotificationActor) {
    const template = this.known(code);
    const target = version === 1 ? null : await this.versions.findOneBy({ template, version });
    if (version !== 1 && !target) throw templateVersionNotFound();
    await this.versions.manager.transaction(async (manager) => {
      const repository = manager.getRepository(NotificationTemplateVersion);
      await repository.update({ template, active: true }, { active: false });
      if (target) await repository.update({ id: target.id }, { active: true });
    });
    await this.journal.record({
      type: 'TEMPLATE_VERSION_ACTIVATED',
      actor,
      details: { template, version },
    });
    return this.view(template, target ? { ...target, active: true } : undefined);
  }

  private known(code: string): NotificationTemplate {
    if (!isTemplate(code)) throw templateNotFound();
    return code;
  }

  private view(template: NotificationTemplate, active?: NotificationTemplateVersion): TemplateView {
    const base = defaultTemplate(template);
    const { category, priority } = ruleOf(template);
    return {
      template,
      category,
      priority,
      version: active?.version ?? 1,
      subject: active?.subject ?? base.subject,
      body: active?.body ?? base.body,
      placeholders: [...new Set(['firstName', ...placeholdersOf(base.subject + base.body)])],
      customized: !!active,
    };
  }
}
