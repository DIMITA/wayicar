import {
  HttpStatus,
  Injectable,
  Logger,
  OnApplicationShutdown,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DomainError, notFound } from '../common/errors/domain-error';
import {
  ADMINISTRABLE_KEYS,
  ADMINISTRABLE_SETTINGS,
  AdministrableKey,
  isAdministrable,
  settingValueError,
} from './administrable-settings';
import { SettingChange } from './entities/setting-change.entity';
import { DEFAULT_SETTINGS, SettingKey, Settings, SettingsService } from './settings.service';

/** Délai maximal avant qu'une autre instance de l'API voie un changement. */
const REFRESH_MS = 30_000;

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
  private overrides = new Map<string, number>();
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(SettingChange) private readonly changes: Repository<SettingChange>,
  ) {
    super();
  }

  async onModuleInit() {
    await this.reload();
    this.timer = setInterval(() => void this.refresh(), REFRESH_MS);
    this.timer.unref();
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

  async change(key: string, value: unknown, actorId: string) {
    const known = this.assertAdministrable(key);
    const error = settingValueError(known, value);
    if (error) throw new DomainError('SETTING_INVALID', error, HttpStatus.UNPROCESSABLE_ENTITY);
    await this.changes.manager.transaction(async (manager) => {
      // Deux administrateurs en même temps : l'historique doit rester une suite cohérente.
      await manager.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [`setting:${known}`]);
      const last = await manager.findOne(SettingChange, {
        where: { key: known },
        order: { id: 'DESC' },
      });
      const from = last?.to ?? DEFAULT_SETTINGS[known];
      if (from === value) return;
      await manager.insert(SettingChange, { key: known, from, to: value as number, actorId });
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

  private view(key: AdministrableKey) {
    return {
      key,
      ...ADMINISTRABLE_SETTINGS[key],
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
