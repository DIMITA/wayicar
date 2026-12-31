import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ReportFormat } from '../insights/domain/owner-report';
import type { CompanyInvoiceState } from '../payments/domain/company-credit';
import { CompanyRole, CompanyStatus } from './entities/company.entity';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const MAX_AMOUNT = 1_000_000_000;

export class CreateCompanyDto {
  @Transform(trimmed)
  @IsString()
  @Length(2, 120, { message: 'Indiquez le nom de l’entreprise.' })
  name: string;

  @Transform(trimmed)
  @Matches(/^[A-Za-z0-9 /.-]{4,40}$/, { message: 'Numéro RCCM invalide.' })
  registrationNumber: string;

  @IsOptional()
  @Transform(trimmed)
  @Matches(/^[A-Za-z0-9 /.-]{4,40}$/, { message: 'Numéro fiscal invalide.' })
  taxNumber?: string;

  @Transform(trimmed)
  @IsString()
  @Length(5, 255, { message: 'Indiquez l’adresse de l’entreprise.' })
  address: string;

  @IsEmail({}, { message: 'Adresse e-mail de facturation invalide.' })
  @MaxLength(254)
  billingEmail: string;
}

export class CompanyPolicyDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  maxDays: number | null = null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  maxDailyPrice: number | null = null;

  @IsArray()
  @ArrayMaxSize(30)
  @Matches(/^[A-Z_]{2,40}$/, { each: true, message: 'Catégorie inconnue.' })
  categories: string[] = [];

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  monthlyBudget: number | null = null;
}

export class CompanyMemberDto {
  @IsEnum(CompanyRole, { message: 'Rôle inconnu : MANAGER ou DRIVER.' })
  role: CompanyRole;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  monthlyBudget: number | null = null;
}

export class InviteCompanyMemberDto extends CompanyMemberDto {
  @IsString()
  @MaxLength(30)
  phone: string;
}

export class CompanyMonthDto {
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Mois attendu : AAAA-MM.' })
  month: string;
}

export class CompanyStatementDto extends CompanyMonthDto {
  @IsEnum(ReportFormat, { message: 'Format inconnu : CSV, XLSX, PDF ou JSON.' })
  format: ReportFormat;
}

export class CompanyDecisionDto {
  @IsIn([CompanyStatus.Active, CompanyStatus.Rejected, CompanyStatus.Suspended])
  status: CompanyStatus;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class CompanyBillingDto {
  /** null : valeur par défaut des réglages ; 0 : pas de facture à échéance. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_AMOUNT)
  creditLimit?: number | null = null;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(120)
  paymentTermDays?: number | null = null;
}

export class CompanyInvoicesQueryDto {
  @IsOptional()
  @IsUUID()
  companyId?: string;

  @IsOptional()
  @IsIn(['ISSUED', 'OVERDUE', 'PAID'])
  state?: CompanyInvoiceState;
}

export class CompanyInvoicePaidDto {
  @Transform(trimmed)
  @IsString()
  @Length(3, 100, { message: 'Indiquez la référence du virement ou du chèque.' })
  reference: string;
}
