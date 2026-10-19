import { MessageSender, OutgoingMessage } from '../../src/messaging/message-sender';

export class RecordingMessageSender extends MessageSender {
  readonly sent: OutgoingMessage[] = [];
  /** Simule une panne du fournisseur SMS / e-mail. */
  failing = false;

  send(message: OutgoingMessage): Promise<void> {
    if (this.failing) return Promise.reject(new Error('Fournisseur indisponible'));
    this.sent.push(message);
    return Promise.resolve();
  }

  lastCodeFor(destination: string): string {
    const message = [...this.sent]
      .reverse()
      .find((m) => m.to === destination && /\b\d{6}\b/.test(m.text));
    const code = message?.text.match(/\b(\d{6})\b/)?.[1];
    if (!code) throw new Error(`Aucun code envoyé à ${destination}`);
    return code;
  }

  messagesTo(destination: string): OutgoingMessage[] {
    return this.sent.filter((m) => m.to === destination);
  }

  clear(): void {
    this.sent.length = 0;
    this.failing = false;
  }
}
