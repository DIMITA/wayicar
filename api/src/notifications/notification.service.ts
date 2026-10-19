import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MessageSender } from '../messaging/message-sender';
import { User } from '../modules/users/entities/user.entity';
import { NotificationTemplate, renderTemplate } from './templates';

export interface Notification {
  userId: string;
  template: NotificationTemplate;
  params?: Record<string, string>;
  /** Adresse supplémentaire à prévenir, par exemple l'ancien e-mail après un changement (RM-12). */
  extraEmail?: string;
}

/**
 * Point d'entrée unique des notifications (MFC-09).
 * Implémentation minimale : SMS et e-mail via MessageSender. Les préférences, le push, WhatsApp
 * et le centre de notifications arrivent avec le module MFC-09.
 */
export abstract class NotificationService {
  abstract notify(notification: Notification): Promise<void>;
}

@Injectable()
export class DirectNotificationService extends NotificationService {
  private readonly logger = new Logger('Notifications');

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly sender: MessageSender,
  ) {
    super();
  }

  async notify({ userId, template, params = {}, extraEmail }: Notification): Promise<void> {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) return;
    const { subject, text } = renderTemplate(template, {
      firstName: user.firstName,
      ...params,
    });
    const emails = [user.email, extraEmail].filter((email): email is string => !!email);
    const results = await Promise.allSettled([
      this.sender.send({ channel: 'SMS', to: user.phone, text }),
      ...emails.map((to) => this.sender.send({ channel: 'EMAIL', to, subject, text })),
    ]);
    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.warn(`Échec d'envoi de ${template} à ${userId} : ${String(result.reason)}`);
      }
    }
  }
}
