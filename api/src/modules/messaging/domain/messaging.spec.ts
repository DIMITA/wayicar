import { BookingStatus as S } from '../../bookings/domain/booking-status';
import { canBlock, conversationState, eventEntry, maskContacts } from './messaging';

describe('maskContacts (cahier §9 « masquage des coordonnées avant confirmation »)', () => {
  it.each([
    ['Appelez-moi au +229 01 97 12 45 67 ce soir', 'Appelez-moi au [masqué] ce soir'],
    ['mon numéro : 97.12.45.67', 'mon numéro : [masqué]'],
    ['0197124567', '[masqué]'],
    ['écrivez à jean.dupont@exemple.com svp', 'écrivez à [masqué] svp'],
    ['https://wa.me/22997124567 merci', '[masqué] merci'],
    ['voir www.exemple.com/moi', 'voir [masqué]'],
  ])('masque « %s »', (text, expected) => {
    expect(maskContacts(text)).toEqual({ text: expected, masked: true });
  });

  it.each([
    'Le prix est de 35 000 FCFA pour 3 jours',
    'Du 24-10-2026 au 27.10.2026',
    'Rendez-vous le 24/10/2026 à 09:00',
    'Merci, à samedi !',
  ])('laisse « %s »', (text) => {
    expect(maskContacts(text)).toEqual({ text, masked: false });
  });
});

describe('conversationState (RG-MSG-01)', () => {
  const now = new Date('2026-10-20T09:00:00Z');
  const at = (days: number) => new Date(now.getTime() + days * 86_400_000);
  const state = (status: S, endedAt: Date) => conversationState({ status, endedAt }, now, 30);

  it('reste ouverte tant que la réservation est active, même en retard', () => {
    expect(state(S.PendingOwner, at(5)).open).toBe(true);
    expect(state(S.InProgress, at(-90)).open).toBe(true);
    expect(state(S.Disputed, at(-90)).open).toBe(true);
  });

  it('se ferme 30 jours après la fin de la location', () => {
    expect(state(S.Completed, at(-29)).open).toBe(true);
    expect(state(S.Completed, at(-31)).open).toBe(false);
  });

  it('se ferme aussi après une annulation ou un refus', () => {
    expect(state(S.Cancelled, at(-31)).open).toBe(false);
    expect(state(S.Refused, at(-1)).open).toBe(true);
  });

  it('ne montre les coordonnées qu’une fois la réservation payée', () => {
    expect(state(S.PendingPayment, at(5)).contactsAllowed).toBe(false);
    expect(state(S.Cancelled, at(5)).contactsAllowed).toBe(false);
    expect(state(S.Confirmed, at(5)).contactsAllowed).toBe(true);
    expect(state(S.Completed, at(-1)).contactsAllowed).toBe(true);
  });
});

describe('canBlock', () => {
  it('jamais pendant une location : la remise et le retour demandent de se parler', () => {
    expect([S.Confirmed, S.InProgress, S.Disputed].some(canBlock)).toBe(false);
    expect([S.PendingOwner, S.Completed, S.Cancelled].every(canBlock)).toBe(true);
  });
});

describe('eventEntry', () => {
  it('écrit les étapes de la réservation dans le fil', () => {
    expect(eventEntry(S.Confirmed)).toEqual({
      text: 'Paiement reçu · réservation confirmée',
      tone: 'SUCCESS',
    });
    expect(eventEntry(S.Disputed)?.tone).toBe('WARNING');
    expect(eventEntry(null)).toBeNull();
  });
});
