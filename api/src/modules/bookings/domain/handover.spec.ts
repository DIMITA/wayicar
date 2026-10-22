import { assertMileageConsistent, extraKmCharge } from './handover';
import { ruleCode } from './rule-code.spec-helper';

describe('assertMileageConsistent (MFC-08A/08B §8 « kilométrage incohérent »)', () => {
  it('accepte un kilométrage de retour égal ou supérieur au départ', () => {
    expect(ruleCode(() => assertMileageConsistent(85_000, 85_000))).toBeNull();
    expect(ruleCode(() => assertMileageConsistent(85_000, 85_420))).toBeNull();
  });

  it('refuse un kilométrage de retour inférieur au départ', () => {
    expect(ruleCode(() => assertMileageConsistent(85_000, 84_999))).toBe('MILEAGE_INCONSISTENT');
  });
});

describe('extraKmCharge (MFC-03E, repris dans l’événement COMPLETE)', () => {
  it('calcule les kilomètres au-delà du forfait', () => {
    expect(
      extraKmCharge({ checkInKm: 1_000, checkOutKm: 1_910, includedKm: 750, extraKmPrice: 150 }),
    ).toEqual({ drivenKm: 910, extraKm: 160, amount: 24_000 });
  });

  it('kilométrage illimité : aucun dépassement', () => {
    expect(
      extraKmCharge({ checkInKm: 0, checkOutKm: 5_000, includedKm: null, extraKmPrice: 150 }),
    ).toEqual({ drivenKm: 5_000, extraKm: 0, amount: 0 });
  });
});
