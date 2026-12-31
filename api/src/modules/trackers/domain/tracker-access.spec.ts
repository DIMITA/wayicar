import { PositionPurpose, positionPurpose } from './tracker-access';

const now = new Date('2027-01-10T12:00:00Z');
const rental = (endAt: string, consentAt: Date | null = now) => ({
  endAt: new Date(endAt),
  consentAt,
});

describe('accès à la position (WF-38)', () => {
  it('le propriétaire voit son véhicule quand il n’est pas loué', () => {
    expect(positionPurpose({ staff: false, rental: null, now })).toBe(PositionPurpose.NotRented);
  });

  it('jamais pendant une location normale', () => {
    expect(() =>
      positionPurpose({ staff: false, rental: rental('2027-01-11T12:00:00Z'), now }),
    ).toThrow('TRACKER_RENTAL_IN_PROGRESS');
  });

  it('retour en retard : visible si le locataire a accepté le traceur', () => {
    expect(positionPurpose({ staff: false, rental: rental('2027-01-10T11:00:00Z'), now })).toBe(
      PositionPurpose.LateReturn,
    );
    expect(() =>
      positionPurpose({ staff: false, rental: rental('2027-01-10T11:00:00Z', null), now }),
    ).toThrow('TRACKER_CONSENT_MISSING');
  });

  it('l’équipe peut agir pendant la location, avec le même accord du locataire', () => {
    expect(positionPurpose({ staff: true, rental: rental('2027-01-11T12:00:00Z'), now })).toBe(
      PositionPurpose.StaffIncident,
    );
    expect(() =>
      positionPurpose({ staff: true, rental: rental('2027-01-11T12:00:00Z', null), now }),
    ).toThrow('TRACKER_CONSENT_MISSING');
  });
});
