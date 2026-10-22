import { isValidIdempotencyKey, replayDecision, requestFingerprint } from './idempotency';

describe('Idempotency-Key : même clé, même utilisateur, même route → même réponse', () => {
  describe('isValidIdempotencyKey', () => {
    it('accepte un UUID ou un jeton court sans espace', () => {
      expect(isValidIdempotencyKey('5f0c7c1e-2d1a-4a4e-9b62-0f6f3f1c2a10')).toBe(true);
      expect(isValidIdempotencyKey('vehicule:creation.42_a')).toBe(true);
    });

    it('refuse une clé vide, trop longue ou avec des caractères hors liste', () => {
      expect(isValidIdempotencyKey('')).toBe(false);
      expect(isValidIdempotencyKey('a'.repeat(101))).toBe(false);
      expect(isValidIdempotencyKey('clé avec espace')).toBe(false);
    });
  });

  describe('requestFingerprint', () => {
    it('identique pour le même corps, quel que soit l’ordre des champs', () => {
      expect(requestFingerprint({ a: 1, b: { c: 2, d: 3 } }, [])).toBe(
        requestFingerprint({ b: { d: 3, c: 2 }, a: 1 }, []),
      );
    });

    it('différente si le corps ou un fichier change', () => {
      const file = Buffer.from('photo');
      expect(requestFingerprint({ a: 1 }, [file])).not.toBe(requestFingerprint({ a: 2 }, [file]));
      expect(requestFingerprint({ a: 1 }, [file])).not.toBe(
        requestFingerprint({ a: 1 }, [Buffer.from('autre')]),
      );
      expect(requestFingerprint({ a: 1 }, [file])).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  describe('replayDecision : clé déjà vue', () => {
    const hash = 'h'.repeat(64);

    it('rejoue la réponse enregistrée d’une même requête terminée', () => {
      expect(replayDecision({ requestHash: hash, status: 'COMPLETED' }, hash)).toBe('REPLAY');
    });

    it('signale une requête identique encore en cours', () => {
      expect(replayDecision({ requestHash: hash, status: 'IN_PROGRESS' }, hash)).toBe(
        'IN_PROGRESS',
      );
    });

    it('refuse la réutilisation de la clé pour une autre requête', () => {
      expect(replayDecision({ requestHash: hash, status: 'COMPLETED' }, 'x'.repeat(64))).toBe(
        'MISMATCH',
      );
    });
  });
});
