import { assertCanAddPhoto, assertCanRemovePhoto, reorderPhotos } from './vehicle-photos';
import { OptionUnit, unknownCodes, validateOptions } from './vehicle-features';
import { VehicleRuleError } from './vehicle-rule-error';

const ruleError = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof VehicleRuleError) return { code: error.code, details: error.details };
    throw error;
  }
  return null;
};

describe('photos (MFC-03C §7)', () => {
  it('refuse une photo au-delà du maximum configuré', () => {
    expect(() => assertCanAddPhoto(19, 20)).not.toThrow();
    expect(ruleError(() => assertCanAddPhoto(20, 20))).toEqual({
      code: 'PHOTO_LIMIT_REACHED',
      details: { max: 20 },
    });
  });

  it("refuse de descendre sous le minimum de photos d'une annonce en ligne", () => {
    expect(ruleError(() => assertCanRemovePhoto(5, 5, true))).toEqual({
      code: 'PHOTOS_BELOW_MINIMUM',
      details: { min: 5 },
    });
  });

  it('autorise le retrait sur un brouillon', () => {
    expect(() => assertCanRemovePhoto(1, 5, false)).not.toThrow();
    expect(() => assertCanRemovePhoto(6, 5, true)).not.toThrow();
  });

  it("réordonne les photos ; la première devient l'image principale", () => {
    expect(reorderPhotos(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual(['c', 'a', 'b']);
  });

  it('exige exactement les photos actuelles, sans doublon', () => {
    expect(ruleError(() => reorderPhotos(['a', 'b'], ['a']))?.code).toBe('PHOTO_ORDER_INVALID');
    expect(ruleError(() => reorderPhotos(['a', 'b'], ['a', 'a']))?.code).toBe(
      'PHOTO_ORDER_INVALID',
    );
    expect(ruleError(() => reorderPhotos(['a', 'b'], ['a', 'x']))?.code).toBe(
      'PHOTO_ORDER_INVALID',
    );
  });
});

describe('équipements et options (MFC-03F)', () => {
  const catalog = { COMFORT: ['AIR_CONDITIONING', 'GPS'], SAFETY: ['ABS'] };

  it('repère les codes absents du catalogue', () => {
    expect(unknownCodes(['GPS', 'JACUZZI', 'ABS'], catalog)).toEqual(['JACUZZI']);
  });

  it('accepte des options du catalogue avec un tarif', () => {
    const options = [
      { code: 'CHILD_SEAT', price: 2_000, unit: OptionUnit.PerDay },
      { code: 'FULL_TANK', price: 0, unit: OptionUnit.PerRental },
    ];
    expect(validateOptions(options, { ACCESSORY: ['CHILD_SEAT'], SERVICE: ['FULL_TANK'] })).toEqual(
      options,
    );
  });

  it('refuse une option inconnue', () => {
    expect(
      ruleError(() =>
        validateOptions([{ code: 'DRONE', price: 1, unit: OptionUnit.PerDay }], { ACCESSORY: [] }),
      ),
    ).toEqual({ code: 'OPTION_UNKNOWN', details: { codes: ['DRONE'] } });
  });

  it('refuse une option proposée deux fois', () => {
    const option = { code: 'CHILD_SEAT', price: 2_000, unit: OptionUnit.PerDay };
    expect(
      ruleError(() => validateOptions([option, option], { ACCESSORY: ['CHILD_SEAT'] }))?.code,
    ).toBe('OPTION_DUPLICATE');
  });
});
