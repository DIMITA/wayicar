import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, LessThan, MoreThan, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { isUniqueViolation } from '../../common/errors/unique-violation';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { RealtimeHub } from '../../realtime/realtime-hub';
import { detectAudioType } from '../../storage/audio-type';
import { detectDocumentType } from '../../storage/image-type';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { User } from '../users/entities/user.entity';
import { Conversation, ConversationAccess } from './conversation-access';
import { maskContacts } from './domain/messaging';
import {
  BookingMessage,
  ConversationSettings,
  MessageReport,
  MessagingPreferences,
  UserBlock,
} from './entities/messaging.entity';
import { MessagingPreferencesDto } from './messaging.dto';
import {
  alreadyReported,
  attachmentsLocked,
  attachmentTooLarge,
  attachmentUnsupported,
  blockForbidden,
  conversationBlocked,
  conversationClosed,
  messageEmpty,
  messageNotFound,
  ownMessage,
  tooManyMessages,
  voiceTooLong,
} from './messaging.errors';

const HOUR_MS = 3_600_000;
const EXCERPT_LENGTH = 120;

type NewMessage = Partial<BookingMessage> &
  Pick<BookingMessage, 'bookingId' | 'authorId' | 'recipientId'>;

const excerptOf = ({ body, durationMs }: NewMessage) => {
  if (!body) return durationMs ? 'Message vocal' : 'Pièce jointe';
  return body.length > EXCERPT_LENGTH ? `${body.slice(0, EXCERPT_LENGTH - 1)}…` : body;
};

/** Envoi, lecture, signalement et rangement des messages d'une réservation (WF-16, MFC-12K). */
@Injectable()
export class MessagesService {
  constructor(
    @InjectRepository(BookingMessage) private readonly messages: Repository<BookingMessage>,
    @InjectRepository(MessageReport) private readonly reports: Repository<MessageReport>,
    @InjectRepository(ConversationSettings)
    private readonly conversations: Repository<ConversationSettings>,
    @InjectRepository(UserBlock) private readonly blocks: Repository<UserBlock>,
    @InjectRepository(MessagingPreferences)
    private readonly preferences: Repository<MessagingPreferences>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly access: ConversationAccess,
    private readonly files: PrivateFileStorage,
    private readonly notifications: NotificationService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    private readonly live: RealtimeHub,
  ) {}

  async send(
    userId: string,
    bookingId: string,
    body: string | undefined,
    file: Buffer | undefined,
    durationMs?: number,
  ): Promise<BookingMessage> {
    const conversation = await this.access.open(bookingId, userId);
    this.assertWritable(conversation);
    if (!body && !file?.length) throw messageEmpty();
    await this.assertPace(userId);

    const message: NewMessage = {
      bookingId,
      authorId: userId,
      recipientId: conversation.counterpartId,
      ...this.writtenBody(body, conversation),
      ...(file?.length ? await this.store(file, conversation, durationMs) : {}),
    };
    const saved = await this.save(message);
    await this.notify(conversation, saved);
    await this.replyAutomatically(conversation, saved);
    return saved;
  }

  async markRead(userId: string, bookingId: string): Promise<void> {
    const { counterpartId } = await this.access.open(bookingId, userId);
    const { affected } = await this.messages.update(
      { bookingId, recipientId: userId, readAt: IsNull() },
      { readAt: this.clock.now() },
    );
    if (affected) this.live.publish([userId, counterpartId], { type: 'READ', bookingId });
  }

  async arrange(
    userId: string,
    bookingId: string,
    changes: { pinned?: boolean; archived?: boolean },
  ): Promise<void> {
    await this.access.open(bookingId, userId);
    const current = await this.conversations.findOneBy({ bookingId, userId });
    await this.conversations.save({
      bookingId,
      userId,
      pinned: changes.pinned ?? current?.pinned ?? false,
      archived: changes.archived ?? current?.archived ?? false,
    });
  }

  async block(userId: string, bookingId: string): Promise<void> {
    const conversation = await this.access.open(bookingId, userId);
    if (!conversation.canBlock) throw blockForbidden();
    await this.blocks.upsert({ blockerId: userId, blockedId: conversation.counterpartId }, [
      'blockerId',
      'blockedId',
    ]);
  }

  async unblock(userId: string, bookingId: string): Promise<void> {
    const { counterpartId } = await this.access.open(bookingId, userId);
    await this.blocks.delete({ blockerId: userId, blockedId: counterpartId });
  }

  async report(
    userId: string,
    bookingId: string,
    messageId: string,
    reason: string,
  ): Promise<void> {
    await this.access.open(bookingId, userId);
    const message = await this.find(bookingId, messageId);
    if (message.authorId === userId) throw ownMessage();
    try {
      await this.reports.insert({ messageId, reporterId: userId, reason });
    } catch (error) {
      if (isUniqueViolation(error)) throw alreadyReported();
      throw error;
    }
  }

  async file(userId: string, bookingId: string, messageId: string) {
    await this.access.open(bookingId, userId);
    const message = await this.find(bookingId, messageId);
    if (!message.storageKey || !message.mime || message.hiddenAt) throw messageNotFound();
    return { content: await this.files.read(message.storageKey), mime: message.mime };
  }

  async preferencesOf(userId: string) {
    const saved = await this.preferences.findOneBy({ userId });
    return {
      quickReplies: saved?.quickReplies ?? [],
      autoReply: saved?.autoReply ?? null,
      autoTranslate: saved?.autoTranslate ?? false,
    };
  }

  async setPreferences(
    userId: string,
    { quickReplies, autoReply, autoTranslate }: MessagingPreferencesDto,
  ) {
    await this.preferences.save({
      userId,
      quickReplies,
      autoReply: autoReply || null,
      // Absent d'une version plus ancienne de l'application : le choix enregistré reste.
      ...(autoTranslate !== undefined && { autoTranslate }),
    });
    return this.preferencesOf(userId);
  }

  private async find(bookingId: string, id: string): Promise<BookingMessage> {
    const message = await this.messages.findOneBy({ id, bookingId });
    if (!message) throw messageNotFound();
    return message;
  }

  private assertWritable({ blockedByMe, blockedByOther, open }: Conversation) {
    if (blockedByMe || blockedByOther) throw conversationBlocked();
    if (!open) throw conversationClosed();
  }

  private async assertPace(authorId: string) {
    const since = new Date(this.clock.now().getTime() - HOUR_MS);
    const sent = await this.messages.countBy({
      authorId,
      automatic: false,
      createdAt: MoreThan(since),
    });
    if (sent >= this.settings.get('messaging.maxPerHour')) throw tooManyMessages();
  }

  private writtenBody(body: string | undefined, { contactsAllowed }: Conversation) {
    if (!body) return { body: null };
    if (contactsAllowed) return { body };
    const { text, masked } = maskContacts(body);
    return { body: text, masked };
  }

  /** Avant le paiement, une image peut porter un numéro que le masquage ne voit pas. */
  private async store(
    file: Buffer,
    { contactsAllowed }: Conversation,
    durationMs: number | undefined,
  ) {
    if (!contactsAllowed) throw attachmentsLocked();
    const maxBytes = this.settings.get('messaging.attachmentMaxBytes');
    if (file.length > maxBytes) throw attachmentTooLarge(maxBytes);
    const voice = detectAudioType(file);
    const maxSeconds = this.settings.get('messaging.voiceMaxSeconds');
    if (voice && (durationMs ?? 0) > maxSeconds * 1000) throw voiceTooLong(maxSeconds);
    const type = voice ?? detectDocumentType(file);
    if (!type) throw attachmentUnsupported();
    return {
      storageKey: await this.files.save('messages', type.extension, file),
      mime: type.mime,
      bytes: file.length,
      durationMs: voice ? (durationMs ?? null) : null,
      sha256: createHash('sha256').update(file).digest('hex'),
    };
  }

  /** Un message ramène la conversation archivée du destinataire dans sa liste. */
  private async save(message: NewMessage): Promise<BookingMessage> {
    try {
      const saved = await this.messages.manager.transaction(async (manager: EntityManager) => {
        await manager.update(
          ConversationSettings,
          { bookingId: message.bookingId, userId: message.recipientId },
          { archived: false },
        );
        return manager.save(
          manager.create(BookingMessage, { ...message, createdAt: this.clock.now() }),
        );
      });
      const { bookingId, authorId, recipientId } = saved;
      this.live.publish([authorId, recipientId], { type: 'MESSAGE', bookingId });
      return saved;
    } catch (error) {
      if (message.storageKey) await this.files.remove(message.storageKey);
      throw error;
    }
  }

  private async notify({ booking }: Conversation, message: BookingMessage) {
    const cooldown = this.settings.get('messaging.notifyCooldownMinutes') * 60_000;
    const recent = await this.messages.existsBy({
      bookingId: booking.id,
      recipientId: message.recipientId,
      readAt: IsNull(),
      sequence: LessThan(message.sequence),
      createdAt: MoreThan(new Date(this.clock.now().getTime() - cooldown)),
    });
    if (recent) return;
    const author = await this.users.findOneByOrFail({ id: message.authorId });
    await this.notifications.notify({
      userId: message.recipientId,
      template: NotificationTemplate.MessageReceived,
      params: {
        author: author.firstName,
        reference: booking.reference,
        excerpt: excerptOf(message),
      },
      link: { type: 'CONVERSATION', id: booking.id },
      eventKey: `message:${message.id}`,
    });
  }

  private async replyAutomatically(conversation: Conversation, message: BookingMessage) {
    const { booking } = conversation;
    if (message.authorId !== booking.renterId) return;
    const { autoReply } = await this.preferencesOf(booking.ownerId);
    if (!autoReply) return;
    const isFirst = (await this.messages.countBy({ bookingId: booking.id })) === 1;
    if (!isFirst) return;
    await this.save({
      bookingId: booking.id,
      authorId: booking.ownerId,
      recipientId: booking.renterId,
      automatic: true,
      ...this.writtenBody(autoReply, conversation),
    });
  }
}
