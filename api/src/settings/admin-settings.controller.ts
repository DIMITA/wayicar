import { AiGateway } from '../ai/ai-gateway';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  OnModuleInit,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { IsDefined, IsInt, IsISO8601, IsOptional, IsString, Length } from 'class-validator';
import {
  AuthUser,
  Client,
  ClientContext,
  CurrentUser,
  Public,
  Roles,
} from '../common/auth/auth-user';
import { ApprovalsService } from '../modules/administration/approvals.service';
import { ApprovalStatus, ApprovalType } from '../modules/administration/entities/approval.entity';
import { UserRole } from '../modules/users/entities/user.entity';
import { settingRule } from './administrable-settings';
import { AdministrableSettingsService } from './administrable-settings.service';
import { FeatureKey } from './feature.guard';
import { DEFAULT_SETTINGS, SettingsService } from './settings.service';

class SettingReasonDto {
  /** Repris dans la demande de validation d'un réglage critique. */
  @IsOptional()
  @IsString()
  @Length(5, 500, { message: 'Le motif doit comporter de 5 à 500 caractères.' })
  reason?: string;
}

export class ChangeSettingDto extends SettingReasonDto {
  /** Type et bornes vérifiés selon le réglage. */
  @IsDefined()
  value: unknown;

  /** Date d'effet ; absente : tout de suite. */
  @IsOptional()
  @IsISO8601({ strict: true }, { message: 'La date d’effet est invalide.' })
  applyAt?: string;
}

export class RestoreSettingDto extends SettingReasonDto {
  /** Ligne de l'historique ; absente : valeur livrée avec le code. */
  @IsOptional()
  @IsInt()
  changeId?: number;
}

/** Réglages de la plateforme (MFC-16, D-094). Seule l'administration les modifie. */
@Controller('admin/settings')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminSettingsController implements OnModuleInit {
  constructor(
    private readonly settings: AdministrableSettingsService,
    private readonly approvals: ApprovalsService,
  ) {}

  onModuleInit(): void {
    this.approvals.register(ApprovalType.ChangeSetting, ({ key, value, applyAt }, context) =>
      this.apply(key as string, value, applyAt as string | undefined, context.requestedBy),
    );
  }

  @Get()
  list() {
    return this.settings.list();
  }

  @Get('export')
  export() {
    return {
      exportedAt: new Date(),
      settings: Object.fromEntries(this.settings.list().map(({ key, value }) => [key, value])),
    };
  }

  @Get('schedules')
  planned() {
    return this.settings.planned();
  }

  @Delete('schedules/:id')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.NO_CONTENT)
  cancelSchedule(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.settings.cancelSchedule(id, user.id);
  }

  @Get(':key/history')
  history(@Param('key') key: string) {
    return this.settings.history(key);
  }

  @Patch(':key')
  @Roles(UserRole.Admin)
  change(
    @CurrentUser() user: AuthUser,
    @Param('key') key: string,
    @Body() dto: ChangeSettingDto,
    @Client() client: ClientContext,
  ) {
    return this.submit(user.id, key, dto, client);
  }

  @Post(':key/restore')
  @Roles(UserRole.Admin)
  @HttpCode(HttpStatus.OK)
  async restore(
    @CurrentUser() user: AuthUser,
    @Param('key') key: string,
    @Body() { changeId, reason }: RestoreSettingDto,
    @Client() client: ClientContext,
  ) {
    const value = await this.settings.versionValue(key, changeId);
    return this.submit(user.id, key, { value, reason }, client);
  }

  /** Un réglage critique attend l'accord d'un second administrateur : `approval` est renseigné. */
  private async submit(
    actorId: string,
    key: string,
    { value, applyAt, reason }: ChangeSettingDto,
    client: ClientContext,
  ) {
    const known = await this.settings.check(key, value);
    const rule = settingRule(known);
    if (!rule.critical) {
      await this.apply(known, value, applyAt, actorId);
      return { ...this.view(known), approval: null };
    }
    const approval = await this.approvals.request(
      ApprovalType.ChangeSetting,
      { key: known, value, ...(applyAt && { applyAt }) },
      { actorId, client, reason: reason ?? rule.label },
    );
    return {
      ...this.view(known),
      approval: approval.status === ApprovalStatus.Pending ? { id: approval.id } : null,
    };
  }

  private async apply(key: string, value: unknown, applyAt: string | undefined, actorId: string) {
    if (applyAt) await this.settings.schedule(key, value, new Date(applyAt), actorId);
    else await this.settings.change(key, value, actorId);
  }

  private view(key: string) {
    return this.settings.list().find((setting) => setting.key === key)!;
  }
}

const FEATURES = (Object.keys(DEFAULT_SETTINGS) as FeatureKey[]).filter((key) =>
  key.startsWith('features.'),
);

/** Configuration lue par l'app au démarrage : fonctions ouvertes et référentiels (MFC-16). */
@Controller('config')
export class PublicConfigController {
  constructor(
    private readonly settings: SettingsService,
    private readonly ai: AiGateway,
  ) {}

  @Public()
  @Get()
  read() {
    const get = this.settings.get.bind(this.settings);
    return {
      name: 'Wayicar',
      currency: 'XOF',
      languages: get('notifications.languages'),
      features: Object.fromEntries(
        FEATURES.map((key) => [
          key.slice('features.'.length),
          get(key) && (key !== 'features.assistant' || this.ai.enabled),
        ]),
      ),
      cities: get('catalog.cities'),
      models: get('catalog.models'),
      vehicleCategories: get('vehicles.categories'),
      equipment: get('vehicles.equipmentCatalog'),
      options: get('vehicles.optionCatalog'),
      countries: get('vehicles.allowedCountries'),
      phoneCountries: get('auth.allowedPhoneCountries'),
      mobileMoneyOperators: get('payments.mobileMoneyOperators'),
      passwordMinLength: get('auth.passwordMinLength'),
    };
  }
}
