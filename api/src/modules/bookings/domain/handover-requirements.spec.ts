import { BookingStatus } from './booking-status';
import { checkInRequirements, checkOutRequirements } from './handover-requirements';

const HOUR = 3_600_000;
const startAt = new Date('2026-11-02T09:00:00Z');
const ready = {
  status: BookingStatus.Confirmed,
  startAt,
  now: new Date(startAt.getTime() - 2 * HOUR),
  opensHoursBefore: 12,
  contractSigned: true,
  missingInspectionItems: [] as string[],
};

describe('checkInRequirements : pré-requis affichés avant la tentative de check-in (MFC-05E)', () => {
  it('tous remplis', () => {
    expect(checkInRequirements(ready)).toEqual([
      expect.objectContaining({ code: 'CHECK_IN_WINDOW_OPEN', met: true }),
      expect.objectContaining({ code: 'CONTRACT_SIGNED', met: true }),
      expect.objectContaining({ code: 'INSPECTION_COMPLETE', met: true }),
    ]);
  });

  it('fenêtre pas encore ouverte : indique l’heure d’ouverture', () => {
    const [window] = checkInRequirements({
      ...ready,
      now: new Date(startAt.getTime() - 13 * HOUR),
    })!;
    expect(window).toEqual({
      code: 'CHECK_IN_WINDOW_OPEN',
      met: false,
      availableAt: new Date(startAt.getTime() - 12 * HOUR),
      message: 'Le check-in ouvre 12 h avant le départ.',
    });
  });

  it('contrat non signé, état des lieux incomplet', () => {
    const requirements = checkInRequirements({
      ...ready,
      contractSigned: false,
      missingInspectionItems: ['PHOTO_INTERIOR', 'MILEAGE'],
    })!;
    expect(requirements.filter((r) => !r.met).map((r) => r.code)).toEqual([
      'CONTRACT_SIGNED',
      'INSPECTION_COMPLETE',
    ]);
    expect(requirements.every((r) => r.message.length > 0)).toBe(true);
    expect(requirements[2].missing).toEqual(['PHOTO_INTERIOR', 'MILEAGE']);
  });

  it('sans objet hors d’une réservation confirmée', () => {
    expect(checkInRequirements({ ...ready, status: BookingStatus.InProgress })).toBeNull();
    expect(checkInRequirements({ ...ready, status: BookingStatus.PendingPayment })).toBeNull();
  });
});

describe('checkOutRequirements', () => {
  it('état des lieux de retour, pendant la location seulement', () => {
    expect(
      checkOutRequirements({
        status: BookingStatus.InProgress,
        missingInspectionItems: ['FUEL_LEVEL'],
      }),
    ).toEqual([
      expect.objectContaining({ code: 'INSPECTION_COMPLETE', met: false, missing: ['FUEL_LEVEL'] }),
    ]);
    expect(
      checkOutRequirements({ status: BookingStatus.Confirmed, missingInspectionItems: [] }),
    ).toBeNull();
  });
});
