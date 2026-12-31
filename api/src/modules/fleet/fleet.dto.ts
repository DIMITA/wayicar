import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { FleetPermission } from '../../common/auth/delegation';
import { BlockDto, VehiclePricingDto } from '../vehicles/vehicles.dto';

export class FleetPermissionsDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Choisissez au moins un droit.' })
  @ArrayUnique()
  @IsEnum(FleetPermission, { each: true, message: 'Droit inconnu.' })
  permissions: FleetPermission[];
}

export class InviteManagerDto extends FleetPermissionsDto {
  @IsString()
  @MaxLength(30)
  phone: string;
}

class FleetSelectionDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Choisissez au moins un véhicule.' })
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsUUID('4', { each: true, message: 'Véhicule inconnu.' })
  vehicleIds: string[];
}

export class BulkPricingDto extends FleetSelectionDto {
  @ValidateNested()
  @Type(() => VehiclePricingDto)
  pricing: VehiclePricingDto;
}

export class BulkBlockDto extends FleetSelectionDto {
  @ValidateNested()
  @Type(() => BlockDto)
  block: BlockDto;
}
