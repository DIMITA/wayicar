import { BookingParty } from './booking-status';
import { assertMileageConsistent, extraKmCharge, submitReadings } from './handover';
import { ruleCode } from './rule-code.spec-helper';

const at = new Date('2026-11-02T08:00:00Z');
const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };
const { Renter, Owner } = BookingParty;

describe('submitReadings (MFC-05E §5 « validation des deux parties », WF-17)', () => {
  it('la première saisie est une proposition, pas encore validée', () => {
    const result = submitReadings(null, Owner, { ...readings, notes: 'Rayure aile avant' }, at);
    expect(result.complete).toBe(false);
    expect(result.state).toEqual({
      mileageKm: 85_000,
      fuelLevelPercent: 75,
      proposedBy: Owner,
      confirmedBy: [Owner],
      notes: { OWNER: 'Rayure aile avant' },
      damageReportedBy: [],
      updatedAt: at,
    });
  });

  it('l’autre partie valide en reprenant les mêmes relevés', () => {
    const first = submitReadings(null, Owner, readings, at).state;
    const result = submitReadings(first, Renter, { ...readings, notes: 'OK' }, at);
    expect(result.complete).toBe(true);
    expect(result.state.confirmedBy).toEqual([Owner, Renter]);
    expect(result.state.notes).toEqual({ RENTER: 'OK' });
  });

  it('des relevés différents remplacent la proposition et relancent la validation', () => {
    const first = submitReadings(null, Owner, readings, at).state;
    const result = submitReadings(first, Renter, { ...readings, fuelLevelPercent: 50 }, at);
    expect(result.complete).toBe(false);
    expect(result.state.proposedBy).toBe(Renter);
    expect(result.state.confirmedBy).toEqual([Renter]);
    expect(result.state.fuelLevelPercent).toBe(50);
  });

  it('renvoyer sa propre saisie ne valide pas à la place de l’autre', () => {
    const first = submitReadings(null, Owner, readings, at).state;
    const result = submitReadings(first, Owner, readings, at);
    expect(result.complete).toBe(false);
    expect(result.state.confirmedBy).toEqual([Owner]);
  });

  it('retient le dommage déclaré par une partie', () => {
    const first = submitReadings(null, Renter, { ...readings, damageReported: true }, at).state;
    const result = submitReadings(first, Owner, readings, at);
    expect(result.complete).toBe(true);
    expect(result.state.damageReportedBy).toEqual([Renter]);
  });

  it.each([
    [{ mileageKm: -1, fuelLevelPercent: 50 }],
    [{ mileageKm: 1000, fuelLevelPercent: 101 }],
    [{ mileageKm: 10.5, fuelLevelPercent: 50 }],
  ])('refuse des relevés invalides %j', (invalid) => {
    expect(ruleCode(() => submitReadings(null, Owner, invalid, at))).toBe(
      'HANDOVER_READINGS_INVALID',
    );
  });
});

describe('assertMileageConsistent (MFC-05E §8 « écart de kilométrage incohérent »)', () => {
  it('refuse un kilométrage de retour inférieur au départ', () => {
    expect(ruleCode(() => assertMileageConsistent(85_000, 84_999))).toBe('MILEAGE_INCONSISTENT');
  });

  it('accepte un kilométrage égal ou supérieur', () => {
    expect(ruleCode(() => assertMileageConsistent(85_000, 85_000))).toBeNull();
  });
});

describe('extraKmCharge (MFC-03E kilométrage inclus)', () => {
  it('facture les kilomètres au-delà du forfait', () => {
    expect(
      extraKmCharge({ checkInKm: 1_000, checkOutKm: 1_750, includedKm: 600, extraKmPrice: 150 }),
    ).toEqual({ drivenKm: 750, extraKm: 150, amount: 22_500 });
  });

  it('rien au-delà en kilométrage illimité', () => {
    expect(
      extraKmCharge({ checkInKm: 1_000, checkOutKm: 9_000, includedKm: null, extraKmPrice: null }),
    ).toEqual({ drivenKm: 8_000, extraKm: 0, amount: 0 });
  });
});
