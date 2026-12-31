import { CONTRACT_LANGUAGES, type ContractLanguage } from './domain/contract-wording';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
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
  ValidateNested,
} from 'class-validator';
import { DocumentKind } from './domain/contract-deadlines';
import { ContractStatus } from './domain/contract-status';
import { TemplateStatus, TemplateType } from './domain/contract-template';

const DATETIME = { message: 'Date et heure au format ISO 8601 attendues.' };
const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;
const csv = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : value;

export class SignDocumentDto {
  /** Empreinte de la version consultée (`sha256` du document) : la signature porte sur elle. */
  @Matches(/^[0-9a-fA-F]{64}$/, { message: 'Empreinte du document invalide.' })
  documentSha256: string;

  /** Case de consentement explicite (MFC-07B §4). */
  @IsBoolean({ message: 'Indiquez votre consentement.' })
  consent: boolean;

  /** Code reçu par SMS (MFC-07B §6.4). */
  @IsOptional()
  @Matches(/^\d{6}$/, { message: 'Le code comporte 6 chiffres.' })
  code?: string;
}

export class RefuseDocumentDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class AdminReasonDto {
  @Transform(trimmed)
  @IsString({ message: 'Indiquez le motif.' })
  @MinLength(3, { message: 'Indiquez le motif.' })
  @MaxLength(500)
  reason: string;
}

export class ManualAmendmentDto extends AdminReasonDto {
  /** Texte de la décision administrative, repris dans l'avenant (MFC-07C §4). */
  @Transform(trimmed)
  @IsString({ message: 'Indiquez le contenu de la décision.' })
  @MinLength(3, { message: 'Indiquez le contenu de la décision.' })
  @MaxLength(2000)
  note: string;
}

export enum PdfVariant {
  Original = 'ORIGINAL',
  Signed = 'SIGNED',
}

export class PdfQueryDto {
  @IsOptional()
  @IsEnum(PdfVariant, { message: 'Version : ORIGINAL ou SIGNED.' })
  variant?: PdfVariant;
}

export class ContractListQueryDto {
  @IsOptional()
  @IsEnum(DocumentKind, { message: 'Type de document : CONTRACT ou AMENDMENT.' })
  kind?: DocumentKind;

  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsEnum(ContractStatus, { each: true, message: 'Statut de document inconnu.' })
  status?: ContractStatus[];

  /** Numéro de réservation ou de contrat, exact ou début. */
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(24)
  reference?: string;

  /** Documents générés à partir de cet instant. */
  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  from?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  to?: string;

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

export class AdminContractListQueryDto extends ContractListQueryDto {
  /** Locataire ou propriétaire. */
  @IsOptional()
  @IsUUID('4')
  userId?: string;

  @IsOptional()
  @IsUUID('4')
  bookingId?: string;
}

export class TemplateSectionDto {
  @Transform(trimmed)
  @IsString({ message: 'Titre de section attendu.' })
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @IsString({ message: 'Texte de section attendu.' })
  @MinLength(1)
  @MaxLength(10_000)
  body: string;
}

export class UpdateTemplateDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => TemplateSectionDto)
  sections?: TemplateSectionDto[];
}

export class CreateTemplateDto extends UpdateTemplateDto {
  /** Nouvelle version d'un modèle existant : contenu repris de celui-ci (MFC-07F §6). */
  @IsOptional()
  @IsUUID('4')
  fromTemplateId?: string;

  @IsOptional()
  @IsEnum(TemplateType, { message: 'Type de modèle : RENTAL ou AMENDMENT.' })
  type?: TemplateType;

  /** Code pays ISO (BJ, SN…) ou `*` pour tous les pays. */
  @IsOptional()
  @Matches(/^([A-Z]{2}|\*)$/, { message: 'Code pays ISO à deux lettres, ou * pour tous.' })
  countryCode?: string;

  @IsOptional()
  @IsIn(CONTRACT_LANGUAGES, { message: 'Langue du modèle : fr ou en.' })
  language?: ContractLanguage;
}

export class RejectTemplateDto {
  @Transform(trimmed)
  @IsString({ message: 'Indiquez le motif du refus.' })
  @MinLength(3, { message: 'Indiquez le motif du refus.' })
  @MaxLength(1000)
  comment: string;
}

export class TemplateListQueryDto {
  @IsOptional()
  @IsEnum(TemplateType)
  type?: TemplateType;

  @IsOptional()
  @Transform(csv)
  @IsArray()
  @IsEnum(TemplateStatus, { each: true, message: 'Statut de modèle inconnu.' })
  status?: TemplateStatus[];
}
