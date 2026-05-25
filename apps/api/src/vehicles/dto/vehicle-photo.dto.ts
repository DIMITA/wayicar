import { IsEnum, IsInt, IsString, IsUrl, Max, Min } from 'class-validator';

export class VehiclePhotoDto {
  @IsEnum(['front', 'rear', 'left', 'right', 'interior_front', 'interior_rear'])
  slot!: 'front' | 'rear' | 'left' | 'right' | 'interior_front' | 'interior_rear';

  @IsString() @IsUrl({ require_protocol: true })
  url!: string;

  @IsInt() @Min(0) @Max(5)
  orderIdx!: number;
}
