import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { MessageSender } from '../../messaging/message-sender';
import { SettingsService } from '../../settings/settings.service';
import { User } from '../users/entities/user.entity';
import { ReceiptStatus, ReceiptType } from './domain/receipt';
import { Receipt, ReceiptEvent, ReceiptEventType } from './entities/receipt.entity';
import { InvoicingService } from './invoicing.service';
import { receiptNotFound, receiptNotSent } from './payments.errors';
import { receiptTitle, renderReceiptPdf } from './receipt-pdf';
import { ReceiptsService } from './receipts.service';

const AUTO_SEND_WINDOW_MS = 24 * 3_600_000;
const AUTO_SEND_BATCH = 100;
const MAX_ATTEMPTS = 3;

export interface ReceiptSearch {
  search?: string;
  userId?: string;
  type?: ReceiptType;
  page: number;
  pageSize: number;
}

/** Statut déduit des événements et des avoirs : le document lui-même est figé. */
const STATUS_SQL = `CASE
  WHEN r.type IN ('CLIENT_INVOICE', 'COMMISSION_INVOICE') AND EXISTS (
    SELECT 1 FROM receipts c WHERE c."sourceId" = r.id
       AND c.type IN ('CLIENT_CREDIT_NOTE', 'COMMISSION_CREDIT_NOTE')
  ) THEN 'CANCELLED'
  WHEN EXISTS (SELECT 1 FROM receipt_events e WHERE e."receiptId" = r.id AND e.type = 'SENT')
  THEN 'SENT' ELSE 'AVAILABLE' END`;

/** PDF, envoi et suivi des reçus et factures (MFC-06G §3, §9, §13). */
@Injectable()
export class ReceiptDocumentsService {
  private readonly logger = new Logger('ReceiptDocuments');

  constructor(
    @InjectRepository(Receipt) private readonly documents: Repository<Receipt>,
    @InjectRepository(ReceiptEvent) private readonly events: Repository<ReceiptEvent>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly receipts: ReceiptsService,
    private readonly invoices: InvoicingService,
    private readonly sender: MessageSender,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async download(user: AuthUser, id: string) {
    const receipt = await this.receipts.get(user, id);
    const file = await this.file(receipt);
    await this.record(id, ReceiptEventType.Downloaded, user.id);
    return file;
  }

  /** Renvoi demandé par l'équipe. */
  async send(actorId: string, id: string) {
    if (!(await this.deliver(await this.find(id), actorId))) throw receiptNotSent();
    return { id, status: ReceiptStatus.Sent };
  }

  /** Envoi automatique, si l'administration l'a activé. Trois essais, puis l'équipe prend le relais. */
  async sendPending(): Promise<number> {
    if (!this.settings.get('payments.autoSendReceipts')) return 0;
    const pending = await this.documents
      .createQueryBuilder('r')
      .innerJoin(User, 'u', 'u.id = r."userId" AND u."emailVerifiedAt" IS NOT NULL')
      .where('r."issuedAt" > :since', {
        since: new Date(this.clock.now().getTime() - AUTO_SEND_WINDOW_MS),
      })
      .andWhere(
        `NOT EXISTS (SELECT 1 FROM receipt_events e WHERE e."receiptId" = r.id AND e.type = 'SENT')`,
      )
      .andWhere(
        `(SELECT COUNT(*) FROM receipt_events e
           WHERE e."receiptId" = r.id AND e.type = 'SEND_FAILED') < :max`,
        { max: MAX_ATTEMPTS },
      )
      .orderBy('r.issuedAt', 'ASC')
      .limit(AUTO_SEND_BATCH)
      .getMany();
    let sent = 0;
    for (const receipt of pending) if (await this.deliver(receipt, null)) sent += 1;
    return sent;
  }

  async cancel(id: string, reason: string, reissue: boolean) {
    const invoice = await this.find(id);
    return this.documents.manager.transaction((manager) =>
      this.invoices.cancel(manager, invoice, reason, reissue),
    );
  }

  async search({ search, userId, type, page, pageSize }: ReceiptSearch) {
    const params = [search ? `${search.toUpperCase()}%` : null, userId ?? null, type ?? null];
    const filter = `FROM receipts r
      WHERE ($1::text IS NULL OR r.number LIKE $1 OR r.details->>'bookingReference' LIKE $1)
        AND ($2::uuid IS NULL OR r."userId" = $2) AND ($3::text IS NULL OR r.type = $3)`;
    const { manager } = this.documents;
    const [items, [{ total }]] = await Promise.all([
      manager.query<(Receipt & { status: ReceiptStatus })[]>(
        `SELECT r.*, ${STATUS_SQL} AS status ${filter}
          ORDER BY r."issuedAt" DESC, r.number DESC LIMIT $4 OFFSET $5`,
        [...params, pageSize, (page - 1) * pageSize],
      ),
      manager.query<{ total: number }[]>(`SELECT COUNT(*)::int AS total ${filter}`, params),
    ]);
    return { items, total, page, pageSize };
  }

  /** Indicateurs de MFC-06G §13. */
  async summary() {
    const tally = async (table: string) => {
      const rows = await this.documents.manager.query<{ type: string; count: number }[]>(
        `SELECT type, COUNT(*)::int AS count FROM ${table} GROUP BY type`,
      );
      return Object.fromEntries(rows.map((row) => [row.type, row.count]));
    };
    const [issued, activity] = await Promise.all([tally('receipts'), tally('receipt_events')]);
    return { issued, activity };
  }

  private async file(receipt: Receipt) {
    return {
      filename: `${receipt.number}.pdf`,
      contentType: 'application/pdf',
      content: await renderReceiptPdf(receipt),
    };
  }

  private async deliver(receipt: Receipt, actorId: string | null): Promise<boolean> {
    const { email, firstName } = await this.users.findOneByOrFail({ id: receipt.userId });
    const title = receiptTitle(receipt.type);
    try {
      await this.sender.send({
        channel: 'EMAIL',
        to: email,
        subject: `${title} ${receipt.number}`,
        text: `Bonjour ${firstName}, vous trouverez en pièce jointe votre document : ${title.toLowerCase()} ${receipt.number}.`,
        attachments: [await this.file(receipt)],
      });
    } catch (error) {
      this.logger.warn(`Envoi de ${receipt.number} impossible : ${String(error)}`);
      await this.record(receipt.id, ReceiptEventType.SendFailed, actorId);
      return false;
    }
    await this.record(receipt.id, ReceiptEventType.Sent, actorId);
    return true;
  }

  private async record(receiptId: string, type: ReceiptEventType, actorId: string | null) {
    await this.events.insert({ receiptId, type, actorId, occurredAt: this.clock.now() });
  }

  private async find(id: string): Promise<Receipt> {
    const receipt = await this.documents.findOneBy({ id });
    if (!receipt) throw receiptNotFound();
    return receipt;
  }
}
