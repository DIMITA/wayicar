import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking } from '../bookings/entities/booking.entity';
import { VehiclesModule } from '../vehicles/vehicles.module';
import { TrackerAccess, VehicleTracker } from './entities/tracker.entity';
import { NoTrackerProvider, TrackerProvider } from './tracker-provider';
import {
  AdminTrackersController,
  BookingTrackerController,
  MeVehicleTrackerController,
} from './trackers.controller';
import { TrackersService } from './trackers.service';

@Module({
  imports: [TypeOrmModule.forFeature([VehicleTracker, TrackerAccess, Booking]), VehiclesModule],
  controllers: [MeVehicleTrackerController, BookingTrackerController, AdminTrackersController],
  providers: [TrackersService, { provide: TrackerProvider, useClass: NoTrackerProvider }],
})
export class TrackersModule {}
