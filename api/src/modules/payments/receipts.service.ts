import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { AuthUser } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { UserRole } from '../users/entities/user.entity';
import { INVOICE_DOCUMENTS, receiptNumber, receiptSeries, ReceiptType } from './domain/receipt';
import { Receipt, ReceiptDetails } from './entities/receipt.entity';
import { receiptNotFound } from './payments.errors';

export interface ReceiptCommand {
  type: ReceiptType;
  userId: string;
  bookingId: string | null;
  sourceId: string;
  amount: number;
  details: ReceiptDetails;
}

const isStaff = (user: AuthUser) =>
  user.roles.includes(UserRole.Admin) || user.roles.includes(UserRole.Support);

/**
 * Reçus et justificatifs (MFC-06G) : émis dans la transaction de l'opération validée, numérotés
 * sans trou par série et par année (compteur verrouillé jusqu'au COMMIT), jamais modifiés.
 */
@Injectable()
export class ReceiptsService {
  constructor(
    @InjectRepository(Receipt) private readonly receipts: Repository<Receipt>,
    private readonly clock: Clock,
  ) {}

  async issue(manager: EntityManager, command: ReceiptCommand): Promise<Receipt> {
    const existing = await manager.findOneBy(Receipt, {
      type: command.type,
      sourceId: command.sourceId,
    });
    if (existing) return existing;
    const issuedAt = this.clock.now();
    const year = issuedAt.getUTCFullYear();
    const [{ last }] = await manager.query<{ last: number }[]>(
      `INSERT INTO receipt_counters (series, year, last) VALUES ($1, $2, 1)
       ON CONFLICT (series, year) DO UPDATE SET last = receipt_counters.last + 1
       RETURNING last`,
      [receiptSeries(command.type), year],
    );
    return manager.save(
      manager.create(Receipt, {
        ...command,
        number: receiptNumber(command.type, year, last),
        currency: 'XOF',
        issuedAt,
      }),
    );
  }

  bySource(type: ReceiptType, sourceId: string): Promise<Receipt | null> {
    return this.receipts.findOneBy({ type, sourceId });
  }

  async list(userId: string, invoices: boolean, page: number, pageSize: number) {
    const documents = In(INVOICE_DOCUMENTS);
    const [items, total] = await this.receipts.findAndCount({
      where: { userId, type: invoices ? documents : Not(documents) },
      order: { issuedAt: 'DESC', number: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  async get(user: AuthUser, id: string): Promise<Receipt> {
    const receipt = await this.receipts.findOneBy({ id });
    if (!receipt || (receipt.userId !== user.id && !isStaff(user))) throw receiptNotFound();
    return receipt;
  }
}
