import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate } from '../../notifications/templates';
import { Booking } from '../bookings/entities/booking.entity';
import { BookingMessage, MessageReport, MessageReportStatus } from './entities/messaging.entity';
import { reportDecided, reportNotFound } from './messaging.errors';

const toReportView = (report: MessageReport) => ({
  id: report.id,
  status: report.status,
  reason: report.reason,
  reporterId: report.reporterId,
  createdAt: report.createdAt,
  decidedBy: report.decidedBy,
  decidedAt: report.decidedAt,
  decisionReason: report.decisionReason,
  message: report.message && {
    id: report.message.id,
    bookingId: report.message.bookingId,
    authorId: report.message.authorId,
    body: report.message.body,
    hasAttachment: !!report.message.storageKey,
    createdAt: report.message.createdAt,
  },
});

/** Messages signalés (RG-MSG-03) : l'équipe garde le message ou le retire du fil. */
@Injectable()
export class MessageModerationService {
  constructor(
    @InjectRepository(MessageReport) private readonly reports: Repository<MessageReport>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    private readonly notifications: NotificationService,
    private readonly clock: Clock,
  ) {}

  async list(status: MessageReportStatus, page: number, pageSize: number) {
    const [items, total] = await this.reports.findAndCount({
      where: { status },
      relations: { message: true },
      order: { createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items: items.map(toReportView), page, pageSize, total };
  }

  async decide(actorId: string, id: string, uphold: boolean, reason: string) {
    const report = await this.get(id);
    await this.reports.manager.transaction(async (manager) => {
      const now = this.clock.now();
      const { affected } = await manager.update(
        MessageReport,
        { id, status: MessageReportStatus.Pending },
        {
          status: uphold ? MessageReportStatus.Upheld : MessageReportStatus.Dismissed,
          decidedBy: actorId,
          decisionReason: reason,
          decidedAt: now,
        },
      );
      if (!affected) throw reportDecided();
      if (uphold) await manager.update(BookingMessage, { id: report.messageId }, { hiddenAt: now });
    });
    if (uphold) await this.tellAuthor(report.message!, reason);
    return toReportView(await this.get(id));
  }

  private async get(id: string): Promise<MessageReport> {
    const report = await this.reports.findOne({ where: { id }, relations: { message: true } });
    if (!report) throw reportNotFound();
    return report;
  }

  private async tellAuthor({ id, authorId, bookingId }: BookingMessage, reason: string) {
    const { reference } = await this.bookings.findOneByOrFail({ id: bookingId });
    await this.notifications.notify({
      userId: authorId,
      template: NotificationTemplate.MessageHidden,
      params: { reference, reason },
      link: { type: 'CONVERSATION', id: bookingId },
      eventKey: `message-hidden:${id}`,
    });
  }
}
