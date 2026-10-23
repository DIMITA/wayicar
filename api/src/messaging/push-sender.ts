import { Injectable, Logger } from '@nestjs/common';

export interface PushMessage {
  tokens: string[];
  title: string;
  body: string;
  /** Contexte pour ouvrir le bon écran : identifiant de la notification, lien métier. */
  data: Record<string, string>;
}

export interface PushResult {
  providerMessageId?: string;
  /** Jetons refusés par le fournisseur (appli désinstallée, jeton expiré) : à oublier. */
  invalidTokens: string[];
}

/** Transport des notifications push (FCM, APNs, Web Push). Les fournisseurs réels s'y brancheront. */
export abstract class PushSender {
  abstract send(message: PushMessage): Promise<PushResult>;
}

/** Développement : écrit les push dans les journaux. Interdit en production. */
@Injectable()
export class ConsolePushSender extends PushSender {
  private readonly logger = new Logger('Push');

  send(message: PushMessage): Promise<PushResult> {
    this.logger.log(
      `[PUSH] → ${message.tokens.length} appareil(s) : ${message.title} — ${message.body}`,
    );
    return Promise.resolve({ invalidTokens: [] });
  }
}
