import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, LessThan, Repository } from 'typeorm';
import { Clock } from '../../../common/clock/clock';
import { SettingsService } from '../../../settings/settings.service';
import { Booking } from '../../bookings/entities/booking.entity';
import {
  Company,
  CompanyMember,
  CompanyMemberStatus,
  CompanyStatus,
} from '../../companies/entities/company.entity';
import { ObservedTransaction, ProviderStatus } from '../domain/charge-status';
import { companyChargeRefusal, CompanyCredit } from '../domain/company-credit';
import { companyPosting, LedgerAccount, LedgerMovement } from '../domain/ledger';
import { CompanyInvoice } from '../entities/company-invoice.entity';
import { LedgerEntry, LedgerPosting } from '../entities/ledger.entity';
import { PaymentLedger } from '../payment-ledger';
import { companyBillingRefused } from '../payments.errors';
import { ProviderOperation } from '../providers/payment-provider';

export const COMPANY_OPERATOR = 'COMPANY';
export const COMPANY_PROVIDER = 'company';
const PREFIX = 'CO-';

interface CompanyOrder {
  id: string;
  bookingId: string;
  amount: number;
}

/**
 * Le compte d'une entreprise comme moyen de paiement (D-105) : rien n'est débité, le montant
 * s'ajoute à ce qu'elle doit. Mêmes étapes que les autres moyens : référence, puis vérification.
 */
@Injectable()
export class CompanyRail {
  constructor(
    @InjectRepository(Company) private readonly companies: Repository<Company>,
    private readonly ledger: PaymentLedger,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  chargeReference = (id: string) => `${PREFIX}${ProviderOperation.Charge}-${id}`;

  handles = (reference: string) => reference.startsWith(PREFIX);

  async charge(order: CompanyOrder): Promise<void> {
    await this.companies.manager.transaction(async (manager) => {
      const company = await this.companyOf(manager, order.bookingId);
      await this.lock(manager, company.id);
      const refusal = companyChargeRefusal(await this.creditOf(company, manager), order.amount);
      if (refusal) throw companyBillingRefused(refusal);
      await this.post(manager, this.chargeReference(order.id), company.id, order, order.amount);
    });
  }

  /** Remboursement ou caution rendue : la dette de l'entreprise baisse, même suspendue. */
  async refund(order: CompanyOrder): Promise<string> {
    const reference = `${PREFIX}${ProviderOperation.Refund}-${order.id}`;
    await this.companies.manager.transaction(async (manager) => {
      const { companyId } = await manager.findOneByOrFail(Booking, { id: order.bookingId });
      await this.lock(manager, companyId!);
      await this.post(manager, reference, companyId!, order, -order.amount);
    });
    return reference;
  }

  async fetch(reference: string): Promise<ObservedTransaction> {
    const { manager } = this.companies;
    const posting = await manager.findOneBy(LedgerPosting, { key: reference });
    if (!posting) return { status: ProviderStatus.Pending, amount: 0, currency: 'XOF' };
    const entry = await manager.findOneByOrFail(LedgerEntry, {
      postingId: posting.id,
      account: LedgerAccount.CompanyReceivable,
    });
    return { status: ProviderStatus.Succeeded, amount: Math.abs(entry.amount), currency: 'XOF' };
  }

  async creditOf(
    company: Company,
    manager: EntityManager = this.companies.manager,
  ): Promise<CompanyCredit> {
    const [{ outstanding }] = await manager.query<{ outstanding: string }[]>(
      `SELECT COALESCE(SUM(amount), 0) AS outstanding FROM ledger_entries
        WHERE account = $1 AND "partyId" = $2`,
      [LedgerAccount.CompanyReceivable, company.id],
    );
    return {
      active: company.status === CompanyStatus.Active,
      creditLimit: company.creditLimit ?? this.settings.get('companies.creditLimit'),
      outstanding: Number(outstanding),
      overdue: await manager.existsBy(CompanyInvoice, {
        companyId: company.id,
        paidAt: IsNull(),
        dueAt: LessThan(this.clock.now()),
      }),
    };
  }

  async lock(manager: EntityManager, companyId: string): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`company:${companyId}`]);
  }

  /** Seul un membre actif engage encore son entreprise. */
  private async companyOf(manager: EntityManager, bookingId: string): Promise<Company> {
    const { companyId, renterId } = await manager.findOneByOrFail(Booking, { id: bookingId });
    const member =
      companyId &&
      (await manager.findOne(CompanyMember, {
        where: { companyId, userId: renterId, status: CompanyMemberStatus.Active },
        relations: { company: true },
      }));
    if (!member) throw companyBillingRefused('COMPANY_BILLING_OFF');
    return member.company!;
  }

  private post(
    manager: EntityManager,
    key: string,
    companyId: string,
    { id, bookingId }: CompanyOrder,
    amount: number,
  ) {
    const movement = amount > 0 ? LedgerMovement.CompanyCharge : LedgerMovement.CompanyRefund;
    return this.ledger.post(manager, {
      key,
      type: movement,
      bookingId,
      sourceId: id,
      lockKey: `company:${companyId}`,
      build: () => companyPosting(movement, companyId, amount, bookingId),
    });
  }
}
