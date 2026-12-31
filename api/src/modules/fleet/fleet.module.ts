import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersCoreModule } from '../users/users-core.module';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { FleetAction, FleetMember } from './entities/fleet.entity';
import { FleetController, FleetMembershipsController } from './fleet.controller';
import { FleetMembersService } from './fleet-members.service';
import { FleetVehiclesService } from './fleet-vehicles.service';

/** Gestion multi-véhicules et gestionnaires (WF-36). Le garde de délégation est dans AuthModule. */
@Module({
  imports: [TypeOrmModule.forFeature([FleetMember, FleetAction]), UsersCoreModule, VehiclesModule],
  controllers: [FleetController, FleetMembershipsController],
  providers: [FleetMembersService, FleetVehiclesService],
})
export class FleetModule {}
