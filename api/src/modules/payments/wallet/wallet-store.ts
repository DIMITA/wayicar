import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { LedgerAccount } from '../domain/ledger';
import { walletBalance, WalletMovement, walletPosting, WalletStatus } from '../domain/wallet';
import { CreditMove, CreditState, creditStates, creditTotal } from '../domain/wallet-credit';
import { LedgerEntry, LedgerPosting } from '../entities/ledger.entity';
import { Wallet, WalletCredit } from '../entities/wallet.entity';
import { PaymentLedger } from '../payment-ledger';

export interface WalletMove {
  /** Unique : la même opération n'est jamais comptée deux fois. */
  key: string;
  userId: string;
  movement: WalletMovement;
  /** Positif crédite, négatif débite. */
  amount: number;
  sourceId: string;
  bookingId?: string | null;
  providerFee?: number;
  /** Règle vérifiée sous verrou, avec le solde à jour ; lève pour refuser. */
  guard?: (status: WalletStatus, balance: number) => void;
}

export interface WalletOperation {
  id: string;
  type: WalletMovement;
  amount: number;
  balanceAfter: number;
  bookingId: string | null;
  bookingReference: string | null;
  createdAt: Date;
}

/** Wallet et mouvements : tout passe par le journal, sous un verrou par utilisateur. */
@Injectable()
export class WalletStore {
  constructor(
    @InjectRepository(Wallet) private readonly wallets: Repository<Wallet>,
    private readonly ledger: PaymentLedger,
  ) {}

  get manager(): EntityManager {
    return this.wallets.manager;
  }

  /** Créé au premier usage ; `userId` unique garantit un seul wallet par compte. */
  async open(userId: string, manager: EntityManager = this.manager): Promise<Wallet> {
    await manager
      .createQueryBuilder()
      .insert()
      .into(Wallet)
      .values({ userId })
      .orIgnore()
      .execute();
    return manager.findOneByOrFail(Wallet, { userId });
  }

  async lock(manager: EntityManager, userId: string): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`wallet:${userId}`]);
  }

  async balance(userId: string, manager: EntityManager = this.manager): Promise<number> {
    const [{ balance }] = await manager.query<{ balance: string }[]>(
      `SELECT COALESCE(-SUM(amount), 0) AS balance FROM ledger_entries
        WHERE account = $1 AND "partyId" = $2`,
      [LedgerAccount.UserWallet, userId],
    );
    return Number(balance);
  }

  /** Avoirs du compte et ce qu'il en reste, le premier à expirer en tête (MFC-06D). */
  async credits(
    userId: string,
    manager: EntityManager = this.manager,
  ): Promise<CreditState<WalletCredit>[]> {
    const grants = await manager.findBy(WalletCredit, { userId });
    if (!grants.length) return [];
    const moves = await manager.query<CreditMove[]>(
      `SELECT e.movement AS type, -e.amount AS amount, p."sourceId", e."bookingId"
         FROM ledger_entries e JOIN ledger_postings p ON p.id = e."postingId"
        WHERE e.account = $1 AND e."partyId" = $2
        ORDER BY e."createdAt", e.id`,
      [LedgerAccount.UserWallet, userId],
    );
    return creditStates(grants, moves);
  }

  /** Solde sans les avoirs, qui se dépensent mais ne se retirent pas. */
  async withdrawable(userId: string, manager: EntityManager = this.manager): Promise<number> {
    const balance = await this.balance(userId, manager);
    return Math.max(0, balance - creditTotal(await this.credits(userId, manager)));
  }

  async fundedUsers(userIds: string[]): Promise<string[]> {
    const rows = await this.manager.query<{ userId: string }[]>(
      `SELECT "partyId" AS "userId" FROM ledger_entries
        WHERE account = $1 AND "partyId" = ANY($2::uuid[])
        GROUP BY "partyId" HAVING SUM(amount) < 0`,
      [LedgerAccount.UserWallet, userIds],
    );
    return rows.map((row) => row.userId);
  }

  /** Dans la transaction de l'appelant ; false si l'opération était déjà passée. */
  async move(manager: EntityManager, move: WalletMove): Promise<boolean> {
    await this.lock(manager, move.userId);
    if (await manager.existsBy(LedgerPosting, { key: move.key })) return false;
    const wallet = await this.open(move.userId, manager);
    move.guard?.(wallet.status, await this.balance(move.userId, manager));
    return this.ledger.post(manager, {
      key: move.key,
      type: move.movement,
      bookingId: move.bookingId ?? null,
      sourceId: move.sourceId,
      lockKey: `wallet:${move.userId}`,
      build: () => walletPosting(move.movement, move.userId, move.amount, move),
    });
  }

  /** Montant passé sur le wallet par une opération, null si elle n'a pas eu lieu. */
  async movedAmount(key: string): Promise<number | null> {
    const posting = await this.manager.findOneBy(LedgerPosting, { key });
    if (!posting) return null;
    const entries = await this.manager.findBy(LedgerEntry, {
      postingId: posting.id,
      account: LedgerAccount.UserWallet,
    });
    return entries.reduce((sum, entry) => sum + walletBalance([entry], entry.partyId!), 0);
  }

  async operations(
    userId: string,
    query: { type?: WalletMovement; from?: string; to?: string; page: number; pageSize: number },
  ) {
    const params = [
      LedgerAccount.UserWallet,
      userId,
      query.type ?? null,
      query.from ?? null,
      query.to ?? null,
    ];
    const filtered = `
      FROM (
        SELECT e.id, e.movement AS type, -e.amount AS amount, e."bookingId", e."createdAt",
               -SUM(e.amount) OVER (ORDER BY e."createdAt", e.id) AS "balanceAfter"
          FROM ledger_entries e
         WHERE e.account = $1 AND e."partyId" = $2
      ) o
      LEFT JOIN bookings b ON b.id = o."bookingId"
      WHERE ($3::text IS NULL OR o.type = $3)
        AND ($4::timestamptz IS NULL OR o."createdAt" >= $4)
        AND ($5::timestamptz IS NULL OR o."createdAt" < $5)`;
    const { page, pageSize } = query;
    const [rows, [{ total }]] = await Promise.all([
      this.manager.query<WalletOperation[]>(
        `SELECT o.*, b.reference AS "bookingReference" ${filtered}
          ORDER BY o."createdAt" DESC, o.id DESC LIMIT $6 OFFSET $7`,
        [...params, pageSize, (page - 1) * pageSize],
      ),
      this.manager.query<{ total: number }[]>(`SELECT COUNT(*)::int AS total ${filtered}`, params),
    ]);
    const items = rows.map((row) => ({ ...row, balanceAfter: Number(row.balanceAfter) }));
    return { items, total, page, pageSize };
  }
}
