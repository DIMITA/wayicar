import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clock } from '../../../common/clock/clock';
import { SettingsService } from '../../../settings/settings.service';
import { User } from '../../users/entities/user.entity';
import { ChargeStatus } from '../domain/charge-status';
import { LedgerAccount } from '../domain/ledger';
import {
  assertAdjustable,
  changeWalletStatus,
  WalletMovement,
  WalletStatus,
} from '../domain/wallet';
import {
  AdjustmentKind,
  AdjustmentStatus,
  Wallet,
  WalletAdjustment,
  WithdrawalStatus,
} from '../entities/wallet.entity';
import {
  adjustmentClosed,
  adjustmentNotFound,
  adjustmentSamePerson,
  applyPaymentRule,
  walletUserNotFound,
} from '../payments.errors';
import { WalletCreditsService } from './wallet-credits.service';
import { WalletNotifier } from './wallet-notifier';
import { WalletStore } from './wallet-store';

/** Administration du wallet (MFC-06B §9) : consultation, statut, ajustement à deux personnes. */
@Injectable()
export class WalletAdminService {
  constructor(
    @InjectRepository(WalletAdjustment)
    private readonly adjustments: Repository<WalletAdjustment>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly store: WalletStore,
    private readonly credits: WalletCreditsService,
    private readonly notifier: WalletNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async detail(userId: string) {
    await this.assertUser(userId);
    const [wallet, balance, operations] = await Promise.all([
      this.store.open(userId),
      this.store.balance(userId),
      this.store.operations(userId, { page: 1, pageSize: 20 }),
    ]);
    return { ...wallet, balance, credits: await this.credits.list(userId), operations };
  }

  async changeStatus(userId: string, status: WalletStatus, reason: string): Promise<Wallet> {
    await this.assertUser(userId);
    const wallet = await this.adjustments.manager.transaction(async (manager) => {
      await this.store.lock(manager, userId);
      const current = await this.store.open(userId, manager);
      const balance = await this.store.balance(userId, manager);
      applyPaymentRule(() => changeWalletStatus(current.status, status, balance));
      await manager.update(Wallet, { userId }, { status, statusReason: reason });
      return this.store.open(userId, manager);
    });
    await this.notifier.statusChanged(userId, status, reason);
    return wallet;
  }

  async requestAdjustment(actorId: string, userId: string, amount: number, reason: string) {
    await this.assertUser(userId);
    return this.adjustments.save(
      this.adjustments.create({
        userId,
        amount,
        reason,
        status: AdjustmentStatus.Pending,
        requestedBy: actorId,
      }),
    );
  }

  /** Avoir (MFC-06D) : même double validation, puis à dépenser avant sa date de fin. */
  async requestCredit(
    actorId: string,
    userId: string,
    request: { amount: number; reason: string; validityDays?: number },
  ) {
    await this.assertUser(userId);
    return this.adjustments.save(
      this.adjustments.create({
        userId,
        amount: request.amount,
        reason: request.reason,
        kind: AdjustmentKind.Credit,
        validityDays: request.validityDays ?? this.settings.get('wallet.creditValidityDays'),
        status: AdjustmentStatus.Pending,
        requestedBy: actorId,
      }),
    );
  }

  async listAdjustments(status: AdjustmentStatus, page: number, pageSize: number) {
    const [items, total] = await this.adjustments.findAndCount({
      where: { status },
      order: { createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  async approve(actorId: string, id: string): Promise<WalletAdjustment> {
    const adjustment = await this.get(id);
    if (adjustment.requestedBy === actorId) throw adjustmentSamePerson();
    const { userId, amount } = adjustment;
    const move = { userId, amount, movement: WalletMovement.Adjustment };
    const credit = await this.adjustments.manager.transaction(async (manager) => {
      const claimed = await manager.update(
        WalletAdjustment,
        { id, status: AdjustmentStatus.Pending },
        { status: AdjustmentStatus.Approved, decidedBy: actorId, decidedAt: this.clock.now() },
      );
      if (claimed.affected !== 1) throw adjustmentClosed();
      if (adjustment.kind === AdjustmentKind.Credit) {
        const { reason, validityDays } = adjustment;
        return this.credits.grant(manager, {
          key: `ADJUSTMENT:${id}`,
          userId,
          amount,
          reason,
          validityDays,
        });
      }
      await this.store.move(manager, {
        ...move,
        key: `WALLET_ADJUSTMENT:${id}`,
        sourceId: id,
        guard: (_status, balance) => applyPaymentRule(() => assertAdjustable(balance, amount)),
      });
      return null;
    });
    if (credit) await this.credits.granted(credit);
    else await this.notifier.moved(move);
    return this.get(id);
  }

  async reject(actorId: string, id: string): Promise<WalletAdjustment> {
    await this.get(id);
    const claimed = await this.adjustments.update(
      { id, status: AdjustmentStatus.Pending },
      { status: AdjustmentStatus.Rejected, decidedBy: actorId, decidedAt: this.clock.now() },
    );
    if (claimed.affected !== 1) throw adjustmentClosed();
    return this.get(id);
  }

  /** Indicateurs de MFC-06B §13. */
  async summary() {
    const { manager } = this.adjustments;
    const volume = async (table: string, status: string) => {
      const [row] = await manager.query<{ count: number; amount: string }[]>(
        `SELECT COUNT(*)::int AS count, COALESCE(SUM(amount), 0) AS amount
           FROM ${table} WHERE status = $1`,
        [status],
      );
      return { count: row.count, amount: Number(row.amount) };
    };
    const [[wallets], [ledger], topUps, withdrawals] = await Promise.all([
      manager.query<{ active: number }[]>(
        `SELECT COUNT(*) FILTER (WHERE status = 'ACTIVE')::int AS active FROM wallets`,
      ),
      manager.query<{ balance: string; operations: number; holders: number }[]>(
        `SELECT COALESCE(-SUM(amount), 0) AS balance, COUNT(*)::int AS operations,
                COUNT(DISTINCT "partyId")::int AS holders
           FROM ledger_entries WHERE account = $1`,
        [LedgerAccount.UserWallet],
      ),
      volume('wallet_top_ups', ChargeStatus.Succeeded),
      volume('wallet_withdrawals', WithdrawalStatus.Paid),
    ]);
    const [credits] = await manager.query<{ granted: string; expired: string }[]>(
      `SELECT COALESCE(-SUM(amount) FILTER (WHERE movement = $2), 0) AS granted,
              COALESCE(SUM(amount) FILTER (WHERE movement = $3), 0) AS expired
         FROM ledger_entries WHERE account = $1`,
      [LedgerAccount.UserWallet, WalletMovement.Credit, WalletMovement.CreditExpired],
    );
    return {
      activeWallets: wallets.active,
      totalBalance: Number(ledger.balance),
      averageOperations: ledger.holders ? ledger.operations / ledger.holders : 0,
      topUps,
      withdrawals,
      credits: { granted: Number(credits.granted), expired: Number(credits.expired) },
    };
  }

  private async get(id: string): Promise<WalletAdjustment> {
    const adjustment = await this.adjustments.findOneBy({ id });
    if (!adjustment) throw adjustmentNotFound();
    return adjustment;
  }

  private async assertUser(id: string): Promise<void> {
    if (!(await this.users.existsBy({ id }))) throw walletUserNotFound();
  }
}
