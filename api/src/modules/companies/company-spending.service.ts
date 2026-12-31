import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { ReportFormat } from '../insights/domain/owner-report';
import { monthEnd } from '../insights/domain/owner-stats';
import { REPORT_MIME, renderReport } from '../insights/report-file';
import { CompanyInvoicesService } from '../payments/company/company-invoices.service';
import { CompaniesService } from './companies.service';

interface SpendingRow {
  reference: string;
  createdAt: Date;
  startAt: Date;
  endAt: Date;
  driver: string;
  driverId: string;
  vehicle: string;
  category: string | null;
  status: string;
  amount: number;
  deposit: number;
  invoices: string | null;
}

/** Seules les réservations faites au nom de l'entreprise sont lues. */
const SPENDING_SQL = `
  SELECT b.reference, b."createdAt", b."startAt", b."endAt", b."renterId" AS "driverId",
         u."firstName" || ' ' || u."lastName" AS driver,
         v.brand || ' ' || v.model AS vehicle, v.category, b.status,
         b."totalAmount" - b."depositAmount" AS amount, b."depositAmount" AS deposit,
         (SELECT string_agg(r.number, ', ' ORDER BY r."issuedAt") FROM receipts r
           WHERE r."bookingId" = b.id AND r."userId" = b."renterId") AS invoices
    FROM bookings b
    JOIN users u ON u.id = b."renterId"
    JOIN vehicles v ON v.id = b."vehicleId"
   WHERE b."companyId" = $1 AND b.status NOT IN ('REFUSED', 'EXPIRED', 'CANCELLED')
     AND to_char(b."createdAt" AT TIME ZONE 'UTC', 'YYYY-MM') = $2
   ORDER BY b."createdAt"`;

/** Dépenses et relevé mensuel d'une entreprise (WF-40). */
@Injectable()
export class CompanySpendingService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly companies: CompaniesService,
    private readonly invoices: CompanyInvoicesService,
    private readonly clock: Clock,
  ) {}

  async usage(userId: string, companyId: string, month: string) {
    const company = await this.companies.managed(userId, companyId);
    const rows = await this.rows(companyId, month);
    const total = sum(rows);
    const { monthlyBudget } = company.policy;
    return {
      month,
      bookings: rows.length,
      total,
      monthlyBudget,
      remaining: monthlyBudget === null ? null : Math.max(0, monthlyBudget - total),
      byDriver: grouped(rows, (row) => row.driver),
      byCategory: grouped(rows, (row) => row.category ?? 'Sans catégorie'),
    };
  }

  async statement(userId: string, companyId: string, month: string, format: ReportFormat) {
    const company = await this.companies.managed(userId, companyId);
    const rows = await this.rows(companyId, month);
    const from = `${month}-01`;
    const content = await renderReport(
      format,
      {
        title: `Relevé ${company.name}`,
        columns: [
          'Réservation',
          'Créée le',
          'Début',
          'Fin',
          'Conducteur',
          'Véhicule',
          'État',
          'Montant',
          'Caution',
          'Justificatifs',
        ],
        rows: rows.map((row) => [
          row.reference,
          row.createdAt,
          row.startAt,
          row.endAt,
          row.driver,
          row.vehicle,
          row.status,
          row.amount,
          row.deposit,
          row.invoices,
        ]),
        summary: [
          ['RCCM', company.registrationNumber],
          ['Numéro fiscal', company.taxNumber],
          ['Total hors caution', sum(rows)],
        ],
      },
      { from, to: monthEnd(from) },
      this.clock.now(),
    );
    return {
      content,
      mime: REPORT_MIME[format],
      filename: `releve-${month}.${format.toLowerCase()}`,
    };
  }

  async invoice(userId: string, companyId: string, invoiceId: string) {
    const company = await this.companies.managed(userId, companyId);
    const invoice = await this.invoices.get(invoiceId, companyId);
    const day = (date: Date) => date.toISOString().slice(0, 10);
    const content = await renderReport(
      ReportFormat.Pdf,
      {
        title: `Facture ${invoice.number}`,
        columns: ['Réservation', 'Date', 'Conducteur', 'Montant'],
        rows: invoice.lines.map((line) => [
          line.bookingReference,
          new Date(line.at),
          line.driver,
          line.amount,
        ]),
        summary: [
          ['Client', company.name],
          ['Adresse', company.address],
          ['RCCM', company.registrationNumber],
          ['Numéro fiscal', company.taxNumber],
          ['Émise le', day(invoice.issuedAt)],
          ['À payer avant le', day(invoice.dueAt)],
          ['Réglée le', invoice.paidAt && day(invoice.paidAt)],
          ['Total à payer', invoice.amount],
        ],
      },
      { from: invoice.lines[0].at.slice(0, 10), to: day(invoice.issuedAt) },
      this.clock.now(),
    );
    return { content, mime: REPORT_MIME.PDF, filename: `${invoice.number}.pdf` };
  }

  private rows(companyId: string, month: string): Promise<SpendingRow[]> {
    return this.db.query<SpendingRow[]>(SPENDING_SQL, [companyId, month]);
  }
}

const sum = (rows: SpendingRow[]) => rows.reduce((total, row) => total + row.amount, 0);

function grouped(rows: SpendingRow[], keyOf: (row: SpendingRow) => string) {
  const groups = new Map<string, SpendingRow[]>();
  for (const row of rows) groups.set(keyOf(row), [...(groups.get(keyOf(row)) ?? []), row]);
  return [...groups]
    .map(([label, group]) => ({ label, bookings: group.length, total: sum(group) }))
    .sort((a, b) => b.total - a.total);
}
