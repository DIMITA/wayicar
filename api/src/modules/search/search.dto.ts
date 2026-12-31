import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Energy, Transmission } from '../vehicles/domain/vehicle-details';
import { SearchSort } from './domain/search-criteria';

const DATETIME = {
  message: 'Les dates et heures doivent être au format ISO 8601 (2026-11-02T09:00:00Z).',
};
const CODE = /^[A-Z][A-Z0-9_]{1,39}$/;
const COUNTRY = /^[A-Z]{2}$/;
const MAX_LIST = 20;

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

/** Listes en paramètre de requête : `categories=SUV,SEDAN`. Un tableau JSON passe tel quel. */
const commaList = ({ value }: { value: unknown }) =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
    : value;

const booleanParam = ({ value }: { value: unknown }) => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

const Num = () => Type(() => Number);

/** Critères de MFC-04A et MFC-04B. Tous facultatifs ; leur cohérence est vérifiée par le domaine. */
export class SearchCriteriaDto {
  @IsOptional()
  @Num()
  @IsNumber({}, { message: 'Latitude invalide.' })
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Num()
  @IsNumber({}, { message: 'Longitude invalide.' })
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @Num()
  @IsNumber({}, { message: 'Le rayon doit être un nombre de kilomètres.' })
  @Min(0.5, { message: 'Le rayon doit être d’au moins 0,5 km.' })
  radiusKm?: number;

  @IsOptional()
  @Num()
  @IsNumber()
  @Min(-90)
  @Max(90)
  minLatitude?: number;

  @IsOptional()
  @Num()
  @IsNumber()
  @Min(-180)
  @Max(180)
  minLongitude?: number;

  @IsOptional()
  @Num()
  @IsNumber()
  @Min(-90)
  @Max(90)
  maxLatitude?: number;

  @IsOptional()
  @Num()
  @IsNumber()
  @Min(-180)
  @Max(180)
  maxLongitude?: number;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @Matches(COUNTRY, { message: 'Code pays invalide (ex. BJ).' })
  countryCode?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  startAt?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  endAt?: string;

  @IsOptional()
  @Num()
  @IsInt({ message: 'Le prix minimum doit être un nombre entier.' })
  @Min(0)
  minPrice?: number;

  @IsOptional()
  @Num()
  @IsInt({ message: 'Le prix maximum doit être un nombre entier.' })
  @Min(0)
  maxPrice?: number;

  @IsOptional()
  @Transform(commaList)
  @IsArray()
  @ArrayMaxSize(MAX_LIST)
  @Matches(CODE, { each: true, message: 'Catégorie invalide.' })
  categories?: string[];

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(60)
  brand?: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(60)
  model?: string;

  @IsOptional()
  @Transform(commaList)
  @IsArray()
  @IsEnum(Transmission, { each: true, message: 'Transmission inconnue.' })
  transmissions?: Transmission[];

  @IsOptional()
  @Transform(commaList)
  @IsArray()
  @IsEnum(Energy, { each: true, message: 'Carburant inconnu.' })
  energies?: Energy[];

  @IsOptional()
  @Num()
  @IsInt()
  @Min(1)
  @Max(99)
  minSeats?: number;

  @IsOptional()
  @Num()
  @IsInt()
  @Min(0)
  minIncludedKmPerDay?: number;

  @IsOptional()
  @Num()
  @IsNumber()
  @Min(0)
  @Max(5)
  minRating?: number;

  @IsOptional()
  @Num()
  @IsInt()
  @Min(0)
  minReviews?: number;

  @IsOptional()
  @Transform(commaList)
  @IsArray()
  @ArrayMaxSize(MAX_LIST)
  @Matches(CODE, { each: true, message: 'Équipement invalide.' })
  equipment?: string[];

  @IsOptional()
  @Transform(booleanParam)
  @IsBoolean({ message: 'instantBooking vaut true ou false.' })
  instantBooking?: boolean;

  @IsOptional()
  @Transform(booleanParam)
  @IsBoolean({ message: 'delivery vaut true ou false.' })
  delivery?: boolean;

  @IsOptional()
  @IsEnum(SearchSort, { message: 'Tri inconnu.' })
  sort?: SearchSort;
}

export class SearchQueryDto extends SearchCriteriaDto {
  @IsOptional()
  @Num()
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Num()
  @IsInt()
  @Min(1)
  pageSize?: number;
}

export class InterpretQueryDto {
  @Transform(trimmed)
  @IsString()
  @Length(2, 200, { message: 'Décrivez votre recherche en 2 à 200 caractères.' })
  q: string;
}

export class CompareQueryDto {
  @Transform(commaList)
  @IsArray()
  @ArrayMaxSize(MAX_LIST)
  @IsUUID('all', { each: true, message: 'Identifiant de véhicule invalide.' })
  ids: string[];

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  startAt?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, DATETIME)
  endAt?: string;

  @IsOptional()
  @Num()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @Num()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;
}

export class SavedSearchDto {
  @Transform(trimmed)
  @IsString()
  @Length(1, 60, { message: 'Le nom doit comporter de 1 à 60 caractères.' })
  name: string;

  @ValidateNested()
  @Type(() => SearchCriteriaDto)
  criteria: SearchCriteriaDto;
}
