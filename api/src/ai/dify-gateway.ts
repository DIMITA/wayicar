import { Logger } from '@nestjs/common';
import { sha256Hex } from '../common/crypto/sha256';
import { AiAnswer, AiGateway, AiQuestion, AiTask, aiUnavailable } from './ai-gateway';

const TIMEOUT_MS = 45_000;

export interface DifyConfig {
  /** Par exemple https://dify.exemple.com/v1 */
  baseUrl: string;
  chatKey: string;
  workflowKey: string;
}

interface ChatReply {
  answer?: string;
  conversation_id?: string;
}
interface WorkflowReply {
  data?: { status?: string; outputs?: { result?: unknown } | null };
}

/**
 * Dify auto-hébergé (https://docs.dify.ai). Deux applications : un chat pour l'assistant, un
 * workflow pour les tâches (entrées `instructions` et `content`, sortie `result`). La personne
 * n'est connue de Dify que par une empreinte.
 */
export class DifyGateway extends AiGateway {
  readonly enabled = true;
  private readonly logger = new Logger('Dify');

  constructor(
    private readonly config: DifyConfig,
    private readonly http: typeof fetch = fetch,
  ) {
    super();
  }

  async complete({ instructions, content, userId }: AiTask): Promise<string> {
    const reply = await this.post<WorkflowReply>('workflows/run', this.config.workflowKey, {
      inputs: { instructions, content },
      response_mode: 'blocking',
      user: reference(userId),
    });
    const result = reply?.data?.status === 'succeeded' ? reply.data.outputs?.result : null;
    if (typeof result !== 'string' || !result.trim()) throw aiUnavailable();
    return result.trim();
  }

  async ask(question: AiQuestion): Promise<AiAnswer> {
    const { conversationId } = question;
    const reply =
      (await this.chat(question, conversationId)) ??
      // Conversation expirée chez Dify, ou celle d'une autre personne : on en ouvre une.
      (conversationId ? await this.chat(question) : null);
    if (!reply?.answer?.trim() || !reply.conversation_id) throw aiUnavailable();
    return { answer: reply.answer.trim(), conversationId: reply.conversation_id };
  }

  private chat({ question, instructions, context, userId }: AiQuestion, conversationId = '') {
    return this.post<ChatReply>('chat-messages', this.config.chatKey, {
      query: question,
      inputs: { instructions, context },
      response_mode: 'blocking',
      conversation_id: conversationId,
      user: reference(userId),
      auto_generate_name: false,
    });
  }

  /** null : introuvable (404). Le corps d'une erreur n'est jamais journalisé, il peut citer l'envoi. */
  private async post<Reply>(path: string, key: string, body: object): Promise<Reply | null> {
    let response: Response;
    try {
      response = await this.http(`${this.config.baseUrl}/${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return (await response.json()) as Reply;
    } catch (error) {
      this.logger.warn(`${path} injoignable : ${(error as Error).name}`);
      throw aiUnavailable();
    }
    if (response.status === 404) return null;
    this.logger.warn(`${path} a répondu ${response.status}`);
    throw aiUnavailable();
  }
}

const reference = (userId: string) => sha256Hex(`wayicar:${userId}`).slice(0, 32);
