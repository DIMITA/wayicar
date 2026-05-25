import { IsEnum, IsOptional, IsString, IsUrl, Length } from 'class-validator';
export class UpdateUserDto {
  @IsOptional() @IsString() @Length(1, 60) firstName?: string;
  @IsOptional() @IsString() @Length(1, 60) lastName?: string;
  @IsOptional() @IsString() @Length(1, 100) city?: string;
  @IsOptional() @IsEnum(['fr', 'en']) locale?: 'fr' | 'en';
  @IsOptional() @IsEnum(['host', 'guest', 'both']) role?: 'host' | 'guest' | 'both';
  @IsOptional() @IsString() @IsUrl({ require_protocol: true }) photoUrl?: string;
}
