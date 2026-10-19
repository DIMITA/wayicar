import { Injectable, Logger } from '@nestjs/common';

export interface OutgoingMessage {
  channel: 'SMS' | 'EMAIL';
  to: string;
  subject?: string;
  text: string;
}

/** Transport bas niveau (SMS, e-mail). Les fournisseurs réels s'y brancheront. */
export abstract class MessageSender {
  abstract send(message: OutgoingMessage): Promise<void>;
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
