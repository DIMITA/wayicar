// apps/api/src/kyc/dto/sign-upload.dto.ts
import { IsEnum, IsString, Length } from 'class-validator';
export class SignUploadDto {
  @IsString() @Length(1, 100) publicId!: string;
  @IsEnum(['doc-front', 'doc-back', 'selfie']) slot!: 'doc-front' | 'doc-back' | 'selfie';
}
