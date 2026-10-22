import { createHash } from 'node:crypto';

/** Contenu figé par la validation : ce que les deux parties ont signé. */
export interface InspectionContent {
  bookingId: string;
  phase: string;
  version: number;
  mileageKm: number | null;
  fuelLevel: string | null;
  accessories: readonly string[];
  notes: Partial<Record<string, string>>;
  media: readonly { id: string; zone: string; sha256: string }[];
  damages: readonly {
    id: string;
    type: string;
    severity: string;
    zone: string;
    description: string;
    estimatedAmount: number | null;
    mediaIds: readonly string[];
  }[];
  signatures: readonly { party: string; userId: string; version: number; signedAt: string }[];
}

const byId = <T extends { id: string }>(items: readonly T[]) =>
  [...items].sort((a, b) => a.id.localeCompare(b.id));

/**
 * Empreinte SHA-256 du contenu validé (MFC-08C §11, MFC-08F §11). Les champs sont listés dans un
 * ordre fixe et les collections triées : la même saisie donne toujours la même empreinte.
 */
export function contentDigest(content: InspectionContent): string {
  const canonical = [
    content.bookingId,
    content.phase,
    content.version,
    content.mileageKm,
    content.fuelLevel,
    [...content.accessories].sort(),
    [content.notes.OWNER ?? null, content.notes.RENTER ?? null],
    byId(content.media).map((item) => [item.id, item.zone, item.sha256]),
    byId(content.damages).map((damage) => [
      damage.id,
      damage.type,
      damage.severity,
      damage.zone,
      damage.description,
      damage.estimatedAmount,
      [...damage.mediaIds].sort(),
    ]),
    content.signatures.map((signature) => [
      signature.party,
      signature.userId,
      signature.version,
      signature.signedAt,
    ]),
  ];
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}
