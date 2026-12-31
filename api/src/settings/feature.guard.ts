import {
  applyDecorators,
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { forbidden } from '../common/errors/domain-error';
import { SettingKey, SettingsService } from './settings.service';

export type FeatureKey = Extract<SettingKey, `features.${string}`>;
const FEATURE = 'feature';

@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly settings: SettingsService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const key = this.reflector.get<FeatureKey>(FEATURE, context.getHandler());
    if (this.settings.get(key)) return true;
    throw forbidden('FEATURE_DISABLED', 'Cette fonction est momentanément fermée.');
  }
}

/** Route fermée quand l'administration désactive la fonction (MFC-16). */
export const Feature = (key: FeatureKey) =>
  applyDecorators(SetMetadata(FEATURE, key), UseGuards(FeatureGuard));
