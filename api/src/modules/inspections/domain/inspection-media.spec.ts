import { assertMediaQuality, MediaCheck } from './inspection-media';
import { ruleCode } from './rule-code.spec-helper';

const receivedAt = new Date('2026-10-24T09:00:00Z');
const photo: MediaCheck = {
  kind: 'PHOTO',
  bytes: 2_000_000,
  size: { width: 1600, height: 1200 },
  capturedAt: new Date('2026-10-24T08:58:00Z'),
  receivedAt,
  limits: {
    photoMaxBytes: 15_000_000,
    videoMaxBytes: 60_000_000,
    minPhotoSide: 640,
    maxCaptureAgeMinutes: 1440,
  },
};

describe('Contrôle des médias à l’envoi (MFC-08C §5, §8)', () => {
  it('accepte une photo nette, récente, de taille raisonnable', () => {
    expect(ruleCode(() => assertMediaQuality(photo))).toBeNull();
  });

  it('format illisible ou fichier corrompu', () => {
    expect(ruleCode(() => assertMediaQuality({ ...photo, size: null }))).toBe('MEDIA_UNREADABLE');
  });

  it('définition insuffisante pour servir de preuve', () => {
    expect(
      ruleCode(() => assertMediaQuality({ ...photo, size: { width: 640, height: 480 } })),
    ).toBe('MEDIA_RESOLUTION_TOO_LOW');
  });

  it('fichier trop lourd', () => {
    expect(ruleCode(() => assertMediaQuality({ ...photo, bytes: 15_000_001 }))).toBe(
      'MEDIA_TOO_LARGE',
    );
    expect(
      ruleCode(() =>
        assertMediaQuality({ ...photo, kind: 'VIDEO', size: null, bytes: 50_000_000 }),
      ),
    ).toBeNull();
  });

  it('photo prise dans le futur ou trop ancienne : pas une preuve du jour', () => {
    expect(
      ruleCode(() =>
        assertMediaQuality({ ...photo, capturedAt: new Date('2026-10-24T09:06:00Z') }),
      ),
    ).toBe('MEDIA_CAPTURE_TIME_INVALID');
    expect(
      ruleCode(() =>
        assertMediaQuality({ ...photo, capturedAt: new Date('2026-10-23T08:59:00Z') }),
      ),
    ).toBe('MEDIA_CAPTURE_TIME_INVALID');
  });

  it('sans heure de prise de vue, l’horodatage serveur fait foi', () => {
    expect(ruleCode(() => assertMediaQuality({ ...photo, capturedAt: null }))).toBeNull();
  });
});
