import { NotificationPriority as P } from './notification-catalog';
import { NotificationRuleError } from './notification-rule-error';
import { assertCanHide, assertTemplateVersion, InboxStatus, isExpired } from './inbox';

const codeOf = (action: () => unknown) => {
  try {
    action();
  } catch (error) {
    if (error instanceof NotificationRuleError) return error.code;
    throw error;
  }
  return null;
};

describe('Centre de notifications (MFC-09D §6)', () => {
  it('garde visible une notification critique tant qu’elle n’est pas lue', () => {
    expect(codeOf(() => assertCanHide({ priority: P.Critical, readAt: null }))).toBe(
      'NOTIFICATION_CRITICAL_UNACKNOWLEDGED',
    );
    expect(() => assertCanHide({ priority: P.Critical, readAt: new Date() })).not.toThrow();
    expect(() => assertCanHide({ priority: P.High, readAt: null })).not.toThrow();
  });

  it('considère comme expirée une notification au-delà de sa durée de conservation', () => {
    const now = new Date('2026-10-23T10:00:00Z');
    expect(isExpired({ expiresAt: new Date('2026-10-23T09:59:59Z') }, now)).toBe(true);
    expect(isExpired({ expiresAt: new Date('2026-10-24T00:00:00Z') }, now)).toBe(false);
    expect(Object.values(InboxStatus)).toEqual(['UNREAD', 'READ', 'ARCHIVED', 'DELETED']);
  });
});

describe('Versions des modèles (MFC-09 §6)', () => {
  const base = {
    subject: 'Versement effectué',
    body: 'Bonjour {firstName}, {amount} versés ({number}).',
  };

  it('accepte une version qui reprend les variables du modèle', () => {
    expect(() =>
      assertTemplateVersion(base, 'Votre versement', '{firstName}, nous avons versé {amount}.'),
    ).not.toThrow();
  });

  it('refuse une variable que l’événement ne fournit pas', () => {
    expect(
      codeOf(() => assertTemplateVersion(base, 'Versement', 'Bonjour {firstName}, {iban}.')),
    ).toBe('TEMPLATE_INCOMPLETE');
  });

  it('refuse un modèle vide', () => {
    expect(codeOf(() => assertTemplateVersion(base, 'Versement', ''))).toBe('TEMPLATE_INCOMPLETE');
  });
});
