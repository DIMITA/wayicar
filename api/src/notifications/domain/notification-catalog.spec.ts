import { NotificationTemplate as T } from '../templates';
import {
  isMandatory,
  NotificationCategory as C,
  NotificationPriority as P,
  ruleOf,
  USER_CATEGORIES,
} from './notification-catalog';

describe('Catalogue des notifications (MFC-09A §7, MFC-09B §4)', () => {
  it('classe chaque modèle dans une catégorie et une priorité', () => {
    for (const template of Object.values(T)) {
      const rule = ruleOf(template);
      expect(Object.values(C)).toContain(rule.category);
      expect(Object.values(P)).toContain(rule.priority);
    }
  });

  it('met paiement, sécurité et litige en priorité critique', () => {
    expect(ruleOf(T.PayoutPaid)).toEqual({ category: C.Payments, priority: P.Critical });
    expect(ruleOf(T.PasswordChanged)).toEqual({ category: C.Security, priority: P.Critical });
    expect(ruleOf(T.BookingDisputeOpened)).toEqual({ category: C.Disputes, priority: P.Critical });
  });

  it('met réservation, contrat et état des lieux en priorité élevée', () => {
    expect(ruleOf(T.BookingAccepted).priority).toBe(P.High);
    expect(ruleOf(T.ContractToSign)).toEqual({ category: C.Contracts, priority: P.High });
    expect(ruleOf(T.InspectionToValidate)).toEqual({
      category: C.Inspections,
      priority: P.High,
    });
  });

  it('rend obligatoires la sécurité, les contrats, les transactions et les messages de service', () => {
    expect(isMandatory(C.Security)).toBe(true);
    expect(isMandatory(C.Contracts)).toBe(true);
    expect(isMandatory(C.Payments)).toBe(true);
    expect(isMandatory(C.Service)).toBe(true);
    expect(isMandatory(C.Bookings)).toBe(false);
    expect(isMandatory(C.Marketing)).toBe(false);
  });

  it('ne propose pas les messages de service parmi les catégories réglables', () => {
    expect(USER_CATEGORIES).not.toContain(C.Service);
    expect(USER_CATEGORIES).toContain(C.Marketing);
  });
});
