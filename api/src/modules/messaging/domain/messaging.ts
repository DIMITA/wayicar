import { BookingStatus } from '../../bookings/domain/booking-status';

const S = BookingStatus;
const DAY_MS = 86_400_000;
const MASK = '[masqué]';

const LINK = /\b(?:https?:\/\/|www\.|wa\.me\/|t\.me\/)\S+/gi;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
/** Au moins 8 chiffres, séparés au plus par une espace, un point ou un tiret. */
const PHONE = /(?:\+|\b)\d(?:[\s.()-]{0,2}\d){7,14}\b/g;
const DATE = /^\d{1,2}[-.]\d{1,2}[-.]\d{4}$/;

/** Coordonnées masquées avant le paiement : elles servent à contourner Wayicar. */
export function maskContacts(text: string): { text: string; masked: boolean } {
  const hidden = text
    .replace(LINK, MASK)
    .replace(EMAIL, MASK)
    .replace(PHONE, (match) => (DATE.test(match) ? match : MASK));
  return { text: hidden, masked: hidden !== text };
}

/** Réservation payée : les parties doivent pouvoir se joindre. */
const PAID: readonly BookingStatus[] = [S.Confirmed, S.InProgress, S.Completed, S.Disputed];
const ENDED: readonly BookingStatus[] = [S.Completed, S.Cancelled, S.Refused, S.Expired];
const NOT_BLOCKABLE: readonly BookingStatus[] = [S.Confirmed, S.InProgress, S.Disputed];

export interface ConversationState {
  open: boolean;
  /** Dernier jour pour écrire, connu une fois la réservation terminée. */
  closesAt: Date | null;
  contactsAllowed: boolean;
}

/** On relit toujours ses échanges ; on n'écrit plus passé le délai de clôture (RG-MSG-01). */
export function conversationState(
  { status, endedAt }: { status: BookingStatus; endedAt: Date },
  now: Date,
  openDaysAfterEnd: number,
): ConversationState {
  const contactsAllowed = PAID.includes(status);
  if (!ENDED.includes(status)) return { open: true, closesAt: null, contactsAllowed };
  const closesAt = new Date(endedAt.getTime() + openDaysAfterEnd * DAY_MS);
  return { open: now < closesAt, closesAt, contactsAllowed };
}

/** On ne coupe pas la parole à quelqu'un dont on a le véhicule, ou l'inverse. */
export const canBlock = (status: BookingStatus) => !NOT_BLOCKABLE.includes(status);

export type EventTone = 'SUCCESS' | 'DONE' | 'INFORMATION' | 'WARNING';

const EVENTS: Record<BookingStatus, { text: string; tone: EventTone }> = {
  [S.PendingOwner]: { text: 'Demande de réservation envoyée', tone: 'INFORMATION' },
  [S.PendingPayment]: { text: 'Demande acceptée · paiement attendu', tone: 'INFORMATION' },
  [S.Confirmed]: { text: 'Paiement reçu · réservation confirmée', tone: 'SUCCESS' },
  [S.InProgress]: { text: 'Véhicule remis · location en cours', tone: 'SUCCESS' },
  [S.Completed]: { text: 'Location terminée · véhicule rendu', tone: 'DONE' },
  [S.Disputed]: { text: 'Litige ouvert', tone: 'WARNING' },
  [S.Refused]: { text: 'Demande refusée par le propriétaire', tone: 'INFORMATION' },
  [S.Cancelled]: { text: 'Réservation annulée', tone: 'INFORMATION' },
  [S.Expired]: { text: 'Demande expirée', tone: 'INFORMATION' },
};

export const eventEntry = (status: BookingStatus | null) => (status ? EVENTS[status] : null);
