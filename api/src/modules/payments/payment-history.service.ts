import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { CsvValue, toCsv } from '../../common/csv/csv';
import { SettingsService } from '../../settings/settings.service';
import { transactionState } from './domain/transaction-state';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { Payout } from './entities/payout.entity';
import { RefundPart } from './entities/refund-part.entity';
import { AdminTransactionQueryDto, TransactionQueryDto } from './payments.dto';
import { transactionNotFound } from './payments.errors';
import { toChargeView, toPayoutView, toRefundView } from './payments.view';

interface HistoryRow {
  id: string;
  type: string;
  status: string;
  amount: number;
  currency: string;
  bookingId: string | null;
  bookingReference: string | null;
  operator: string | null;
  phoneMasked: string | null;
  providerReference: string | null;
  failureReason: string | null;
  occurredAt: Date;
}

/** Locataire : ses encaissements et remboursements ; propriétaire : ses versements. */
const UNION = `
  SELECT t.id, 'CHARGE' AS type, t.status, t.amount, t.currency, t."bookingId",
         b.reference AS "bookingReference", t.operator, t."payerPhoneMasked" AS "phoneMasked",
         t."providerReference", t."failureReason", t."createdAt" AS "occurredAt",
         t."payerId" AS "userId"
    FROM payment_transactions t JOIN bookings b ON b.id = t."bookingId"
  UNION ALL
  SELECT r.id, r.kind, r.status, r.amount, r.currency, r."bookingId", b.reference, NULL, NULL,
         NULL, r."failureReason", r."createdAt", r."payeeId"
    FROM payment_refunds r JOIN bookings b ON b.id = r."bookingId"
  UNION ALL
  SELECT p.id, 'PAYOUT', p.status, p.amount, p.currency, NULL, NULL, p.operator,
         p."recipientPhoneMasked", p."providerReference", p."failureReason", p."createdAt",
         p."ownerId"
    FROM payouts p`;

const COLUMNS = `x.id, x.type, x.status, x.amount, x.currency, x."bookingId", x."bookingReference",
  x.operator, x."phoneMasked", x."providerReference", x."failureReason", x."occurredAt"`;

const FILTERS = `
   WHERE ($1::uuid IS NULL OR x."userId" = $1)
     AND ($2::text IS NULL OR x.type = $2)
     AND ($3::text IS NULL OR x.status = $3)
     AND ($4::timestamptz IS NULL OR x."occurredAt" >= $4)
     AND ($5::timestamptz IS NULL OR x."occurredAt" < $5)
     AND ($6::uuid IS NULL OR x."bookingId" = $6)`;

const CSV_COLUMNS = [
  'date',
  'type',
  'statut',
  'etat',
  'montant',
  'devise',
  'reservation',
  'operateur',
  'numero',
  'reference_prestataire',
];

/** Historique des transactions (MFC-06F) : chaque utilisateur ne voit que les siennes. */
@Injectable()
export class PaymentHistoryService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly settings: SettingsService,
  ) {}

  list(userId: string, query: TransactionQueryDto) {
    return this.search(userId, query);
  }

  /** Élément de l'historique et détail de l'opération ; 404 si elle n'appartient pas à l'utilisateur. */
  async get(userId: string, id: string) {
    const [row] = await this.dataSource.query<HistoryRow[]>(
      `SELECT ${COLUMNS} FROM (${UNION}) x WHERE x.id = $1 AND x."userId" = $2`,
      [id, userId],
    );
    if (!row) throw transactionNotFound();
    return {
      ...row,
      state: transactionState(row.type, row.status),
      details: await this.details(row),
    };
  }

  adminList(query: AdminTransactionQueryDto) {
    return this.search(query.userId ?? null, query);
  }

  async exportCsv(userId: string, query: TransactionQueryDto): Promise<string> {
    const rows = await this.rows(userId, query, this.settings.get('payments.exportMaxRows'), 0);
    return toCsv(
      CSV_COLUMNS,
      rows.map((row): CsvValue[] => [
        row.occurredAt,
        row.type,
        row.status,
        transactionState(row.type, row.status),
        row.amount,
        row.currency,
        row.bookingReference,
        row.operator,
        row.phoneMasked,
        row.providerReference,
      ]),
    );
  }

  private async search(userId: string | null, query: TransactionQueryDto) {
    const page = query.page ?? 1;
    const pageSize = Math.min(
      query.pageSize ?? 20,
      this.settings.get('payments.historyMaxPageSize'),
    );
    const [rows, [{ count }]] = await Promise.all([
      this.rows(userId, query, pageSize, (page - 1) * pageSize),
      this.dataSource.query<{ count: number }[]>(
        `SELECT COUNT(*)::int AS count FROM (${UNION}) x ${FILTERS}`,
        this.params(userId, query),
      ),
    ]);
    return {
      items: rows.map((row) => ({ ...row, state: transactionState(row.type, row.status) })),
      total: count,
      page,
      pageSize,
    };
  }

  private rows(
    userId: string | null,
    query: TransactionQueryDto,
    limit: number,
    offset: number,
  ): Promise<HistoryRow[]> {
    return this.dataSource.query<HistoryRow[]>(
      `SELECT ${COLUMNS}
         FROM (${UNION}) x ${FILTERS}
        ORDER BY x."occurredAt" DESC, x.id
        LIMIT $7 OFFSET $8`,
      [...this.params(userId, query), limit, offset],
    );
  }

  private async details(row: HistoryRow) {
    const manager = this.dataSource.manager;
    if (row.type === 'CHARGE') {
      return toChargeView(await manager.findOneByOrFail(PaymentTransaction, { id: row.id }));
    }
    if (row.type === 'PAYOUT') {
      return toPayoutView(await manager.findOneByOrFail(Payout, { id: row.id }));
    }
    const refund = await manager.findOneByOrFail(PaymentRefund, { id: row.id });
    const parts = await manager.find(RefundPart, {
      where: { refundId: row.id },
      order: { createdAt: 'ASC' },
    });
    return toRefundView(refund, parts);
  }

  private params(userId: string | null, query: TransactionQueryDto) {
    return [
      userId,
      query.type ?? null,
      query.status ?? null,
      query.from ?? null,
      query.to ?? null,
      query.bookingId ?? null,
    ];
  }
}
