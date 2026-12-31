import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { formatXof } from '../../common/money/xof';
import { NotificationService } from '../../notifications/notification.service';
import { NotificationTemplate as T } from '../../notifications/templates';
import { Booking } from '../bookings/entities/booking.entity';
import { PayoutBlocker } from './domain/payout';
import { PaymentRefund } from './entities/payment-refund.entity';
import { Payout } from './entities/payout.entity';
import { WALLET_OPERATOR } from './wallet/wallet-rail';

const BLOCKER_ACTIONS: Record<PayoutBlocker, string> = {
  [PayoutBlocker.AccountMissing]:
    'Renseignez votre numéro Mobile Money dans « Coordonnées de versement » pour les recevoir.',
  [PayoutBlocker.RiskRefused]:
    'Notre équipe doit d’abord vérifier votre compte. Contactez le support.',
  [PayoutBlocker.KycNotVerified]: 'Finalisez la vérification de votre identité pour les recevoir.',
};

/** Notifications du paiement (MFC-06A §10, MFC-06D §10, MFC-06E §10). */
@Injectable()
export class PaymentNotifier {
  constructor(
    private readonly notifications: NotificationService,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
  ) {}

  async refundFailed(refund: PaymentRefund): Promise<void> {
    await this.notifications.notify({
      userId: refund.payeeId,
      template: T.RefundFailed,
      link: { type: 'BOOKING', id: refund.bookingId },
      params: {
        amount: formatXof(refund.amount),
        reference: await this.reference(refund.bookingId),
      },
    });
  }

  /** Sur le wallet, « Wallet crédité » l'annonce déjà. */
  async payoutPaid(payout: Payout, receiptNumber: string): Promise<void> {
    if (payout.operator === WALLET_OPERATOR) return;
    await this.notifications.notify({
      userId: payout.ownerId,
      template: T.PayoutPaid,
      link: { type: 'PAYOUT', id: payout.id },
      params: { ...this.recipient(payout), number: receiptNumber },
    });
  }

  payoutFailed(payout: Payout): Promise<void> {
    return this.notifications.notify({
      userId: payout.ownerId,
      template: T.PayoutFailed,
      link: { type: 'PAYOUT', id: payout.id },
      params: this.recipient(payout),
    });
  }

  payoutBlocked(payout: Payout): Promise<void> {
    return this.notifications.notify({
      userId: payout.ownerId,
      template: T.PayoutBlocked,
      link: { type: 'PAYOUT', id: payout.id },
      params: {
        amount: formatXof(payout.amount),
        action: payout.blockers.map((blocker) => BLOCKER_ACTIONS[blocker]).join(' '),
      },
    });
  }

  async payoutHeld(ownerId: string, bookingId: string, reason: string): Promise<void> {
    await this.notifications.notify({
      userId: ownerId,
      template: T.PayoutHeld,
      link: { type: 'BOOKING', id: bookingId },
      params: { reference: await this.reference(bookingId), reason },
    });
  }

  accountChanged(ownerId: string, operator: string, phoneMasked: string): Promise<void> {
    return this.notifications.notify({
      userId: ownerId,
      template: T.PayoutAccountChanged,
      params: { operator, phone: phoneMasked },
    });
  }

  private recipient(payout: Payout) {
    return {
      amount: formatXof(payout.amount),
      operator: payout.operator ?? '',
      phone: payout.recipientPhoneMasked ?? '',
    };
  }

  private async reference(bookingId: string): Promise<string> {
    return (await this.bookings.findOneBy({ id: bookingId }))?.reference ?? '';
  }
}
