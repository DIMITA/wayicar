import type { Point } from 'typeorm';
import { VehicleDetails } from './domain/vehicle-details';
import { PricingTerms } from './domain/vehicle-pricing';
import { Vehicle } from './entities/vehicle.entity';

export function toPoint(latitude: number, longitude: number): Point {
  return { type: 'Point', coordinates: [longitude, latitude] };
}

export function coordinatesOf(vehicle: Pick<Vehicle, 'location'>): {
  latitude: number | null;
  longitude: number | null;
} {
  const [longitude, latitude] = vehicle.location?.coordinates ?? [];
  return { latitude: latitude ?? null, longitude: longitude ?? null };
}

export function toDetails(vehicle: Vehicle): VehicleDetails {
  return {
    brand: vehicle.brand,
    model: vehicle.model,
    version: vehicle.version,
    year: vehicle.year,
    plateNumber: vehicle.plateNumber,
    vin: vehicle.vin,
    mileageKm: vehicle.mileageKm,
    energy: vehicle.energy,
    transmission: vehicle.transmission,
    seats: vehicle.seats,
    doors: vehicle.doors,
    color: vehicle.color,
    category: vehicle.category,
    powerHp: vehicle.powerHp,
    trunkLitres: vehicle.trunkLitres,
    evRangeKm: vehicle.evRangeKm,
    evPlugType: vehicle.evPlugType,
    evChargingKw: vehicle.evChargingKw,
    description: vehicle.description,
    countryCode: vehicle.countryCode,
    city: vehicle.city,
    locationLabel: vehicle.locationLabel,
    address: vehicle.address,
    ...coordinatesOf(vehicle),
    dailyPrice: vehicle.dailyPrice,
    depositAmount: vehicle.depositAmount,
    handoverStartTime: vehicle.handoverStartTime,
    handoverEndTime: vehicle.handoverEndTime,
    minRentalDays: vehicle.minRentalDays,
    maxRentalDays: vehicle.maxRentalDays,
    includedKmPerDay: vehicle.includedKmPerDay,
    extraKmPrice: vehicle.extraKmPrice,
  };
}

export function toPricingTerms(vehicle: Vehicle): PricingTerms {
  return {
    dailyPrice: vehicle.dailyPrice,
    halfDayPrice: vehicle.halfDayPrice,
    weeklyDiscountPercent: vehicle.weeklyDiscountPercent,
    monthlyDiscountPercent: vehicle.monthlyDiscountPercent,
    minRentalDays: vehicle.minRentalDays,
    maxRentalDays: vehicle.maxRentalDays,
    includedKmPerDay: vehicle.includedKmPerDay,
    weekendPrice: vehicle.weekendPrice,
    automaticDiscounts: vehicle.automaticDiscounts,
  };
}

/** Libellé court pour les notifications : « Toyota Corolla (AB1234RB) ». */
export function vehicleLabel(vehicle: Pick<Vehicle, 'brand' | 'model' | 'plateNumber'>): string {
  return `${vehicle.brand} ${vehicle.model} (${vehicle.plateNumber})`;
}
