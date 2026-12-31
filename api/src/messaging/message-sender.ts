import { Injectable, Logger } from '@nestjs/common';

export interface OutgoingMessage {
  channel: 'SMS' | 'EMAIL';
  to: string;
  subject?: string;
  text: string;
  /** E-mail seulement. */
  attachments?: { filename: string; contentType: string; content: Buffer }[];
}

export interface SendReceipt {
  /** Identifiant chez le fournisseur, pour rapprocher ses accusés de réception. */
  providerMessageId?: string;
}

/**
 * Transport bas niveau (SMS, e-mail). Les fournisseurs réels s'y brancheront et lèveront une
 * DeliveryFailure qualifiée (adresse invalide, quota) ; toute autre erreur est une panne passagère.
 */
export abstract class MessageSender {
  abstract send(message: OutgoingMessage): Promise<SendReceipt | void>;
}

/** Développement uniquement : écrit les messages, OTP compris, dans les journaux. Interdit en production. */
@Injectable()
export class ConsoleMessageSender extends MessageSender {
  private readonly logger = new Logger('Messages');

  send(message: OutgoingMessage): Promise<void> {
    this.logger.log(
      `[${message.channel}] → ${message.to} : ${message.subject ? `${message.subject} — ` : ''}${message.text}`,
    );
    return Promise.resolve();
  }
}
