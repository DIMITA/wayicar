import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsEnum, IsInt, IsOptional,
  IsString, Length, Max, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { VehiclePhotoDto } from './vehicle-photo.dto';

const currentYear = new Date().getFullYear();

export class CreateVehicleDto {
  @IsString() @Length(1, 60) make!: string;
  @IsString() @Length(1, 60) model!: string;
  @IsInt() @Min(1990) @Max(currentYear + 1) year!: number;
  @IsString() @Length(1, 20) plateNumber!: string;
  @IsInt() @Min(0) @Max(1_000_000) mileageKm!: number;

  @IsEnum(['essence', 'diesel', 'hybrid', 'electric']) fuelType!: 'essence' | 'diesel' | 'hybrid' | 'electric';
  @IsEnum(['manual', 'auto']) transmission!: 'manual' | 'auto';
  @IsInt() @Min(2) @Max(9) seats!: number;
  @IsBoolean() acAvailable!: boolean;

  @IsArray() @IsEnum(['gps', 'bluetooth', 'usb', 'baby_seat', 'roof_rack'], { each: true })
  equipment!: string[];
  @IsInt() @Min(0) @Max(1000) kmIncludedPerDay!: number;
  @IsInt() @Min(0) extraKmPriceFcfa!: number;
  @IsBoolean() smokingForbidden!: boolean;
  @IsBoolean() petsForbidden!: boolean;

  @IsInt() @Min(1000) dailyPriceFcfa!: number;
  @IsBoolean() withDriverAvailable!: boolean;

  @ValidateIf((o) => o.withDriverAvailable === true)
  @IsInt() @Min(0) driverDailyPriceFcfa?: number;

  @IsString() @Length(1, 200) pickupAddress!: string;
  @IsOptional() pickupLat?: string;
  @IsOptional() pickupLng?: string;
  @IsInt() @Min(0) @Max(50) deliveryRadiusKm!: number;

  @IsArray()
  @ArrayMinSize(6) @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => VehiclePhotoDto)
  photos!: VehiclePhotoDto[];
}
