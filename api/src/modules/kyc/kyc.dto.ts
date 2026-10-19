import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { IdentityDocumentKind, KycDocumentType } from './domain/kyc-documents';
import { KycRejectionReason } from './domain/kyc-dossier';
import { KycStatus } from './domain/kyc-status';

const DATE = { message: 'Les dates doivent être au format AAAA-MM-JJ.' };
const COUNTRY = /^[A-Z]{2}$/;
const COUNTRY_MESSAGE = { message: 'Le pays doit être un code ISO à 2 lettres (BJ, SN, CI…).' };
const upper = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

class PersonOnDocumentDto {
  @Transform(upper)
  @Matches(/^[A-Z0-9][A-Z0-9 -]{2,29}$/, {
    message: 'Le numéro du document doit contenir de 3 à 30 lettres ou chiffres.',
  })
  documentNumber: string;

  @Transform(upper)
  @Matches(COUNTRY, COUNTRY_MESSAGE)
  issuingCountry: string;

  @IsString()
  @Length(1, 100)
  firstName: string;

  @IsString()
  @Length(1, 100)
  lastName: string;

  @IsISO8601({ strict: true }, DATE)
  expiryDate: string;
}

/** Champs multipart accompagnant le recto (`front`) et le verso (`back`). */
export class IdentityDocumentDto extends PersonOnDocumentDto {
  @IsEnum(IdentityDocumentKind, {
    message: 'Type de pièce non reconnu : NATIONAL_ID, PASSPORT ou RESIDENCE_PERMIT.',
  })
  kind: IdentityDocumentKind;

  @IsOptional()
  @Transform(upper)
  @Matches(COUNTRY, COUNTRY_MESSAGE)
  nationality?: string;

  @IsISO8601({ strict: true }, DATE)
  birthDate: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATE)
  issueDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  issuingAuthority?: string;
}

export class DrivingLicenceDto extends PersonOnDocumentDto {
  @IsISO8601({ strict: true }, DATE)
  issueDate: string;

  /** Multipart : « A,B » ou champ répété. */
  @Transform(({ value }: { value: unknown }) =>
    ([] as unknown[])
      .concat(value)
      .flatMap((item) => (typeof item === 'string' ? item.split(',') : []))
      .map((item) => item.trim().toUpperCase())
      .filter(Boolean),
  )
  @IsArray()
  @ArrayNotEmpty({ message: 'Indiquez au moins une catégorie de permis.' })
  @Matches(/^[A-Z][A-Z0-9]{0,4}$/, { each: true, message: 'Catégorie de permis invalide.' })
  categories: string[];

  @IsOptional()
  @IsString()
  @MaxLength(255)
  restrictions?: string;
}

export class AppealDto {
  @IsString()
  @Length(10, 1000, { message: 'Expliquez votre recours en 10 à 1 000 caractères.' })
  message: string;
}

/** Toute décision manuelle porte un motif (RG-KYC-05). */
export class DecisionCommentDto {
  @IsString()
  @Length(3, 1000, { message: 'Le motif de la décision est obligatoire (3 à 1 000 caractères).' })
  comment: string;
}

export class RejectKycDto extends DecisionCommentDto {
  @IsEnum(KycRejectionReason, { message: 'Motif de refus inconnu.' })
  reason: KycRejectionReason;

  @IsOptional()
  @IsBoolean()
  final?: boolean;
}

export class RequestKycInformationDto {
  @IsArray()
  @ArrayNotEmpty({ message: 'Indiquez au moins un document à renvoyer.' })
  @IsEnum(KycDocumentType, { each: true, message: 'Type de document inconnu.' })
  documents: KycDocumentType[];

  /** Message montré à l'utilisateur. */
  @IsString()
  @Length(3, 500, { message: 'Le message à l’utilisateur est obligatoire (3 à 500 caractères).' })
  message: string;
}

export class KycQueueQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').map((status) => status.trim()) : value,
  )
  @IsArray()
  @IsEnum(KycStatus, { each: true, message: 'Statut KYC inconnu.' })
  status?: KycStatus[];
}
