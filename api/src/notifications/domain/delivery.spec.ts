import { DeliveryFailure, FailureKind } from '../../messaging/delivery-failure';
import {
  advanceStatus,
  classifyFailure,
  DeliveryStatus as S,
  fitText,
  nextAttemptAt,
  receiptStatusOf,
} from './delivery';

const POLICY = { maxAttempts: 4, retryDelaysSeconds: [30, 120, 600], quotaRetryDelaySeconds: 900 };
const now = new Date('2026-10-23T10:00:00Z');
const after = (seconds: number) => new Date(now.getTime() + seconds * 1000);

describe('Relance des envois (MFC-09C §6)', () => {
  it('relance une panne passagère selon les délais configurés', () => {
    expect(nextAttemptAt(1, FailureKind.Transient, now, POLICY)).toEqual(after(30));
    expect(nextAttemptAt(2, FailureKind.Transient, now, POLICY)).toEqual(after(120));
    expect(nextAttemptAt(3, FailureKind.Transient, now, POLICY)).toEqual(after(600));
  });

  it('abandonne après le nombre maximal de tentatives', () => {
    expect(nextAttemptAt(4, FailureKind.Transient, now, POLICY)).toBeNull();
  });

  it('attend plus longtemps quand le quota du fournisseur est dépassé', () => {
    expect(nextAttemptAt(1, FailureKind.Quota, now, POLICY)).toEqual(after(900));
  });

  it('ne relance pas une adresse invalide ou un jeton expiré', () => {
    expect(nextAttemptAt(1, FailureKind.Permanent, now, POLICY)).toBeNull();
  });

  it('reprend le dernier délai quand la liste est plus courte que les tentatives', () => {
    expect(nextAttemptAt(3, FailureKind.Transient, now, { ...POLICY, retryDelaysSeconds: [10] })).toEqual(
      after(10),
    );
  });
});

describe('Classement des erreurs fournisseur (MFC-09C §8)', () => {
  it('garde le code et la nature d’un échec connu', () => {
    expect(
      classifyFailure(new DeliveryFailure('TOKEN_EXPIRED', FailureKind.Permanent, 'Jeton expiré')),
    ).toEqual({ code: 'TOKEN_EXPIRED', kind: FailureKind.Permanent, message: 'Jeton expiré' });
  });

  it('traite une erreur inconnue comme une panne passagère', () => {
    expect(classifyFailure(new Error('ECONNRESET'))).toEqual({
      code: 'PROVIDER_UNAVAILABLE',
      kind: FailureKind.Transient,
      message: 'ECONNRESET',
    });
  });
});

describe('Accusés de réception (MFC-09F §5)', () => {
  it('fait avancer le statut sans jamais reculer', () => {
    expect(advanceStatus(S.Sent, S.Delivered)).toBe(S.Delivered);
    expect(advanceStatus(S.Delivered, S.Read)).toBe(S.Read);
    expect(advanceStatus(S.Read, S.Delivered)).toBeNull();
    expect(advanceStatus(S.Sent, S.Failed)).toBe(S.Failed);
    expect(advanceStatus(S.Read, S.Failed)).toBeNull();
  });

  it('accepte un « distribué » après un échec signalé à tort', () => {
    expect(advanceStatus(S.Failed, S.Delivered)).toBe(S.Delivered);
  });

  it('reconnaît les statuts fournisseur et signale les codes inconnus', () => {
    expect(receiptStatusOf('delivered')).toBe(S.Delivered);
    expect(receiptStatusOf('READ')).toBe(S.Read);
    expect(receiptStatusOf('undelivered')).toBe(S.Failed);
    expect(receiptStatusOf('queued_somewhere')).toBeNull();
  });
});

describe('Longueur des messages (dépassements)', () => {
  it('coupe un texte trop long sur un mot et ajoute une ellipse', () => {
    expect(fitText('Bonjour Awa, votre réservation est confirmée', 20)).toBe('Bonjour Awa, votre…');
    expect(fitText('Court', 20)).toBe('Court');
  });

  it('coupe net un mot plus long que la limite', () => {
    expect(fitText('x'.repeat(30), 10)).toBe(`${'x'.repeat(9)}…`);
  });
});
