import { contentDigest, InspectionContent } from './inspection-content';

const content: InspectionContent = {
  bookingId: 'b1',
  phase: 'CHECK_IN',
  version: 4,
  mileageKm: 48_210,
  fuelLevel: 'FULL',
  accessories: ['REGISTRATION', 'KEYS'],
  notes: { OWNER: 'Rayure aile avant' },
  media: [
    { id: 'm2', zone: 'REAR', sha256: 'b'.repeat(64) },
    { id: 'm1', zone: 'FRONT', sha256: 'a'.repeat(64) },
  ],
  damages: [
    {
      id: 'd1',
      type: 'SCRATCH_DENT',
      severity: 'MINOR',
      zone: 'FRONT',
      description: 'Rayure',
      estimatedAmount: null,
      mediaIds: ['m1'],
    },
  ],
  signatures: [
    { party: 'OWNER', userId: 'u1', version: 4, signedAt: '2026-10-24T09:04:00.000Z' },
    { party: 'RENTER', userId: 'u2', version: 4, signedAt: '2026-10-24T09:06:00.000Z' },
  ],
};

describe('Empreinte du contenu validé (MFC-08C §11, MFC-08F §11)', () => {
  it('est une empreinte SHA-256 hexadécimale', () => {
    expect(contentDigest(content)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('ne dépend pas de l’ordre de lecture des médias ni des accessoires', () => {
    expect(
      contentDigest({
        ...content,
        media: [...content.media].reverse(),
        accessories: ['KEYS', 'REGISTRATION'],
      }),
    ).toBe(contentDigest(content));
  });

  it('change dès qu’un relevé, une photo ou une signature change', () => {
    const digest = contentDigest(content);
    expect(contentDigest({ ...content, mileageKm: 48_211 })).not.toBe(digest);
    expect(
      contentDigest({
        ...content,
        media: [{ ...content.media[0], sha256: 'c'.repeat(64) }, content.media[1]],
      }),
    ).not.toBe(digest);
    expect(contentDigest({ ...content, signatures: content.signatures.slice(0, 1) })).not.toBe(
      digest,
    );
  });
});
