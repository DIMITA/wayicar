import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PageQueryDto } from '../payments/payments.dto';
import { ReferralStatus } from './domain/referral';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const WHOLE_XOF = { message: 'Indiquez un montant en francs CFA entiers.' };
const WHOLE = { message: 'Indiquez un nombre entier.' };

export class ReferralCodeDto {
  @Transform(trimmed)
  @IsString({ message: 'Saisissez un code.' })
  @MinLength(4, { message: 'Ce code est trop court.' })
  @MaxLength(30, { message: 'Ce code est trop long.' })
  code: string;
}

export class ReferralQueryDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(ReferralStatus, { message: 'Statut inconnu.' })
  status?: ReferralStatus;
}

export class ReferralDecisionDto {
  @IsBoolean({ message: 'Indiquez si le parrainage est accepté.' })
  approve: boolean;

  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Motivez la décision (5 caractères au moins).' })
  @MaxLength(300)
  reason: string;
}

export class CreateCouponDto {
  @Matches(/^[A-Za-z0-9-]{4,20}$/, { message: 'Le code contient 4 à 20 lettres ou chiffres.' })
  code: string;

  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Décrivez le coupon (5 caractères au moins).' })
  @MaxLength(200)
  label: string;

  @IsInt(WHOLE_XOF)
  @Min(1)
  @Max(1_000_000)
  amount: number;

  @IsInt(WHOLE)
  @Min(1)
  @Max(100_000)
  maxRedemptions: number;

  @IsISO8601({ strict: true }, { message: 'Indiquez une date de fin valide.' })
  expiresAt: string;

  @IsOptional()
  @IsBoolean()
  newUsersOnly?: boolean;

  @IsOptional()
  @IsInt(WHOLE)
  @Min(1)
  @Max(1825)
  creditValidityDays?: number;
}
