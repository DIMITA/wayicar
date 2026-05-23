import { IsString, Length } from 'class-validator';
export class RequestOtpDto {
  @IsString() @Length(5, 32) phone!: string;
}
