import { assertMessage } from './dispute-messages';
import { DisputeStatus as S } from './dispute-status';
import { ruleCode } from './rule-code.spec-helper';

const message = {
  body: 'La rayure était déjà là au départ, voyez la photo avant gauche.',
  status: S.Mediation,
  count: 10,
  recentByAuthor: 2,
  limits: { maxLength: 2000, maxPerDispute: 200, maxPerHour: 20 },
};
const code = (overrides: Partial<typeof message>) =>
  ruleCode(() => assertMessage({ ...message, ...overrides }));

describe('messagerie du dossier (MFC-11C §3, échanges trop longs)', () => {
  it('accepte un message pendant l’instruction et le recours', () => {
    for (const status of [
      S.Open,
      S.Investigating,
      S.AwaitingInfo,
      S.Mediation,
      S.Recommended,
      S.Appealed,
    ]) {
      expect(code({ status })).toBeNull();
    }
    expect(code({ status: S.DecisionValidated })).toBeNull();
  });

  it('refuse un message vide ou trop long', () => {
    expect(code({ body: '   ' })).toBe('DISPUTE_MESSAGE_REQUIRED');
    expect(code({ body: 'a'.repeat(2001) })).toBe('DISPUTE_MESSAGE_TOO_LONG');
    expect(code({ body: 'a'.repeat(2000) })).toBeNull();
  });

  it('plafonne le fil et le rythme d’envoi', () => {
    expect(code({ count: 200 })).toBe('DISPUTE_MESSAGE_LIMIT');
    expect(code({ recentByAuthor: 20 })).toBe('DISPUTE_MESSAGE_RATE');
  });

  it('le fil est fermé pendant le paiement et après la clôture', () => {
    expect(code({ status: S.PaymentInProgress })).toBe('DISPUTE_CLOSED_FOR_MESSAGES');
    expect(code({ status: S.Closed })).toBe('DISPUTE_CLOSED_FOR_MESSAGES');
  });
});
