import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

import { trimmed } from './disputes.dto';
import { InsurerClaimStatus } from './domain/insurer-claim';

const MAX_AMOUNT = 100_000_000;

class InsurerReferenceDto {
  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(60)
  claimNumber?: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(1000)
  note?: string;
}

export class SendToInsurerDto extends InsurerReferenceDto {
  @Transform(trimmed)
  @IsString()
  @MinLength(2, { message: 'Indiquez le nom de l’assureur.' })
  @MaxLength(120)
  insurer: string;

  @IsOptional()
  @Transform(trimmed)
  @IsString()
  @MaxLength(60)
  policyNumber?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  claimedAmount?: number;
}

export class InsurerAnswerDto extends InsurerReferenceDto {
  @IsIn([InsurerClaimStatus.Accepted, InsurerClaimStatus.Refused, InsurerClaimStatus.Settled])
  status: InsurerClaimStatus;

  /** Indemnité versée ; obligatoire pour SETTLED seulement. */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_AMOUNT)
  settledAmount?: number;
}
