import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { toCsv } from '../../common/csv/csv';
import { SettingsService } from '../../settings/settings.service';
import { BookingStatus } from '../bookings/domain/booking-status';
import { BookingEvent } from '../bookings/entities/booking-event.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { User } from '../users/entities/user.entity';
import { timezoneOf } from '../vehicles/domain/vehicle-details';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehicleViews } from '../vehicles/vehicle-views';
import { Conversation, ConversationAccess } from './conversation-access';
import { ConversationAssistant } from './conversation-assistant.service';
import { ConversationPresence } from './conversation-presence';
import { eventEntry } from './domain/messaging';
import {
  BookingMessage,
  ConversationSettings,
  MessageReport,
  MessageReportStatus,
} from './entities/messaging.entity';
import { ConversationQueryDto } from './messaging.dto';

const HIDDEN_TEXT = 'Message retiré par Wayicar';
const THREAD_PAGE = 50;
const REACHABLE: readonly BookingStatus[] = [BookingStatus.Confirmed, BookingStatus.InProgress];

interface Row {
  id: string;
  unread: number;
  pinned: boolean;
  archived: boolean;
  lastAt: Date;
}

const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, '\\$&')}%`;

/** Lecture des conversations : liste, fil, export et consultation par l'équipe. */
@Injectable()
export class ConversationsService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(BookingMessage) private readonly messages: Repository<BookingMessage>,
    @InjectRepository(BookingEvent) private readonly events: Repository<BookingEvent>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(ConversationSettings)
    private readonly conversationSettings: Repository<ConversationSettings>,
    @InjectRepository(MessageReport) private readonly reports: Repository<MessageReport>,
    private readonly access: ConversationAccess,
    private readonly vehicleViews: VehicleViews,
    private readonly settings: SettingsService,
    private readonly presence: ConversationPresence,
    private readonly assistant: ConversationAssistant,
  ) {}

  async list(userId: string, query: ConversationQueryDto) {
    const { page = 1, pageSize = 20 } = query;
    const { where, params } = this.filters(userId, query);
    const from = `
      FROM bookings b
      JOIN vehicles v ON v.id = b."vehicleId"
      JOIN users u ON u.id = CASE WHEN b."renterId" = $1 THEN b."ownerId" ELSE b."renterId" END
      LEFT JOIN conversation_settings s ON s."bookingId" = b.id AND s."userId" = $1
      LEFT JOIN LATERAL (
        SELECT max(m."createdAt") AS "lastAt",
               count(*) FILTER (WHERE m."recipientId" = $1 AND m."readAt" IS NULL)::int AS unread
        FROM booking_messages m WHERE m."bookingId" = b.id
      ) t ON true
      WHERE ${where.join(' AND ')}`;
    const [rows, [{ total }], unreadTotal] = await Promise.all([
      this.dataSource.query<Row[]>(
        `SELECT b.id, t.unread, COALESCE(s.pinned, false) AS pinned,
                COALESCE(s.archived, false) AS archived,
                COALESCE(t."lastAt", b."createdAt") AS "lastAt"
         ${from}
         ORDER BY COALESCE(s.pinned, false) DESC, COALESCE(t."lastAt", b."createdAt") DESC, b.id
         LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
        params,
      ),
      this.dataSource.query<{ total: number }[]>(`SELECT count(*)::int AS total ${from}`, params),
      this.unreadTotal(userId),
    ]);
    const archivedTotal = await this.conversationSettings.countBy({ userId, archived: true });
    return {
      items: await this.summaries(userId, rows),
      page,
      pageSize,
      total,
      unreadTotal,
      archivedTotal,
    };
  }

  async thread(userId: string, bookingId: string, before?: string, limit = THREAD_PAGE) {
    const conversation = await this.access.open(bookingId, userId);
    const { items, hasMore } = await this.page(bookingId, before, limit);
    const ids = items.map(({ id }) => id);
    const [arrangement, reported, translations] = await Promise.all([
      this.conversationSettings.findOneBy({ bookingId, userId }),
      this.reports.findBy({ reporterId: userId, messageId: In(ids) }),
      this.assistant.knownTranslations(userId, ids),
    ]);
    const reportedIds = new Set(reported.map(({ messageId }) => messageId));
    return {
      conversation: await this.header(conversation, arrangement),
      messages: items.map((message) => ({
        ...toMessageView(message),
        isMine: message.authorId === userId,
        reported: reportedIds.has(message.id),
        translation: message.hiddenAt ? null : (translations.get(message.id) ?? null),
      })),
      events: before ? [] : await this.timeline(bookingId),
      hasMore,
    };
  }

  /** « Export des conversations » : ses propres échanges, messages retirés exclus. */
  async exportCsv(userId: string, bookingId: string): Promise<string> {
    const { booking } = await this.access.open(bookingId, userId);
    const [messages, people] = await Promise.all([
      this.messages.find({ where: { bookingId }, order: { sequence: 'ASC' } }),
      this.peopleOf(booking),
    ]);
    return toCsv(
      ['date', 'auteur', 'message', 'piece_jointe', 'lu_le'],
      messages.map((message) => [
        message.createdAt,
        people.get(message.authorId)?.firstName ?? '',
        message.hiddenAt ? HIDDEN_TEXT : (message.body ?? ''),
        message.hiddenAt ? '' : (message.mime ?? ''),
        message.readAt,
      ]),
    );
  }

  /** L'équipe lit les textes d'origine, messages retirés compris ; l'appelant journalise l'accès. */
  async staffThread(bookingId: string) {
    const booking = await this.bookings.findOneByOrFail({ id: bookingId });
    const [messages, people] = await Promise.all([
      this.messages.find({ where: { bookingId }, order: { sequence: 'ASC' } }),
      this.peopleOf(booking),
    ]);
    return {
      bookingId,
      reference: booking.reference,
      status: booking.status,
      messages: messages.map((message) => ({
        ...toMessageView({ ...message, hiddenAt: null }),
        hidden: !!message.hiddenAt,
        author: {
          id: message.authorId,
          firstName: people.get(message.authorId)?.firstName ?? '',
          role: message.authorId === booking.ownerId ? 'OWNER' : 'RENTER',
        },
      })),
    };
  }

  /** Le support ne lit une conversation que pour un signalement ou un litige (cahier §9). */
  async staffMayRead(bookingId: string): Promise<boolean> {
    const [{ allowed }] = await this.dataSource.query<{ allowed: boolean }[]>(
      `SELECT EXISTS (SELECT 1 FROM disputes WHERE "bookingId" = $1)
           OR EXISTS (SELECT 1 FROM message_reports r JOIN booking_messages m ON m.id = r."messageId"
                      WHERE m."bookingId" = $1 AND r.status = $2) AS allowed`,
      [bookingId, MessageReportStatus.Pending],
    );
    return allowed;
  }

  private async unreadTotal(userId: string): Promise<number> {
    const [{ total }] = await this.dataSource.query<{ total: number }[]>(
      `SELECT count(DISTINCT "bookingId")::int AS total FROM booking_messages
       WHERE "recipientId" = $1 AND "readAt" IS NULL`,
      [userId],
    );
    return total;
  }

  private filters(userId: string, { filter = 'ALL', status, q, from, to }: ConversationQueryDto) {
    const params: unknown[] = [userId];
    const bind = (value: unknown) => `$${params.push(value)}`;
    const where = [`(b."renterId" = $1 OR b."ownerId" = $1)`];
    where.push(`COALESCE(s.archived, false) = ${filter === 'ARCHIVED'}`);
    if (filter === 'UNREAD') where.push('t.unread > 0');
    if (status) where.push(`b.status = ${bind(status)}`);
    if (from) where.push(`COALESCE(t."lastAt", b."createdAt") >= ${bind(from)}`);
    if (to) where.push(`COALESCE(t."lastAt", b."createdAt") < ${bind(to)}`);
    if (q) {
      const pattern = bind(likePattern(q));
      where.push(`(u."firstName" ILIKE ${pattern} OR b.reference ILIKE ${pattern}
        OR concat_ws(' ', v.brand, v.model) ILIKE ${pattern}
        OR EXISTS (SELECT 1 FROM booking_messages f WHERE f."bookingId" = b.id
                   AND f."hiddenAt" IS NULL AND f.body ILIKE ${pattern}))`);
    }
    return { where, params };
  }

  private async summaries(userId: string, rows: Row[]) {
    if (!rows.length) return [];
    const ids = rows.map(({ id }) => id);
    const [bookings, lasts] = await Promise.all([
      this.bookings.findBy({ id: In(ids) }),
      this.messages
        .createQueryBuilder('message')
        .distinctOn(['message.bookingId'])
        .where({ bookingId: In(ids) })
        .orderBy('message.bookingId')
        .addOrderBy('message.sequence', 'DESC')
        .getMany(),
    ]);
    const byId = new Map(bookings.map((booking) => [booking.id, booking]));
    const lastOf = new Map(lasts.map((message) => [message.bookingId, message]));
    const describe = await this.describer(bookings);
    return rows.map((row) => {
      const booking = byId.get(row.id)!;
      const last = lastOf.get(row.id);
      return {
        ...describe(booking, userId),
        pinned: row.pinned,
        archived: row.archived,
        unreadCount: row.unread ?? 0,
        lastMessage: last && {
          ...toMessageView(last),
          isMine: last.authorId === userId,
        },
        lastActivityAt: row.lastAt,
      };
    });
  }

  private async header(conversation: Conversation, arrangement: ConversationSettings | null) {
    const { booking, counterpartId } = conversation;
    const viewerId = counterpartId === booking.ownerId ? booking.renterId : booking.ownerId;
    const describe = await this.describer([booking]);
    const summary = describe(booking, viewerId);
    return {
      ...summary,
      counterpart: { ...summary.counterpart, ...(await this.presence.of(conversation)) },
      pinned: arrangement?.pinned ?? false,
      archived: arrangement?.archived ?? false,
      open: conversation.open,
      closesAt: conversation.closesAt,
      contactsAllowed: conversation.contactsAllowed,
      canBlock: conversation.canBlock,
      blockedByMe: conversation.blockedByMe,
      phone: await this.phoneOf(conversation),
      canWrite: conversation.open && !conversation.blockedByMe && !conversation.blockedByOther,
    };
  }

  /** Pour se retrouver à la remise et au retour, jamais avant le paiement ni après la location. */
  private async phoneOf({ booking, counterpartId }: Conversation): Promise<string | null> {
    if (!REACHABLE.includes(booking.status)) return null;
    return (await this.users.findOneByOrFail({ id: counterpartId })).phone;
  }

  private async describer(bookings: Booking[]) {
    const [vehicles, users] = await Promise.all([
      this.vehicles.find({
        where: { id: In(bookings.map(({ vehicleId }) => vehicleId)) },
        withDeleted: true,
      }),
      this.users.findBy({
        id: In(bookings.flatMap(({ renterId, ownerId }) => [renterId, ownerId])),
      }),
    ]);
    const photos = new Map(
      (await this.vehicleViews.summaries(vehicles)).map(({ id, mainPhotoUrl }) => [
        id,
        mainPhotoUrl,
      ]),
    );
    const vehicleOf = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
    const userOf = new Map(users.map((user) => [user.id, user]));
    const fallback = this.settings.get('bookings.defaultTimezone');
    return (booking: Booking, viewerId: string) => {
      const isOwner = booking.ownerId === viewerId;
      const vehicle = vehicleOf.get(booking.vehicleId);
      const counterpart = userOf.get(isOwner ? booking.renterId : booking.ownerId);
      return {
        bookingId: booking.id,
        reference: booking.reference,
        status: booking.status,
        role: isOwner ? 'OWNER' : 'RENTER',
        startAt: booking.startAt,
        endAt: booking.endAt,
        counterpart: { firstName: counterpart?.firstName ?? '' },
        vehicle: {
          id: booking.vehicleId,
          title: [vehicle?.brand, vehicle?.model].filter(Boolean).join(' '),
          mainPhotoUrl: photos.get(booking.vehicleId) ?? null,
          timezone: timezoneOf(vehicle?.countryCode ?? '', fallback),
        },
      };
    };
  }

  private async page(bookingId: string, before: string | undefined, limit: number) {
    const builder = this.messages
      .createQueryBuilder('message')
      .where('message.bookingId = :bookingId', { bookingId })
      .orderBy('message.sequence', 'DESC')
      .take(limit + 1);
    if (before) builder.andWhere('message.sequence < :before', { before });
    const found = await builder.getMany();
    return { items: found.slice(0, limit).reverse(), hasMore: found.length > limit };
  }

  private async timeline(bookingId: string) {
    const events = await this.events.find({ where: { bookingId }, order: { sequence: 'ASC' } });
    return events.flatMap(({ id, fromStatus, toStatus, occurredAt }) => {
      const entry = fromStatus === toStatus ? null : eventEntry(toStatus);
      return entry ? [{ id, ...entry, createdAt: occurredAt }] : [];
    });
  }

  private async peopleOf({ renterId, ownerId }: Booking) {
    const users = await this.users.findBy({ id: In([renterId, ownerId]) });
    return new Map(users.map((user) => [user.id, user]));
  }
}

export function toMessageView(message: BookingMessage) {
  const hidden = !!message.hiddenAt;
  return {
    id: message.id,
    sequence: message.sequence,
    body: hidden ? HIDDEN_TEXT : message.body,
    hidden,
    masked: message.masked,
    automatic: message.automatic,
    attachment:
      message.storageKey && !hidden
        ? {
            mime: message.mime,
            bytes: message.bytes,
            durationMs: message.durationMs,
          }
        : null,
    readAt: message.readAt,
    createdAt: message.createdAt,
  };
}
