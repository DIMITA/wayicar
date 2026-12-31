import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  NotEquals,
} from 'class-validator';
import { WalletMovement, WalletStatus } from '../domain/wallet';
import { AdjustmentStatus } from '../entities/wallet.entity';
import { PageQueryDto } from '../payments.dto';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const DATETIME = { message: 'Date attendue au format ISO 8601.' };

export class WithdrawalDto {
  @IsInt({ message: 'Indiquez un montant en francs CFA entiers.' })
  amount: number;

  @Transform(trimmed)
  @IsString()
  @MaxLength(20)
  operator: string;
}

export class TopUpDto extends WithdrawalDto {
  /** Absent : numéro du compte. */
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(30)
  phone?: string;
}

export class WalletPreferencesDto {
  @IsOptional()
  @IsBoolean()
  refundToWallet?: boolean;

  @IsOptional()
  @IsBoolean()
  payoutToWallet?: boolean;
}

export class WalletOperationQueryDto extends PageQueryDto {
  @IsOptional()
  @IsIn(Object.values(WalletMovement), { message: 'Type d’opération inconnu.' })
  type?: WalletMovement;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  to?: string;
}

export class WalletStatusDto {
  @IsEnum(WalletStatus, { message: 'Statut de wallet inconnu.' })
  status: WalletStatus;

  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Motivez la décision (5 caractères au moins).' })
  @MaxLength(300)
  reason: string;
}

export class WalletAdjustmentDto {
  @Type(() => Number)
  @IsInt({ message: 'Indiquez un montant en francs CFA entiers.' })
  @NotEquals(0, { message: 'Le montant ne peut pas être nul.' })
  amount: number;

  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Motivez l’ajustement (5 caractères au moins).' })
  @MaxLength(300)
  reason: string;
}

export class WalletCreditDto {
  @IsInt({ message: 'Indiquez un montant en francs CFA entiers.' })
  @Min(1, { message: 'Un avoir est toujours positif.' })
  @Max(1_000_000, { message: 'Un avoir ne dépasse pas 1 000 000 FCFA.' })
  amount: number;

  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Motivez l’avoir (5 caractères au moins).' })
  @MaxLength(300)
  reason: string;

  /** Absent : durée réglée par l'administration. */
  @IsOptional()
  @IsInt({ message: 'Indiquez un nombre de jours entier.' })
  @Min(1)
  @Max(1825)
  validityDays?: number;
}

export class AdjustmentQueryDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(AdjustmentStatus, { message: 'Statut inconnu.' })
  status?: AdjustmentStatus;
}
