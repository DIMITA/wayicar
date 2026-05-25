import { ArrayMaxSize, IsArray, IsString, Matches } from 'class-validator';

export class SetAvailabilityDto {
  @IsArray()
  @ArrayMaxSize(365)
  @IsString({ each: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { each: true, message: 'each date must be ISO YYYY-MM-DD' })
  blocked!: string[];
}
