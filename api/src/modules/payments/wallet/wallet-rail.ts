import { Injectable } from '@nestjs/common';
import { ObservedTransaction, ProviderStatus } from '../domain/charge-status';
import { assertUsable, WalletMovement, WalletStatus } from '../domain/wallet';
import { applyPaymentRule } from '../payments.errors';
import { PaymentProvider, ProviderOperation } from '../providers/payment-provider';
import { CompanyRail } from '../company/company-rail';
import { WalletCreditsService } from './wallet-credits.service';
import { WalletNotifier } from './wallet-notifier';
import { WalletMove, WalletStore } from './wallet-store';

export const WALLET_OPERATOR = 'WALLET';
export const WALLET_PROVIDER = 'wallet';
const PREFIX = 'WL-';

interface RailOrder {
  id: string;
  userId: string;
  amount: number;
  bookingId?: string | null;
}

const MOVEMENTS: Record<ProviderOperation, WalletMovement> = {
  [ProviderOperation.Charge]: WalletMovement.Payment,
  [ProviderOperation.Refund]: WalletMovement.Refund,
  [ProviderOperation.Payout]: WalletMovement.Payout,
};

const referenceOf = (operation: ProviderOperation, id: string) => `${PREFIX}${operation}-${id}`;

/**
 * Le wallet comme moyen de paiement : mêmes étapes qu'un prestataire externe (référence, puis
 * vérification), mais l'opération est une écriture du journal, donc immédiate.
 */
@Injectable()
export class WalletRail {
  constructor(
    private readonly store: WalletStore,
    private readonly credits: WalletCreditsService,
    private readonly notifier: WalletNotifier,
  ) {}

  chargeReference = (transactionId: string) => referenceOf(ProviderOperation.Charge, transactionId);

  handles = (reference: string) => reference.startsWith(PREFIX);

  async charge(order: RailOrder): Promise<string> {
    return this.execute(ProviderOperation.Charge, { ...order, amount: -order.amount }, (s, b) =>
      assertUsable(s, b, order.amount),
    );
  }

  /** L'argent dû arrive même sur un wallet suspendu : seuls les débits sont bloqués. */
  refund(order: RailOrder): Promise<string> {
    return this.execute(ProviderOperation.Refund, order);
  }

  payout(order: RailOrder): Promise<string> {
    return this.execute(ProviderOperation.Payout, order);
  }

  async fetch(reference: string): Promise<ObservedTransaction> {
    const moved = await this.store.movedAmount(reference);
    return {
      status: moved === null ? ProviderStatus.Pending : ProviderStatus.Succeeded,
      amount: Math.abs(moved ?? 0),
      currency: 'XOF',
    };
  }

  /** Destination choisie par l'utilisateur, ignorée si son wallet n'est plus actif. */
  async isChosenFor(userId: string, choice: 'refundToWallet' | 'payoutToWallet') {
    const wallet = await this.store.open(userId);
    return wallet.status === WalletStatus.Active && wallet[choice];
  }

  private async execute(
    operation: ProviderOperation,
    order: RailOrder,
    guard?: WalletMove['guard'],
  ): Promise<string> {
    const reference = referenceOf(operation, order.id);
    const move: WalletMove = {
      key: reference,
      userId: order.userId,
      movement: MOVEMENTS[operation],
      amount: order.amount,
      sourceId: order.id,
      bookingId: order.bookingId,
      guard: guard && ((status, balance) => applyPaymentRule(() => guard(status, balance))),
    };
    const moved = await this.store.manager.transaction(async (manager) => {
      const done = await this.store.move(manager, move);
      if (done && operation === ProviderOperation.Refund) {
        await this.credits.extendReturned(manager, move.userId);
      }
      return done;
    });
    if (moved) await this.notifier.moved(move);
    return reference;
  }
}

/** Vérification d'une opération là où elle a eu lieu : wallet ou prestataire externe. */
@Injectable()
export class PaymentVerifier {
  constructor(
    private readonly provider: PaymentProvider,
    private readonly wallet: WalletRail,
    private readonly company: CompanyRail,
  ) {}

  fetch(operation: ProviderOperation, reference: string): Promise<ObservedTransaction> {
    if (this.company.handles(reference)) return this.company.fetch(reference);
    return this.wallet.handles(reference)
      ? this.wallet.fetch(reference)
      : this.provider.fetch(operation, reference);
  }
}
