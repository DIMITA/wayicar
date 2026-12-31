import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { UserRole } from './entities/user.entity';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Length(1, 100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @Length(1, 100)
  lastName?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, { message: 'La date de naissance doit être au format AAAA-MM-JJ.' })
  birthDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  secondaryPhone?: string | null;
}

export class AddRoleDto {
  @IsIn([UserRole.Driver, UserRole.Owner], { message: 'Rôle non disponible.' })
  role: UserRole.Driver | UserRole.Owner;
}

export class ChangeEmailDto {
  @IsEmail({}, { message: "L'adresse e-mail n'est pas valide." })
  @MaxLength(254)
  email: string;
}

export class ProfileCodeDto {
  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres.' })
  code: string;
}

export class DeactivateDto {
  @IsString()
  @MaxLength(128)
  password: string;
}

class NotificationChannelsDto {
  @IsBoolean() push: boolean;
  @IsBoolean() sms: boolean;
  @IsBoolean() whatsapp: boolean;
  @IsBoolean() email: boolean;
}

class PrivacyDto {
  @IsBoolean() showPhoto: boolean;
  @IsBoolean() showCity: boolean;
  @IsOptional() @IsBoolean() showPresence?: boolean;
}

class SearchPreferencesDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  defaultCity: string | null;
}

export class ProfileUpdatePreferencesDto {
  @IsOptional()
  @IsIn(['fr', 'en'])
  language?: 'fr' | 'en';

  @IsOptional()
  @ValidateNested()
  @Type(() => NotificationChannelsDto)
  notificationChannels?: NotificationChannelsDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => PrivacyDto)
  privacy?: PrivacyDto;

  @IsOptional()
  @IsBoolean()
  gpsAllowed?: boolean;

  @IsOptional()
  @IsBoolean()
  cookiesAccepted?: boolean;

  @IsOptional()
  @ValidateNested()
  @Type(() => SearchPreferencesDto)
  search?: SearchPreferencesDto;
}

export class SuspendUserDto {
  @IsString()
  @Length(5, 1000, {
    message: 'Le motif est obligatoire (5 caractères minimum).',
  })
  reason: string;

  @IsOptional()
  @IsISO8601()
  until?: string;
}

export class ReactivateUserDto {
  @IsString()
  @Length(5, 1000, {
    message: 'Le motif est obligatoire (5 caractères minimum).',
  })
  reason: string;
}
