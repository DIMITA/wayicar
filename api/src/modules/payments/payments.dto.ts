import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const DATETIME = { message: 'Date attendue au format ISO 8601.' };

export const TRANSACTION_TYPES = ['CHARGE', 'REFUND', 'DEPOSIT_SETTLEMENT', 'PAYOUT'] as const;

export class PageQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize?: number;
}

/** Historique (MFC-06F §3 « recherche multicritère »). */
export class TransactionQueryDto extends PageQueryDto {
  @IsOptional()
  @IsIn(TRANSACTION_TYPES, {
    message: 'Type inconnu : CHARGE, REFUND, DEPOSIT_SETTLEMENT ou PAYOUT.',
  })
  type?: (typeof TRANSACTION_TYPES)[number];

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(20)
  status?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  to?: string;

  @IsOptional()
  @IsUUID('all', { message: 'Identifiant de réservation invalide.' })
  bookingId?: string;
}

export class AdminTransactionQueryDto extends TransactionQueryDto {
  @IsOptional()
  @IsUUID('all', { message: 'Identifiant d’utilisateur invalide.' })
  userId?: string;
}

/** Coordonnées pour lesquelles un code SMS est demandé (MFC-06E §9). */
export class PayoutAccountCodeDto {
  @Transform(trimmed)
  @IsString()
  @MaxLength(20)
  operator: string;

  @Transform(trimmed)
  @IsString()
  @MaxLength(30)
  phone: string;
}

export class PayoutAccountDto extends PayoutAccountCodeDto {
  /** Code SMS reçu pour ces coordonnées ; absent : 422 PAYOUT_ACCOUNT_CODE_REQUIRED. */
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(10)
  code?: string;

  @Transform(trimmed)
  @IsString()
  @MinLength(2, { message: 'Indiquez le nom du titulaire du compte.' })
  @MaxLength(100)
  holderName: string;
}

export const EXCEPTIONAL_REFUND_REASONS = [
  'DURING_RENTAL',
  'DISPUTE_DECISION',
  'SERVICE_ISSUE',
  'GOODWILL',
  'OTHER',
] as const;

/** Remboursement exceptionnel validé par le support ou l'administration (MFC-06D §4, §9). */
export class ExceptionalRefundDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  rentalAmount: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  serviceFeeAmount?: number;

  @IsIn(EXCEPTIONAL_REFUND_REASONS, { message: 'Motif de remboursement inconnu.' })
  reason: (typeof EXCEPTIONAL_REFUND_REASONS)[number];

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(500)
  comment?: string;
}

export class PayoutHoldDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(5, { message: 'Motivez la retenue (5 caractères au moins).' })
  @MaxLength(300)
  reason: string;
}

export class RunPayoutDto {
  @IsUUID('all', { message: 'Identifiant de propriétaire invalide.' })
  ownerId: string;
}

export class AdminPayoutQueryDto extends PageQueryDto {
  @IsOptional()
  @IsUUID('all', { message: 'Identifiant de propriétaire invalide.' })
  ownerId?: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(20)
  status?: string;
}

export class SimulatedSuccessDto {
  /** Montant encaissé simulé, pour tester un « montant incohérent ». */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  amount?: number;
}

export class SimulatedFailureDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(100)
  reason?: string;
}
