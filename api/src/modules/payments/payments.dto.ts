import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ReceiptType } from './domain/receipt';
import { ManualTransferStatus } from './entities/manual-transfer.entity';
import { RefundRequestStatus } from './entities/refund-request.entity';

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
/** `BANK` : virement, `phone` porte alors l'IBAN. */
export class PayoutAccountCodeDto {
  @Transform(trimmed)
  @IsString()
  @MaxLength(20)
  operator: string;

  @Transform(trimmed)
  @IsString()
  @MaxLength(50)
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

/** Remboursement exceptionnel demandé par le support ou l'administration (MFC-06D §4, §9). */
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

export class RefundDecisionDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(500)
  comment?: string;
}

export class RefundRequestQueryDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(RefundRequestStatus, { message: 'Statut inconnu.' })
  status?: RefundRequestStatus;
}

export class ManualTransferQueryDto extends PageQueryDto {
  @IsOptional()
  @IsEnum(ManualTransferStatus, { message: 'Statut inconnu.' })
  status?: ManualTransferStatus;
}

export class DeclareTransferDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(3, { message: 'Indiquez la référence de l’opération chez le prestataire.' })
  @MaxLength(100)
  reference: string;
}

export class FailTransferDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(3, { message: 'Indiquez pourquoi le virement est impossible.' })
  @MaxLength(100)
  reason: string;
}

export class ConfirmCheckoutDto {
  @Transform(trimmed)
  @IsString()
  @Matches(/^[\w-]{1,100}$/, { message: 'Référence de transaction invalide.' })
  transactionId: string;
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

export class ReceiptSearchDto extends PageQueryDto {
  /** Début du numéro de document ou de la référence de réservation. */
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9-]{2,30}$/, { message: 'Recherche : lettres, chiffres et tirets.' })
  search?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsEnum(ReceiptType, { message: 'Type de document inconnu.' })
  type?: ReceiptType;
}

export class CancelInvoiceDto {
  @IsString()
  @MinLength(5, { message: 'Motivez l’annulation (5 caractères au moins).' })
  @MaxLength(300)
  reason: string;

  /** Émettre aussitôt une facture corrigée, au nom actuel du client. */
  @IsOptional()
  @IsBoolean()
  reissue?: boolean;
}
