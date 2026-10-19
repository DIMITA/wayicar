import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { UserRole } from '../users/entities/user.entity';

const OTP_FORMAT = /^\d{6}$/;
const OTP_MESSAGE = 'Le code doit contenir 6 chiffres.';

export class PhoneDto {
  @IsString()
  @MaxLength(30)
  phone: string;
}

export class PhoneCodeDto extends PhoneDto {
  @Matches(OTP_FORMAT, { message: OTP_MESSAGE })
  code: string;
}

export class CompleteRegistrationDto {
  @IsString()
  registrationToken: string;

  @IsEmail({}, { message: "L'adresse e-mail n'est pas valide." })
  @MaxLength(254)
  email: string;

  @IsString()
  @MaxLength(128)
  password: string;

  @IsString()
  @Length(1, 100, { message: 'Le prénom est obligatoire.' })
  firstName: string;

  @IsString()
  @Length(1, 100, { message: 'Le nom est obligatoire.' })
  lastName: string;

  @IsBoolean()
  acceptTerms: boolean;

  @IsArray()
  @ArrayMaxSize(2)
  @IsEnum(UserRole, { each: true })
  roles: UserRole[];
}

export class LoginDto {
  @IsString()
  @MaxLength(254)
  identifier: string;

  @IsString()
  @MaxLength(128)
  password: string;
}

export class RefreshDto {
  @IsString()
  @MaxLength(200)
  refreshToken: string;
}

export class ForgotPasswordDto {
  @IsString()
  @MaxLength(254)
  identifier: string;
}

export class ResetPasswordDto extends ForgotPasswordDto {
  @Matches(OTP_FORMAT, { message: OTP_MESSAGE })
  code: string;

  @IsString()
  @MaxLength(128)
  newPassword: string;
}

export class ChangePasswordDto {
  @IsString()
  @MaxLength(128)
  currentPassword: string;

  @IsString()
  @MaxLength(128)
  newPassword: string;
}
