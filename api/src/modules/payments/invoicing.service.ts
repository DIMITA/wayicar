import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { PaymentLine, PaymentLineKind } from '../bookings/domain/booking-price';
import { Company } from '../companies/entities/company.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { User } from '../users/entities/user.entity';
import { LedgerAccount } from './domain/ledger';
import { CREDIT_NOTE_OF, InvoiceType, isInvoice, ReceiptType } from './domain/receipt';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PaymentTransaction } from './entities/payment-transaction.entity';
import { Receipt, ReceiptDetails } from './entities/receipt.entity';
import { receiptNotCancellable } from './payments.errors';
import { ReceiptsService } from './receipts.service';

interface Draft {
  type: ReceiptType;
  userId: string;
  booking: Pick<Booking, 'id' | 'reference' | 'companyId' | 'renterId'>;
  sourceId: string;
  amount: number;
  lines?: PaymentLine[];
  references?: string[];
  reason?: string;
}

/** La caution est rendue ou retenue, jamais vendue : elle n'est pas facturée. */
const billable = (lines: PaymentLine[]) =>
  lines.filter((line) => line.kind !== PaymentLineKind.Deposit && line.amount !== 0);
const totalOf = (lines: PaymentLine[]) => lines.reduce((sum, line) => sum + line.amount, 0);

/**
 * Factures et avoirs (MFC-06G) : la location au locataire, la commission au propriétaire. Émis
 * dans la transaction de l'opération, avec les montants du journal comptable.
 */
@Injectable()
export class InvoicingService {
  constructor(private readonly receipts: ReceiptsService) {}

  async onCharge(
    manager: EntityManager,
    booking: Booking,
    charge: PaymentTransaction,
  ): Promise<void> {
    const lines = billable(charge.lines);
    const common = { booking, sourceId: charge.id };
    await this.issue(manager, {
      ...common,
      type: ReceiptType.ClientInvoice,
      userId: booking.renterId,
      amount: totalOf(lines),
      lines,
    });
    await this.issue(manager, {
      ...common,
      type: ReceiptType.CommissionInvoice,
      userId: booking.ownerId,
      amount: await this.commission(manager, `CHARGE:${charge.id}`),
    });
  }

  async onRefund(manager: EntityManager, booking: Booking, refund: PaymentRefund): Promise<void> {
    const lines = billable(refund.lines);
    const common = { booking, sourceId: refund.id };
    await this.issue(manager, {
      ...common,
      type: ReceiptType.ClientCreditNote,
      userId: booking.renterId,
      amount: totalOf(lines),
      lines,
      references: await this.openInvoices(manager, booking.id, ReceiptType.ClientInvoice),
    });
    await this.issue(manager, {
      ...common,
      type: ReceiptType.CommissionCreditNote,
      userId: booking.ownerId,
      amount: -(await this.commission(manager, `${refund.kind}:${refund.id}`)),
      references: await this.openInvoices(manager, booking.id, ReceiptType.CommissionInvoice),
    });
  }

  /** Annulation par l'administration : un avoir du montant restant, puis une facture corrigée. */
  async cancel(manager: EntityManager, invoice: Receipt, reason: string, reissue: boolean) {
    const { type, bookingId } = invoice;
    if (!isInvoice(type) || !bookingId) throw receiptNotCancellable();
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`invoices:${bookingId}`]);
    const creditType = CREDIT_NOTE_OF[type];
    if (await manager.existsBy(Receipt, { type: creditType, sourceId: invoice.id })) {
      throw receiptNotCancellable();
    }
    const amount = Math.min(invoice.amount, await this.outstanding(manager, bookingId, type));
    if (amount <= 0) throw receiptNotCancellable();
    const booking = await manager.findOneByOrFail(Booking, { id: bookingId });
    const common = { booking, userId: invoice.userId, amount };
    const lines = amount === invoice.amount ? invoice.details.lines : [];
    const creditNote = await this.issue(manager, {
      ...common,
      type: creditType,
      sourceId: invoice.id,
      lines,
      references: [invoice.number],
      reason,
    });
    const replacement = reissue
      ? await this.issue(manager, { ...common, type, sourceId: creditNote!.id, lines })
      : null;
    return { creditNote: creditNote!, replacement };
  }

  private async issue(manager: EntityManager, draft: Draft): Promise<Receipt | null> {
    if (draft.amount <= 0) return null;
    const { booking, lines = [], references, reason, ...command } = draft;
    const user = await manager.findOneByOrFail(User, { id: draft.userId });
    const details: ReceiptDetails = {
      bookingReference: booking.reference,
      lines,
      method: null,
      operator: null,
      phoneMasked: null,
      providerReference: null,
      recipient: await this.recipient(manager, booking, user),
      ...(references && { references }),
      ...(reason && { reason }),
    };
    return this.receipts.issue(manager, { ...command, bookingId: booking.id, details });
  }

  /** Facturation centralisée : le locataire d'une entreprise est facturé à son nom (WF-40). */
  private async recipient(manager: EntityManager, booking: Draft['booking'], user: User) {
    const company =
      booking.companyId && booking.renterId === user.id
        ? await manager.findOneBy(Company, { id: booking.companyId })
        : null;
    if (!company) return { name: `${user.firstName} ${user.lastName}`.trim() };
    return { name: company.name, ...(company.taxNumber && { taxNumber: company.taxNumber }) };
  }

  /** Commission passée par une écriture : positive si gagnée, négative si rendue. */
  private async commission(manager: EntityManager, postingKey: string): Promise<number> {
    const [{ amount }] = await manager.query<{ amount: string }[]>(
      `SELECT COALESCE(-SUM(e.amount), 0) AS amount
         FROM ledger_entries e JOIN ledger_postings p ON p.id = e."postingId"
        WHERE p.key = $1 AND e.account = $2`,
      [postingKey, LedgerAccount.PlatformCommission],
    );
    return Number(amount);
  }

  /** Factures de la réservation que l'administration n'a pas annulées. */
  private async openInvoices(
    manager: EntityManager,
    bookingId: string,
    type: InvoiceType,
  ): Promise<string[]> {
    const rows = await manager.query<{ number: string }[]>(
      `SELECT number FROM receipts i WHERE "bookingId" = $1 AND type = $2 AND NOT EXISTS (
         SELECT 1 FROM receipts c WHERE c.type = $3 AND c."sourceId" = i.id
       ) ORDER BY "issuedAt", number`,
      [bookingId, type, CREDIT_NOTE_OF[type]],
    );
    return rows.map((row) => row.number);
  }

  private async outstanding(manager: EntityManager, bookingId: string, type: InvoiceType) {
    const [{ amount }] = await manager.query<{ amount: string }[]>(
      `SELECT COALESCE(SUM(CASE WHEN type = $2 THEN amount ELSE -amount END), 0) AS amount
         FROM receipts WHERE "bookingId" = $1 AND type IN ($2, $3)`,
      [bookingId, type, CREDIT_NOTE_OF[type]],
    );
    return Number(amount);
  }
}
