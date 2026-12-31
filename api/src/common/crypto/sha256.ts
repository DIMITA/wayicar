import { createHash } from 'node:crypto';

/** Empreinte de longueur fixe : deux secrets se comparent en temps constant. */
export const sha256 = (value: string): Buffer => createHash('sha256').update(value).digest();

export const sha256Hex = (value: string): string => sha256(value).toString('hex');
