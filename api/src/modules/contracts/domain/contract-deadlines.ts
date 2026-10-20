const HOUR = 3_600_000;

export enum DocumentKind {
  Contract = 'CONTRACT',
  Amendment = 'AMENDMENT',
}

export interface SignatureDelays {
  /** Le contrat se signe au plus tard N heures après l'heure de départ prévue. */
  graceHoursAfterStart: number;
  /** Avenant généré pendant la location : délai à compter de sa génération. */
  amendmentSignatureHours: number;
  /** Fenêtre minimale laissée aux signataires, même pour un document généré tardivement. */
  minWindowHours: number;
}

export interface DeadlineInput {
  kind: DocumentKind;
  startAt: Date;
  rentalStarted: boolean;
  generatedAt: Date;
}

/** MFC-07B §8 : liens de signature limités dans le temps. Valeurs non chiffrées par le cahier. */
export function signatureDeadline(input: DeadlineInput, delays: SignatureDelays): Date {
  const base =
    input.kind === DocumentKind.Amendment && input.rentalStarted
      ? input.generatedAt.getTime() + delays.amendmentSignatureHours * HOUR
      : input.startAt.getTime() + delays.graceHoursAfterStart * HOUR;
  const minimum = input.generatedAt.getTime() + delays.minWindowHours * HOUR;
  return new Date(Math.max(base, minimum));
}

export function reminderDue(
  deadline: Date,
  hoursBefore: number,
  now: Date,
  reminderSentAt: Date | null,
): boolean {
  if (reminderSentAt || now >= deadline) return false;
  return now.getTime() >= deadline.getTime() - hoursBefore * HOUR;
}

export function retentionUntil(sealedAt: Date, years: number): string {
  const until = new Date(sealedAt);
  until.setUTCFullYear(until.getUTCFullYear() + years);
  return until.toISOString().slice(0, 10);
}

/** Un contrat par réservation (MFC-07 §6) : son numéro reprend celui de la réservation. */
export function contractNumber(bookingReference: string): string {
  return `CT-${bookingReference.replace(/^WC-/, '')}`;
}

/** Séquence 0 : le contrat ; n : avenant n° n (MFC-07C §6). */
export function documentNumber(contract: string, sequence: number): string {
  return sequence === 0 ? contract : `${contract}-A${sequence}`;
}
