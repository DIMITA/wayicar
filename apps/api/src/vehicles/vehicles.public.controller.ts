import { Controller, Get, Query } from '@nestjs/common';
import { SearchVehiclesDto } from './dto/search-vehicles.dto';
import { VehiclesService } from './vehicles.service';

@Controller()
export class VehiclesPublicController {
  constructor(private readonly vehicles: VehiclesService) {}

  @Get('vehicles/search')
  search(@Query() dto: SearchVehiclesDto) {
    return this.vehicles.publicSearch(dto);
  }
}
