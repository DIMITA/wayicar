import { IsString, Length } from 'class-validator';

export class RejectVehicleDto {
  @IsString() @Length(1, 500)
  reason!: string;
}
