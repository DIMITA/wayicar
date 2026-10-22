import {
  assertFuelLevel,
  assertMileage,
  FuelLevel,
  InspectionZone,
  missingItems,
  quartersOf,
} from './inspection-checklist';
import { ruleCode } from './rule-code.spec-helper';

const REQUIRED = [
  InspectionZone.Front,
  InspectionZone.Rear,
  InspectionZone.Left,
  InspectionZone.Right,
  InspectionZone.FrontRight,
  InspectionZone.RearLeft,
  InspectionZone.Interior,
  InspectionZone.Dashboard,
];

const complete = {
  requiredZones: REQUIRED,
  photographedZones: REQUIRED,
  mileageKm: 48_210,
  fuelLevel: FuelLevel.Full,
};

describe('Éléments obligatoires d’un état des lieux (MFC-08A §6, MFC-08C §6, D-052)', () => {
  it('rien ne manque quand les 8 photos et les relevés sont là', () => {
    expect(missingItems(complete)).toEqual([]);
  });

  it('liste les zones sans photo, dans l’ordre du parcours', () => {
    const missing = missingItems({
      ...complete,
      photographedZones: REQUIRED.filter(
        (zone) => zone !== InspectionZone.Interior && zone !== InspectionZone.Dashboard,
      ),
    });
    expect(missing).toEqual(['PHOTO_INTERIOR', 'PHOTO_DASHBOARD']);
  });

  it('une photo libre (OTHER) ne remplace pas une zone obligatoire', () => {
    const missing = missingItems({
      ...complete,
      photographedZones: [...REQUIRED.slice(1), InspectionZone.Other],
    });
    expect(missing).toEqual(['PHOTO_FRONT']);
  });

  it('exige le kilométrage et le carburant', () => {
    expect(missingItems({ ...complete, mileageKm: null, fuelLevel: null })).toEqual([
      'MILEAGE',
      'FUEL_LEVEL',
    ]);
  });
});

describe('Relevés', () => {
  it.each([0, 48_210, 2_000_000])('accepte un kilométrage entier positif (%d)', (km) => {
    expect(ruleCode(() => assertMileage(km))).toBeNull();
  });

  it.each([-1, 12.5, 2_000_001, Number.NaN])('refuse un kilométrage invalide (%d)', (km) => {
    expect(ruleCode(() => assertMileage(km))).toBe('INSPECTION_MILEAGE_INVALID');
  });

  it('le carburant se saisit par quart, comme sur l’écran 17', () => {
    expect(quartersOf(FuelLevel.Empty)).toBe(0);
    expect(quartersOf(FuelLevel.Half)).toBe(2);
    expect(quartersOf(FuelLevel.Full)).toBe(4);
    expect(ruleCode(() => assertFuelLevel('HALF'))).toBeNull();
    expect(ruleCode(() => assertFuelLevel('60'))).toBe('INSPECTION_FUEL_LEVEL_INVALID');
  });
});
