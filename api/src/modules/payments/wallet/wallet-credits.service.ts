import { Injectable } from '@nestjs/common';
import { EntityManager, LessThanOrEqual } from 'typeorm';
import { Clock } from '../../../common/clock/clock';
import { WalletMovement } from '../domain/wallet';
import { creditExpiry, extendedExpiry } from '../domain/wallet-credit';
import { WalletCredit } from '../entities/wallet.entity';
import { WalletNotifier } from './wallet-notifier';
import { WalletStore } from './wallet-store';

export interface CreditCommand {
  /** Unique : un même événement n'accorde jamais deux avoirs. */
  key: string;
  userId: string;
  amount: number;
  reason: string;
  /** null : sans fin. */
  validityDays: number | null;
}

/** Avoirs (MFC-06D) : accorder, prolonger après un remboursement, faire expirer. */
@Injectable()
export class WalletCreditsService {
  constructor(
    private readonly store: WalletStore,
    private readonly notifier: WalletNotifier,
    private readonly clock: Clock,
  ) {}

  /** Dans la transaction de l'appelant ; null si l'avoir était déjà accordé. */
  async grant(manager: EntityManager, command: CreditCommand): Promise<WalletCredit | null> {
    await this.store.lock(manager, command.userId);
    if (await manager.existsBy(WalletCredit, { key: command.key })) return null;
    const grantedAt = this.clock.now();
    const credit = await manager.save(
      manager.create(WalletCredit, {
        ...command,
        grantedAt,
        expiresAt: creditExpiry(grantedAt, command.validityDays),
      }),
    );
    await this.store.move(manager, {
      key: `WALLET_CREDIT:${credit.id}`,
      userId: credit.userId,
      movement: WalletMovement.Credit,
      amount: credit.amount,
      sourceId: credit.id,
    });
    return credit;
  }

  granted(credit: WalletCredit): Promise<void> {
    return this.notifier.creditGranted(credit);
  }

  /** Avoirs encore utilisables, le premier à expirer en tête. */
  async list(userId: string) {
    const states = await this.store.credits(userId);
    return states
      .filter((state) => state.remaining > 0)
      .map(({ id, amount, remaining, reason, grantedAt, expiresAt }) => ({
        id,
        amount,
        remaining,
        reason,
        grantedAt,
        expiresAt,
      }));
  }

  /** Avoirs échus, remis dans les comptes de Wayicar pour ce qu'il en reste. */
  async expireDue(): Promise<number> {
    const due = await this.store.manager.findBy(WalletCredit, {
      expiresAt: LessThanOrEqual(this.clock.now()),
    });
    const open = await this.withRemaining(due);
    let expired = 0;
    for (const { userId, id } of open) if (await this.expire(userId, id)) expired += 1;
    return expired;
  }

  /** Seuls les wallets qui ont encore de l'argent peuvent contenir un avoir non dépensé. */
  private async withRemaining(due: WalletCredit[]): Promise<WalletCredit[]> {
    const funded = new Set(await this.store.fundedUsers([...new Set(due.map((c) => c.userId))]));
    return due.filter((credit) => funded.has(credit.userId));
  }

  private async expire(userId: string, id: string): Promise<boolean> {
    const remaining = await this.store.manager.transaction(async (manager) => {
      await this.store.lock(manager, userId);
      const credit = (await this.store.credits(userId, manager)).find((state) => state.id === id);
      const isDue = credit?.expiresAt && credit.expiresAt <= this.clock.now();
      if (!credit?.remaining || !isDue) return 0;
      await this.store.move(manager, {
        key: `WALLET_CREDIT_EXPIRED:${id}:${credit.expiresAt!.getTime()}`,
        userId,
        movement: WalletMovement.CreditExpired,
        amount: -credit.remaining,
        sourceId: id,
      });
      return credit.remaining;
    });
    if (remaining) await this.notifier.creditExpired(userId, remaining);
    return remaining > 0;
  }

  /** Un remboursement a rendu des avoirs déjà échus : ils repartent pour leur durée d'origine. */
  async extendReturned(manager: EntityManager, userId: string): Promise<void> {
    const now = this.clock.now();
    for (const credit of await this.store.credits(userId, manager)) {
      const expiresAt = credit.remaining ? extendedExpiry(credit, now) : null;
      if (expiresAt) await manager.update(WalletCredit, { id: credit.id }, { expiresAt });
    }
  }
}
