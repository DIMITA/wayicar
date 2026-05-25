import { IsString, Length, Matches } from 'class-validator';

export class SignVehiclePhotoUploadDto {
  @IsString()
  @Length(1, 100)
  @Matches(/^[a-zA-Z0-9_-]+$/, { message: 'publicId must be alphanumeric, underscore, or hyphen only' })
  publicId!: string;
}
