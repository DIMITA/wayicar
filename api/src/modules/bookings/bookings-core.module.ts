import { Module } from '@nestjs/common';
import { BookedVehicles } from '../search/booked-vehicles.port';
import { ActiveEngagementChecker } from '../users/active-engagement.checker';
import { VehicleBookings } from '../vehicles/vehicle-bookings.port';
import {
  BookingEngagementChecker,
  BookingOccupancy,
  OccupancyBookedVehicles,
  OccupancyVehicleBookings,
} from './booking-occupancy';

/**
 * Lecture seule de l'occupation des calendriers, importée par les modules antérieurs
 * (Utilisateurs, Véhicules, Recherche) sans dépendre du reste du module Réservation.
 */
@Module({
  providers: [
    BookingOccupancy,
    { provide: VehicleBookings, useClass: OccupancyVehicleBookings },
    { provide: BookedVehicles, useClass: OccupancyBookedVehicles },
    { provide: ActiveEngagementChecker, useClass: BookingEngagementChecker },
  ],
  exports: [VehicleBookings, BookedVehicles, ActiveEngagementChecker],
})
export class BookingsCoreModule {}
