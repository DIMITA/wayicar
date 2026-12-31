import { Injectable } from '@nestjs/common';
import { formatXof } from '../../../common/money/xof';
import { NotificationService } from '../../../notifications/notification.service';
import { NotificationTemplate as T } from '../../../notifications/templates';
import { WalletMovement, WalletStatus } from '../domain/wallet';
import { WalletCredit, WalletWithdrawal } from '../entities/wallet.entity';
import { WalletMove, WalletStore } from './wallet-store';

const LABELS: Record<WalletMovement, string> = {
  [WalletMovement.TopUp]: 'rechargement',
  [WalletMovement.Payment]: 'paiement d’une réservation',
  [WalletMovement.Refund]: 'remboursement',
  [WalletMovement.Payout]: 'versement de vos revenus',
  [WalletMovement.Withdrawal]: 'retrait',
  [WalletMovement.WithdrawalReversed]: 'retrait annulé',
  [WalletMovement.Adjustment]: 'ajustement par l’équipe Wayicar',
  [WalletMovement.Credit]: 'avoir',
  [WalletMovement.CreditExpired]: 'avoir expiré',
};

const formatDay = (date: Date) =>
  new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' }).format(date);

/** Notifications du wallet (MFC-06B §10, MFC-06D §10). */
@Injectable()
export class WalletNotifier {
  constructor(
    private readonly notifications: NotificationService,
    private readonly store: WalletStore,
  ) {}

  async moved(move: Pick<WalletMove, 'userId' | 'movement' | 'amount'>): Promise<void> {
    await this.notifications.notify({
      userId: move.userId,
      template: move.amount > 0 ? T.WalletCredited : T.WalletDebited,
      link: { type: 'WALLET', id: move.userId },
      params: {
        amount: formatXof(Math.abs(move.amount)),
        operation: LABELS[move.movement],
        balance: formatXof(await this.store.balance(move.userId)),
      },
    });
  }

  creditGranted({ userId, amount, reason, expiresAt }: WalletCredit): Promise<void> {
    return this.notifications.notify({
      userId,
      template: T.WalletCreditGranted,
      link: { type: 'WALLET', id: userId },
      params: {
        amount: formatXof(amount),
        reason,
        validity: expiresAt ? `jusqu’au ${formatDay(expiresAt)}` : 'sans date de fin',
      },
    });
  }

  creditExpired(userId: string, amount: number): Promise<void> {
    return this.notifications.notify({
      userId,
      template: T.WalletCreditExpired,
      link: { type: 'WALLET', id: userId },
      params: { amount: formatXof(amount) },
    });
  }

  withdrawal(withdrawal: WalletWithdrawal, paid: boolean): Promise<void> {
    return this.notifications.notify({
      userId: withdrawal.userId,
      template: paid ? T.WalletWithdrawalPaid : T.WalletWithdrawalRefused,
      link: { type: 'WALLET', id: withdrawal.userId },
      params: {
        amount: formatXof(withdrawal.amount),
        operator: withdrawal.operator,
        phone: withdrawal.phoneMasked,
      },
    });
  }

  async statusChanged(userId: string, status: WalletStatus, reason: string): Promise<void> {
    const template = {
      [WalletStatus.Active]: T.WalletReactivated,
      [WalletStatus.Suspended]: T.WalletSuspended,
      [WalletStatus.UnderReview]: T.WalletUnderReview,
      [WalletStatus.Closed]: T.WalletClosed,
    }[status];
    await this.notifications.notify({
      userId,
      template,
      link: { type: 'WALLET', id: userId },
      params: { reason },
    });
  }
}
