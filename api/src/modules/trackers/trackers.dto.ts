import { Equals, IsIn, IsString, Length, Matches } from 'class-validator';
import { Transform } from 'class-transformer';

const trimmed = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class RequestTrackerDto {
  @Equals(true, {
    message: 'Confirmez que vous informerez vos locataires de la présence du traceur.',
  })
  acceptTrackerTerms: boolean;
}

export class RegisterTrackerDto {
  @Transform(trimmed)
  @Matches(/^[A-Za-z0-9:_-]{4,60}$/, { message: 'Identifiant de traceur invalide.' })
  deviceId: string;
}

export class TrackerActivationDto {
  @IsIn([true, false])
  active: boolean;
}

export class StaffPositionDto {
  @Transform(trimmed)
  @IsString()
  @Length(10, 255, { message: 'Expliquez pourquoi vous consultez la position (10 caractères).' })
  reason: string;
}
