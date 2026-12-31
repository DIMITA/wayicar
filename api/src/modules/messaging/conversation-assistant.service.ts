import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { SUMMARY_PROMPT, translationPrompt } from '../../ai/prompts';
import { AiDesk } from '../assistant/ai-desk';
import {
  DEFAULT_PREFERENCES,
  Language,
  UserPreferences,
} from '../users/entities/user-preferences.entity';
import { ConversationAccess } from './conversation-access';
import { BookingMessage, MessageTranslation } from './entities/messaging.entity';
import { messageEmpty, messageNotFound } from './messaging.errors';

const SUMMARY_MESSAGES = 200;

/** Traduction et résumé d'une conversation (MFC-15, D-102, D-107), à la demande de la personne. */
@Injectable()
export class ConversationAssistant {
  constructor(
    @InjectRepository(BookingMessage) private readonly messages: Repository<BookingMessage>,
    @InjectRepository(MessageTranslation)
    private readonly translations: Repository<MessageTranslation>,
    @InjectRepository(UserPreferences) private readonly users: Repository<UserPreferences>,
    private readonly access: ConversationAccess,
    private readonly desk: AiDesk,
  ) {}

  async translate(userId: string, bookingId: string, messageId: string) {
    await this.access.open(bookingId, userId);
    const message = await this.messages.findOneBy({ id: messageId, bookingId });
    if (!message?.body || message.hiddenAt) throw messageNotFound();
    const language = await this.languageOf(userId);
    const known = await this.translations.findOneBy({ messageId, language });
    if (known) return { language, text: known.text };
    const text = await this.desk.complete('TRANSLATION', {
      userId,
      instructions: translationPrompt(language),
      content: message.body,
    });
    await this.translations.upsert({ messageId, language, text }, ['messageId', 'language']);
    return { language, text };
  }

  /** Traductions déjà faites, dans la langue de la personne. */
  async knownTranslations(userId: string, messageIds: string[]): Promise<Map<string, string>> {
    if (!messageIds.length) return new Map();
    const language = await this.languageOf(userId);
    const rows = await this.translations.findBy({ messageId: In(messageIds), language });
    return new Map(rows.map(({ messageId, text }) => [messageId, text]));
  }

  async summarize(userId: string, bookingId: string) {
    const { booking } = await this.access.open(bookingId, userId);
    const messages = await this.messages.find({
      where: { bookingId, body: Not(IsNull()), hiddenAt: IsNull() },
      order: { sequence: 'DESC' },
      take: SUMMARY_MESSAGES,
    });
    if (!messages.length) throw messageEmpty();
    const lines = messages.reverse().map(({ authorId, body, createdAt }) => {
      const author = authorId === booking.ownerId ? 'Propriétaire' : 'Locataire';
      return `${createdAt.toISOString()} ${author} : ${body}`;
    });
    const text = await this.desk.complete('SUMMARY', {
      userId,
      instructions: SUMMARY_PROMPT,
      content: lines.join('\n'),
    });
    return { text };
  }

  private async languageOf(userId: string): Promise<Language> {
    return (await this.users.findOneBy({ userId }))?.language ?? DEFAULT_PREFERENCES.language;
  }
}
