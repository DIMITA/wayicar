import { IsString, Length, Matches } from 'class-validator';
export class VerifyOtpDto {
  @IsString() @Length(5, 32) phone!: string;
  @IsString() @Matches(/^\d{6}$/) code!: string;
}
