import {
  VehicleBookingRef,
  VehicleBookings,
} from '../../src/modules/vehicles/vehicle-bookings.port';

/** Réservations simulées en attendant le module Réservation (MFC-05). */
export class FakeBookings extends VehicleBookings {
  bookings: (VehicleBookingRef & { vehicleId: string })[] = [];
  /** Locations passées, pour la durée de conservation (MFC-03I). */
  pastRentals = new Set<string>();

  add(vehicleId: string, renterId: string, startAt: Date, endAt: Date): string {
    const id = `booking-${this.bookings.length + 1}`;
    this.bookings.push({ id, vehicleId, renterId, startAt, endAt });
    return id;
  }

  overlapping(vehicleId: string, startAt: Date, endAt: Date | null) {
    return Promise.resolve(
      this.bookings.filter(
        (b) => b.vehicleId === vehicleId && b.endAt > startAt && (!endAt || b.startAt < endAt),
      ),
    );
  }

  hasActiveOrUpcoming(vehicleId: string, now: Date) {
    return Promise.resolve(this.bookings.some((b) => b.vehicleId === vehicleId && b.endAt > now));
  }

  hasHistory(vehicleId: string) {
    return Promise.resolve(
      this.pastRentals.has(vehicleId) || this.bookings.some((b) => b.vehicleId === vehicleId),
    );
  }

  reset(): void {
    this.bookings = [];
    this.pastRentals.clear();
  }
}
