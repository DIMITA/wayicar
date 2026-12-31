import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, LessThan, MoreThan, Not, Repository } from 'typeorm';
import { Clock } from '../../../common/clock/clock';
import { formatXof } from '../../../common/money/xof';
import { NotificationService } from '../../../notifications/notification.service';
import { NotificationTemplate } from '../../../notifications/templates';
import { SettingsService } from '../../../settings/settings.service';
import {
  Company,
  CompanyMember,
  CompanyMemberStatus,
  CompanyRole,
} from '../../companies/entities/company.entity';
import { CompanyInvoiceState, invoiceState } from '../domain/company-credit';
import { companyPosting, LedgerAccount, LedgerMovement } from '../domain/ledger';
import { CompanyInvoice, CompanyInvoiceLine } from '../entities/company-invoice.entity';
import { PaymentLedger } from '../payment-ledger';
import { companyInvoiceNotFound, companyInvoicePaid } from '../payments.errors';
import { WalletRail } from '../wallet/wallet-rail';
import { CompanyRail } from './company-rail';

const DAY_MS = 24 * 3_600_000;
const SERIES = 'FE';

/** Écritures de l'entreprise passées avant le début du mois et pas encore facturées. */
const TO_INVOICE_SQL = `
  SELECT e.id AS "entryId", b.reference AS "bookingReference",
         u."firstName" || ' ' || u."lastName" AS driver, e.amount::int AS amount, e."createdAt" AS at
    FROM ledger_entries e
    LEFT JOIN bookings b ON b.id = e."bookingId"
    LEFT JOIN users u ON u.id = b."renterId"
   WHERE e.account = $1 AND e."partyId" = $2 AND e.movement <> $3 AND e."createdAt" < $4
     AND NOT EXISTS (SELECT 1 FROM company_invoices i
                      WHERE i."companyId" = $2
                        AND i.lines @> jsonb_build_array(jsonb_build_object('entryId', e.id::text)))
   ORDER BY e."createdAt", e.id`;

/** Factures à échéance des entreprises (D-105) : émission mensuelle, relance, règlement. */
@Injectable()
export class CompanyInvoicesService {
  private readonly logger = new Logger('CompanyInvoices');

  constructor(
    @InjectRepository(CompanyInvoice) private readonly invoices: Repository<CompanyInvoice>,
    @InjectRepository(Company) private readonly companies: Repository<Company>,
    @InjectRepository(CompanyMember) private readonly members: Repository<CompanyMember>,
    private readonly rail: CompanyRail,
    private readonly wallet: WalletRail,
    private readonly ledger: PaymentLedger,
    private readonly notifications: NotificationService,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Appelé par le balayage : factures du mois écoulé, puis relance de celles en retard. */
  async runDue(): Promise<number> {
    const { manager } = this.invoices;
    const debtors = await manager.query<{ id: string }[]>(
      `SELECT DISTINCT "partyId" AS id FROM ledger_entries WHERE account = $1`,
      [LedgerAccount.CompanyReceivable],
    );
    let issued = 0;
    for (const { id } of debtors) if (await this.issue(id)) issued += 1;
    await this.remind();
    return issued;
  }

  async billing(company: Company) {
    const credit = await this.rail.creditOf(company);
    return {
      enabled: credit.active && credit.creditLimit > 0,
      creditLimit: credit.creditLimit,
      outstanding: credit.outstanding,
      available: Math.max(0, credit.creditLimit - credit.outstanding),
      overdue: credit.overdue,
      paymentTermDays: this.termOf(company),
      invoices: await this.list({ companyId: company.id }),
    };
  }

  async list({ companyId, state }: { companyId?: string; state?: CompanyInvoiceState }) {
    const now = this.clock.now();
    const invoices = await this.invoices.find({
      where: {
        ...(companyId && { companyId }),
        ...(state === 'PAID' && { paidAt: Not(IsNull()) }),
        ...(state === 'ISSUED' && { paidAt: IsNull(), dueAt: MoreThan(now) }),
        ...(state === 'OVERDUE' && { paidAt: IsNull(), dueAt: LessThan(now) }),
      },
      relations: { company: true },
      order: { issuedAt: 'DESC' },
      take: 200,
    });
    return invoices.map((invoice) => this.view(invoice));
  }

  async get(id: string, companyId?: string): Promise<CompanyInvoice> {
    const where = { id, ...(companyId && { companyId }) };
    const invoice = await this.invoices.findOne({ where, relations: { company: true } });
    if (!invoice) throw companyInvoiceNotFound();
    return invoice;
  }

  /** Virement ou chèque constaté par l'administration. */
  async markPaid(actorId: string, id: string, reference: string) {
    await this.settle(id, actorId, reference);
    return this.view(await this.get(id));
  }

  /** Règlement par un gestionnaire avec son wallet, rechargé par Mobile Money. */
  async payFromWallet(userId: string, company: Company, id: string) {
    const invoice = await this.get(id, company.id);
    if (invoice.paidAt) throw companyInvoicePaid();
    const order = { id: invoice.id, userId, amount: invoice.amount };
    await this.wallet.charge(order);
    try {
      await this.settle(id, userId, 'WALLET');
    } catch (error) {
      // Un virement vient d'être constaté pour la même facture : le wallet est recrédité.
      await this.wallet.refund(order);
      throw error;
    }
    return this.view(await this.get(id));
  }

  view({ company, ...invoice }: CompanyInvoice) {
    const state = invoiceState(invoice, this.clock.now());
    const { overdueNotifiedAt: _, ...shown } = invoice;
    return { ...shown, companyName: company?.name ?? null, state };
  }

  private async issue(companyId: string): Promise<boolean> {
    const now = this.clock.now();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const company = await this.companies.findOneByOrFail({ id: companyId });
    const invoice = await this.invoices.manager.transaction(async (manager) => {
      await this.rail.lock(manager, companyId);
      const lines = await manager.query<CompanyInvoiceLine[]>(TO_INVOICE_SQL, [
        LedgerAccount.CompanyReceivable,
        companyId,
        LedgerMovement.CompanyInvoicePaid,
        monthStart,
      ]);
      const amount = lines.reduce((sum, line) => sum + line.amount, 0);
      // Solde nul ou en faveur de l'entreprise : reporté sur la facture suivante.
      if (amount <= 0) return null;
      return manager.save(
        manager.create(CompanyInvoice, {
          companyId,
          number: await this.nextNumber(manager, now),
          amount,
          lines,
          issuedAt: now,
          dueAt: new Date(now.getTime() + this.termOf(company) * DAY_MS),
        }),
      );
    });
    if (!invoice) return false;
    await this.notify(invoice, company, NotificationTemplate.CompanyInvoiceIssued);
    return true;
  }

  private async remind(): Promise<void> {
    const now = this.clock.now();
    const late = await this.invoices.find({
      where: { paidAt: IsNull(), overdueNotifiedAt: IsNull(), dueAt: LessThan(now) },
      relations: { company: true },
    });
    for (const invoice of late) {
      await this.invoices.update({ id: invoice.id }, { overdueNotifiedAt: now });
      await this.notify(invoice, invoice.company!, NotificationTemplate.CompanyInvoiceOverdue);
      this.logger.warn(`Facture ${invoice.number} en retard`);
    }
  }

  private async settle(id: string, actorId: string, paymentReference: string): Promise<void> {
    await this.invoices.manager.transaction(async (manager) => {
      const invoice = await manager.findOneBy(CompanyInvoice, { id });
      if (!invoice) throw companyInvoiceNotFound();
      const claimed = await manager.update(
        CompanyInvoice,
        { id, paidAt: IsNull() },
        { paidAt: this.clock.now(), paidBy: actorId, paymentReference },
      );
      if (claimed.affected !== 1) throw companyInvoicePaid();
      const { companyId, amount } = invoice;
      const movement = LedgerMovement.CompanyInvoicePaid;
      await this.ledger.post(manager, {
        key: `COMPANY_INVOICE:${id}`,
        type: movement,
        bookingId: null,
        sourceId: id,
        lockKey: `company:${companyId}`,
        build: () => companyPosting(movement, companyId, -amount, null),
      });
    });
  }

  private async nextNumber(manager: EntityManager, now: Date): Promise<string> {
    const year = now.getUTCFullYear();
    const [{ last }] = await manager.query<{ last: number }[]>(
      `INSERT INTO receipt_counters (series, year, last) VALUES ($1, $2, 1)
       ON CONFLICT (series, year) DO UPDATE SET last = receipt_counters.last + 1
       RETURNING last`,
      [SERIES, year],
    );
    return `${SERIES}-${year}-${String(last).padStart(6, '0')}`;
  }

  private termOf = (company: Company) =>
    company.paymentTermDays ?? this.settings.get('companies.paymentTermDays');

  private async notify(
    { number, amount, dueAt }: CompanyInvoice,
    company: Company,
    template: NotificationTemplate,
  ): Promise<void> {
    const managers = await this.members.findBy({
      companyId: company.id,
      role: CompanyRole.Manager,
      status: CompanyMemberStatus.Active,
    });
    const due = dueAt.toLocaleDateString('fr-FR', { timeZone: 'Africa/Porto-Novo' });
    const params = { company: company.name, number, amount: formatXof(amount), due };
    for (const { userId } of managers) {
      if (userId) await this.notifications.notify({ userId, template, params });
    }
  }
}
