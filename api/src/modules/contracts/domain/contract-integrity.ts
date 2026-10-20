import { createHash } from 'node:crypto';

export type IntegrityStatus = 'VALID' | 'ANOMALY';

export const sha256Hex = (content: Buffer) => createHash('sha256').update(content).digest('hex');

/** MFC-07G RM-04 : l'empreinte recalculée doit égaler l'empreinte archivée. */
export function integrityOf(expectedSha256: string, content: Buffer): IntegrityStatus {
  return sha256Hex(content) === expectedSha256 ? 'VALID' : 'ANOMALY';
}
