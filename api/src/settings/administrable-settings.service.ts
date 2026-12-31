import {
  HttpStatus,
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { conflict, DomainError, notFound } from '../common/errors/domain-error';
import { PeriodicTasks } from '../common/jobs/periodic-tasks';
import {
  ADMINISTRABLE_KEYS,
  AdministrableKey,
  isAdministrable,
  settingConflict,
  settingRule,
  SettingValue,
  settingValueError,
} from './administrable-settings';
import { ScheduledSetting, ScheduleStatus } from './entities/scheduled-setting.entity';
import { SettingChange } from './entities/setting-change.entity';
import { DEFAULT_SETTINGS, SettingKey, Settings, SettingsService } from './settings.service';

/** Délai maximal avant qu'une autre instance de l'API voie un changement. */
const REFRESH_MS = 30_000;

const invalid = (message: string) =>
  new DomainError('SETTING_INVALID', message, HttpStatus.UNPROCESSABLE_ENTITY);

/** PostgreSQL ne garde pas l'ordre des champs JSON : les clés sont triées avant de comparer. */
const canonical = (value: unknown) =>
  JSON.stringify(value, (_, item: unknown) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item,
  );

/**
 * Valeurs par défaut du code, remplacées par celles de l'administration. Elles sont gardées en
 * mémoire : `get` reste synchrone pour tous les modules.
 */
@Injectable()
export class AdministrableSettingsService
  extends SettingsService
  implements OnModuleInit, OnApplicationShutdown
{
  private readonly logger = new Logger(AdministrableSettingsService.name);
  private overrides = new Map<string, SettingValue>();
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(SettingChange) private readonly changes: Repository<SettingChange>,
    @InjectRepository(ScheduledSetting)
    private readonly schedules: Repository<ScheduledSetting>,
    private readonly tasks: PeriodicTasks,
    private readonly clock: Clock,
  ) {
    super();
  }

  async onModuleInit() {
    await this.reload();
    this.timer = setInterval(() => void this.refresh(), REFRESH_MS);
    this.timer.unref();
    this.tasks.register({ name: 'Réglages à date d’effet', run: () => this.applyDue() });
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  get<K extends SettingKey>(key: K): Settings[K] {
    return (this.overrides.get(key) ?? DEFAULT_SETTINGS[key]) as Settings[K];
  }

  async reload(): Promise<void> {
    const rows = await this.changes
      .createQueryBuilder('change')
      .distinctOn(['change.key'])
      .orderBy('change.key')
      .addOrderBy('change.id', 'DESC')
      .getMany();
    this.overrides = new Map(
      rows.filter((row) => isAdministrable(row.key)).map((row) => [row.key, row.to]),
    );
  }

  list() {
    return ADMINISTRABLE_KEYS.map((key) => this.view(key));
  }

  /** Contrôle sans rien enregistrer : une demande de validation ne porte que des valeurs possibles. */
  async check(key: string, value: unknown): Promise<AdministrableKey> {
    const known = this.assertAdministrable(key);
    const error =
      settingValueError(known, value) ?? settingConflict(known, value, (other) => this.get(other));
    if (error) throw invalid(error);
    if (known === 'vehicles.categories') await this.assertCategoriesUnused(value as string[]);
    return known;
  }

  async change(key: string, value: unknown, actorId: string) {
    const known = await this.check(key, value);
    await this.changes.manager.transaction(async (manager) => {
      // Deux administrateurs en même temps : l'historique doit rester une suite cohérente.
      await manager.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`setting:${known}`]);
      const last = await manager.findOne(SettingChange, {
        where: { key: known },
        order: { id: 'DESC' },
      });
      const from = last?.to ?? DEFAULT_SETTINGS[known];
      if (canonical(from) === canonical(value)) return;
      await manager.save(
        manager.create(SettingChange, { key: known, from, to: value as SettingValue, actorId }),
      );
    });
    await this.reload();
    return this.view(known);
  }

  history(key: string): Promise<SettingChange[]> {
    return this.changes.find({
      where: { key: this.assertAdministrable(key) },
      order: { id: 'DESC' },
      take: 50,
    });
  }

  /** Valeur d'une version de l'historique, ou celle livrée avec le code (`changeId` absent). */
  async versionValue(key: string, changeId?: number): Promise<SettingValue> {
    const known = this.assertAdministrable(key);
    if (changeId === undefined) return DEFAULT_SETTINGS[known];
    const version = await this.changes.findOneBy({ id: changeId, key: known });
    if (!version) throw notFound('SETTING_VERSION_NOT_FOUND', 'Cette version n’existe pas.');
    return version.to;
  }

  /** Une seule date d'effet en attente par réglage : la plus récente remplace l'autre. */
  async schedule(key: string, value: unknown, applyAt: Date, actorId: string) {
    const known = await this.check(key, value);
    if (applyAt <= this.clock.now()) throw invalid('La date d’effet doit être dans le futur.');
    return this.schedules.manager.transaction(async (manager) => {
      await manager.update(
        ScheduledSetting,
        { key: known, status: ScheduleStatus.Planned },
        { status: ScheduleStatus.Cancelled, cancelledBy: actorId },
      );
      return manager.save(
        manager.create(ScheduledSetting, {
          key: known,
          value: value as SettingValue,
          applyAt,
          actorId,
          status: ScheduleStatus.Planned,
        }),
      );
    });
  }

  planned(): Promise<ScheduledSetting[]> {
    return this.schedules.find({
      where: { status: ScheduleStatus.Planned },
      order: { applyAt: 'ASC' },
    });
  }

  async cancelSchedule(id: string, actorId: string): Promise<void> {
    const { affected } = await this.schedules.update(
      { id, status: ScheduleStatus.Planned },
      { status: ScheduleStatus.Cancelled, cancelledBy: actorId },
    );
    if (!affected) throw notFound('SETTING_SCHEDULE_NOT_FOUND', 'Aucun changement prévu.');
  }

  private async applyDue(): Promise<void> {
    const due = await this.schedules.find({
      where: { status: ScheduleStatus.Planned, applyAt: LessThanOrEqual(this.clock.now()) },
      order: { applyAt: 'ASC' },
    });
    for (const { id, key, value, actorId } of due) {
      const { affected } = await this.schedules.update(
        { id, status: ScheduleStatus.Planned },
        { status: ScheduleStatus.Applied },
      );
      if (!affected) continue;
      try {
        await this.change(key, value, actorId);
      } catch (error) {
        await this.schedules.update({ id }, { status: ScheduleStatus.Failed });
        this.logger.error(`Réglage ${key} non appliqué à sa date : ${String(error)}`);
      }
    }
  }

  private async assertCategoriesUnused(kept: string[]): Promise<void> {
    const used = await this.changes.manager.query<{ category: string }[]>(
      `SELECT DISTINCT category FROM vehicles
        WHERE status NOT IN ('ARCHIVED', 'DELETED') AND category <> ALL($1::text[])`,
      [kept],
    );
    if (!used.length) return;
    const names = used.map(({ category }) => category).join(', ');
    throw conflict('SETTING_IN_USE', `Des véhicules utilisent encore : ${names}.`);
  }

  private view(key: AdministrableKey) {
    return {
      key,
      category: key.split('.')[0],
      ...settingRule(key),
      kind: settingRule(key).kind ?? 'integer',
      critical: settingRule(key).critical ?? false,
      value: this.get(key),
      defaultValue: DEFAULT_SETTINGS[key],
    };
  }

  private assertAdministrable(key: string): AdministrableKey {
    if (isAdministrable(key)) return key;
    throw notFound('SETTING_NOT_FOUND', "Ce réglage n'existe pas ou n'est pas modifiable.");
  }

  /** Base momentanément injoignable : les dernières valeurs connues restent en vigueur. */
  private async refresh() {
    try {
      await this.reload();
    } catch (error) {
      this.logger.warn(`Réglages non rafraîchis : ${String(error)}`);
    }
  }
}
