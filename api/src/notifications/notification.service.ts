import { NotificationTemplate } from './templates';

/** Écran métier ouvert depuis la notification (MFC-09D §3 « accès au contexte »). */
export type NotificationLinkType =
  | 'BOOKING'
  | 'CONTRACT'
  | 'VEHICLE'
  | 'KYC'
  | 'PAYOUT'
  | 'CAMPAIGN'
  | 'DISPUTE'
  | 'WALLET'
  | 'CONVERSATION'
  | 'REPORT'
  | 'INVITATION';

export interface NotificationLink {
  type: NotificationLinkType;
  id: string;
}

export interface Notification {
  userId: string;
  template: NotificationTemplate;
  params?: Record<string, string>;
  /** Adresse supplémentaire à prévenir, par exemple l'ancien e-mail après un changement (RM-12). */
  extraEmail?: string;
  link?: NotificationLink;
  /**
   * Identifiant de l'événement d'origine : rejouer le même événement (tâche relancée, balayage)
   * ne notifie pas deux fois (MFC-09A §6).
   */
  eventKey?: string;
}

/**
 * Point d'entrée unique des notifications (MFC-09). L'appel enregistre la notification et
 * programme ses envois ; il n'échoue jamais à cause d'un canal.
 */
export abstract class NotificationService {
  abstract notify(notification: Notification): Promise<void>;
}
