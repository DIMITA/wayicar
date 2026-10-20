import {
  contractNumber,
  documentNumber,
  DocumentKind,
  reminderDue,
  retentionUntil,
  signatureDeadline,
  SignatureDelays,
} from './contract-deadlines';

const HOUR = 3_600_000;
const delays: SignatureDelays = {
  graceHoursAfterStart: 6,
  amendmentSignatureHours: 48,
  minWindowHours: 2,
};
const start = new Date('2026-11-02T09:00:00Z');
const at = (hoursFromStart: number) => new Date(start.getTime() + hoursFromStart * HOUR);

describe('Délai de signature (MFC-07B §7, §8 « liens limités dans le temps »)', () => {
  it('contrat : jusqu’au départ plus le délai de grâce', () => {
    expect(
      signatureDeadline(
        { kind: DocumentKind.Contract, startAt: start, rentalStarted: false, generatedAt: at(-48) },
        delays,
      ),
    ).toEqual(at(6));
  });

  it('avenant avant le départ : même échéance que le contrat', () => {
    expect(
      signatureDeadline(
        {
          kind: DocumentKind.Amendment,
          startAt: start,
          rentalStarted: false,
          generatedAt: at(-30),
        },
        delays,
      ),
    ).toEqual(at(6));
  });

  it('avenant pendant la location : délai propre à compter de sa génération', () => {
    expect(
      signatureDeadline(
        { kind: DocumentKind.Amendment, startAt: start, rentalStarted: true, generatedAt: at(20) },
        delays,
      ),
    ).toEqual(at(68));
  });

  it('laisse toujours une fenêtre minimale, même générée tardivement ou renvoyée', () => {
    expect(
      signatureDeadline(
        { kind: DocumentKind.Contract, startAt: start, rentalStarted: false, generatedAt: at(5) },
        delays,
      ),
    ).toEqual(at(7));
  });
});

describe('Rappel avant expiration (MFC-07B §12)', () => {
  const deadline = at(6);

  it('dû dans la fenêtre de rappel, une seule fois', () => {
    expect(reminderDue(deadline, 12, at(-6), null)).toBe(true);
    expect(reminderDue(deadline, 12, at(-6), at(-7))).toBe(false);
  });

  it('ni trop tôt, ni après l’échéance', () => {
    expect(reminderDue(deadline, 12, at(-7), null)).toBe(false);
    expect(reminderDue(deadline, 12, at(6), null)).toBe(false);
  });
});

describe('Conservation (MFC-07D §6 : durée configurable)', () => {
  it('échéance = scellement + N années, en date', () => {
    expect(retentionUntil(new Date('2026-11-02T23:30:00Z'), 10)).toBe('2036-11-02');
  });
});

describe('Numérotation (MFC-07A §3 numéro unique, MFC-07C §6 avenants séquentiels)', () => {
  it('dérive du numéro de réservation', () => {
    expect(contractNumber('WC-7K3M9QXA')).toBe('CT-7K3M9QXA');
  });

  it('numérote les avenants à la suite du contrat', () => {
    expect(documentNumber('CT-7K3M9QXA', 0)).toBe('CT-7K3M9QXA');
    expect(documentNumber('CT-7K3M9QXA', 1)).toBe('CT-7K3M9QXA-A1');
    expect(documentNumber('CT-7K3M9QXA', 12)).toBe('CT-7K3M9QXA-A12');
  });
});
