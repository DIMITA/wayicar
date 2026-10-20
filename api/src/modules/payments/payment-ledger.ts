import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { assertBalanced, LedgerAccount, LedgerLine } from './domain/ledger';
import { LedgerEntry, LedgerPosting } from './entities/ledger.entity';

export interface PostingCommand {
  /** Unique : une même opération n'est jamais comptée deux fois. */
  key: string;
  type: string;
  bookingId: string | null;
  sourceId: string;
  /** Sérialise les écritures concurrentes d'une même réservation ou d'un même propriétaire. */
  lockKey: string;
  /** Lignes calculées à partir des écritures déjà passées sur la réservation. */
  build: (previous: LedgerEntry[]) => LedgerLine[];
}

export interface OwnerBookingBalance {
  ownerId: string;
  bookingId: string;
  balance: number;
}

/** Écriture et lecture du journal comptable (en ajout seul, trigger PostgreSQL). */
@Injectable()
export class PaymentLedger {
  constructor(@InjectRepository(LedgerEntry) private readonly entries: Repository<LedgerEntry>) {}

  /** Dans la transaction de l'appelant ; renvoie false si l'écriture existait déjà. */
  async post(manager: EntityManager, command: PostingCommand): Promise<boolean> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [command.lockKey]);
    if (await manager.existsBy(LedgerPosting, { key: command.key })) return false;
    const previous = command.bookingId
      ? await manager.findBy(LedgerEntry, { bookingId: command.bookingId })
      : [];
    const lines = command.build(previous);
    assertBalanced(lines);
    const posting = await manager.save(
      manager.create(LedgerPosting, {
        key: command.key,
        type: command.type,
        bookingId: command.bookingId,
        sourceId: command.sourceId,
      }),
    );
    if (lines.length) {
      await manager.insert(
        LedgerEntry,
        lines.map((line) => ({ ...line, postingId: posting.id, currency: 'XOF' as const })),
      );
    }
    return true;
  }

  forBooking(bookingId: string, manager?: EntityManager): Promise<LedgerEntry[]> {
    return (manager ?? this.entries.manager).find(LedgerEntry, {
      where: { bookingId },
      order: { createdAt: 'ASC' },
    });
  }

  /** Dû au propriétaire par réservation, réservations soldées exclues. */
  async ownerBalances(
    ownerId?: string,
    manager: EntityManager = this.entries.manager,
  ): Promise<OwnerBookingBalance[]> {
    const rows: { ownerId: string; bookingId: string; balance: string }[] = await manager.query(
      `SELECT "partyId" AS "ownerId", "bookingId", -SUM(amount) AS balance
         FROM ledger_entries
        WHERE account = $1 AND "bookingId" IS NOT NULL AND ($2::uuid IS NULL OR "partyId" = $2)
        GROUP BY "partyId", "bookingId"
       HAVING SUM(amount) <> 0`,
      [LedgerAccount.OwnerPayable, ownerId ?? null],
    );
    return rows.map((row) => ({ ...row, balance: Number(row.balance) }));
  }
}
