// apps/api/src/kyc/dto/submit-kyc.dto.ts
import { IsEnum, IsOptional, IsString, IsUrl } from 'class-validator';
export class SubmitKycDto {
  @IsEnum(['permis', 'cni', 'passport']) docType!: 'permis' | 'cni' | 'passport';
  @IsUrl() docFrontUrl!: string;
  @IsOptional() @IsUrl() docBackUrl?: string;
  @IsUrl() selfieUrl!: string;
}
