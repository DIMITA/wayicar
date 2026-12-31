import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, MoreThan, Not, Repository } from 'typeorm';
import { Clock } from '../../../common/clock/clock';
import { maskPhone } from '../../../common/masking/mask';
import { SettingsService } from '../../../settings/settings.service';
import { ComplianceScreening } from '../../compliance/compliance-screening.service';
import { ScreenedOperation } from '../../compliance/entities/compliance-alert.entity';
import { User } from '../../users/entities/user.entity';
import { isUniqueViolation } from '../../vehicles/vehicles.errors';
import {
  ChargeStatus,
  ObservedTransaction,
  ProviderStatus,
  reconcileCharge,
} from '../domain/charge-status';
import { methodOf, Payer, resolvePayer } from '../domain/payer';
import { ReceiptType } from '../domain/receipt';
import { assertTopUpAllowed, WalletMovement } from '../domain/wallet';
import { WalletTopUp } from '../entities/wallet.entity';
import { PaymentAnomalies } from '../payment-anomalies';
import {
  applyPaymentRule,
  paymentDeclined,
  paymentReferenceMismatch,
  topUpNotFound,
} from '../payments.errors';
import { chargeOperators } from '../payment-operators';
import { PaymentProvider, ProviderOperation } from '../providers/payment-provider';
import { ReceiptsService } from '../receipts.service';
import { WalletNotifier } from './wallet-notifier';
import { WalletStore } from './wallet-store';

const OPEN = [ChargeStatus.Initiated, ChargeStatus.Pending];

export interface TopUpRequest {
  amount: number;
  operator: string;
  phone?: string;
}

/**
 * Rechargement du wallet (MFC-06B §4). Même règle que pour une réservation : rien n'est crédité
 * avant la vérification auprès du prestataire (RG-PAY-01).
 */
@Injectable()
export class WalletTopUpsService {
  private readonly logger = new Logger('WalletTopUps');

  constructor(
    @InjectRepository(WalletTopUp) private readonly topUps: Repository<WalletTopUp>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly store: WalletStore,
    private readonly provider: PaymentProvider,
    private readonly receipts: ReceiptsService,
    private readonly anomalies: PaymentAnomalies,
    private readonly notifier: WalletNotifier,
    private readonly compliance: ComplianceScreening,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async request(userId: string, request: TopUpRequest) {
    const user = await this.users.findOneByOrFail({ id: userId });
    const payer = applyPaymentRule(() =>
      resolvePayer(request, user.phone, {
        operators: chargeOperators(this.settings),
        countries: this.settings.get('auth.allowedPhoneCountries'),
      }),
    );
    await this.compliance.screen({
      userId,
      operation: ScreenedOperation.WalletTopUp,
      amount: request.amount,
    });
    const topUp = await this.register(userId, request.amount, payer);
    let result: Awaited<ReturnType<PaymentProvider['createCharge']>>;
    try {
      result = await this.provider.createCharge({
        transactionId: topUp.id,
        amount: topUp.amount,
        currency: 'XOF',
        payer,
        description: 'Rechargement du wallet Wayicar',
        expiresAt: topUp.expiresAt,
      });
    } catch (error) {
      await this.close(topUp.id, 'PROVIDER_UNAVAILABLE');
      throw error;
    }
    if (result.status === ProviderStatus.Failed) {
      await this.close(topUp.id, 'PROVIDER_DECLINED');
      throw paymentDeclined();
    }
    await this.topUps.update(
      { id: topUp.id, status: ChargeStatus.Initiated },
      { status: ChargeStatus.Pending, providerReference: result.providerReference },
    );
    return this.view(userId, topUp.id);
  }

  async view(userId: string, id: string) {
    const topUp = await this.owned(userId, id);
    return {
      id: topUp.id,
      status: topUp.status,
      amount: topUp.amount,
      currency: topUp.currency,
      operator: topUp.operator,
      phoneMasked: topUp.phoneMasked,
      expiresAt: topUp.expiresAt,
      createdAt: topUp.createdAt,
      sdk: this.provider.checkout(),
    };
  }

  /** Retour du SDK dans l'application : la référence est vérifiée avant d'être retenue. */
  async confirm(userId: string, id: string, reference: string) {
    await this.owned(userId, id);
    await this.attach(id, reference);
    return this.view(userId, id);
  }

  async attach(id: string, reference: string): Promise<void> {
    const topUp = await this.topUps.findOneBy({ id });
    if (!topUp) throw topUpNotFound();
    if (topUp.providerReference !== reference) {
      const observed = await this.provider.fetch(ProviderOperation.Charge, reference);
      if (observed.chargeId !== id) throw paymentReferenceMismatch();
      // Essai refusé : l'utilisateur peut recommencer dans la même session.
      if (observed.status === ProviderStatus.Failed) return;
      if (!(await this.claim(id, reference)) && observed.status === ProviderStatus.Succeeded) {
        await this.recordAnomaly(topUp, observed, `${id} / ${reference}`);
      }
    }
    await this.sync(id);
  }

  async sync(id: string): Promise<void> {
    const topUp = await this.topUps.findOneBy({ id });
    if (!topUp) throw topUpNotFound();
    let observed: ObservedTransaction = {
      status: ProviderStatus.Pending,
      amount: topUp.amount,
      currency: topUp.currency,
    };
    if (topUp.providerReference) {
      try {
        observed = await this.provider.fetch(ProviderOperation.Charge, topUp.providerReference);
      } catch (error) {
        this.logger.warn(`Vérification du rechargement ${id} impossible : ${String(error)}`);
        return;
      }
    }
    const effect = await this.apply(id, observed);
    if (effect === 'PAID') {
      await this.notifier.moved({ ...topUp, movement: WalletMovement.TopUp });
    }
    if (effect === 'ANOMALY') await this.recordAnomaly(topUp, observed, id);
  }

  findByReference(providerReference: string): Promise<WalletTopUp | null> {
    return this.topUps.findOneBy({ provider: this.provider.name, providerReference });
  }

  exists(id: string): Promise<boolean> {
    return this.topUps.existsBy({ id });
  }

  /** Sessions ouvertes, et sessions échues dont le paiement a pu aboutir en retard. */
  toCheck(): Promise<WalletTopUp[]> {
    const watchMs = this.settings.get('payments.lateCaptureWatchHours') * 3_600_000;
    return this.topUps.findBy([
      { status: In(OPEN) },
      {
        status: ChargeStatus.Timeout,
        providerReference: Not(IsNull()),
        closedAt: MoreThan(new Date(this.clock.now().getTime() - watchMs)),
      },
    ]);
  }

  /** Plafond du solde vérifié sous verrou, rechargements en attente compris. */
  private register(userId: string, amount: number, payer: Payer): Promise<WalletTopUp> {
    const sessionMs = this.settings.get('wallet.topUpSessionMinutes') * 60_000;
    return this.topUps.manager.transaction(async (manager) => {
      await this.store.lock(manager, userId);
      const wallet = await this.store.open(userId, manager);
      const pending = await manager.sum(WalletTopUp, 'amount', { userId, status: In(OPEN) });
      const balance = (await this.store.balance(userId, manager)) + Number(pending ?? 0);
      applyPaymentRule(() =>
        assertTopUpAllowed(
          wallet.status,
          { amount, balance },
          {
            min: this.settings.get('wallet.minTopUpAmount'),
            max: this.settings.get('wallet.maxTopUpAmount'),
            maxBalance: this.settings.get('wallet.maxBalance'),
          },
        ),
      );
      return manager.save(
        manager.create(WalletTopUp, {
          userId,
          amount,
          status: ChargeStatus.Initiated,
          operator: payer.operator,
          phoneMasked: maskPhone(payer.phone),
          provider: this.provider.name,
          expiresAt: new Date(this.clock.now().getTime() + sessionMs),
        }),
      );
    });
  }

  private apply(id: string, observed: ObservedTransaction) {
    return this.topUps.manager.transaction(async (manager) => {
      const locked = await manager
        .getRepository(WalletTopUp)
        .createQueryBuilder('topUp')
        .setLock('pessimistic_write')
        .where('topUp.id = :id', { id })
        .getOneOrFail();
      const now = this.clock.now();
      const { status, effect } = reconcileCharge(locked.status, observed, locked, {
        expired: locked.expiresAt <= now,
      });
      if (status === locked.status) return effect;
      const providerFee = effect === 'PAID' ? (observed.fees ?? 0) : 0;
      const failureReason =
        effect === 'PAID'
          ? null
          : effect === 'TIMED_OUT'
            ? 'TIMEOUT'
            : (observed.failureReason ?? 'PROVIDER_DECLINED').slice(0, 100);
      await manager.update(
        WalletTopUp,
        { id },
        { status, closedAt: now, providerFee, failureReason },
      );
      if (effect !== 'PAID') return effect;
      await this.store.move(manager, {
        key: `WALLET_TOP_UP:${id}`,
        userId: locked.userId,
        movement: WalletMovement.TopUp,
        amount: locked.amount,
        sourceId: id,
        providerFee,
      });
      await this.receipts.issue(manager, {
        type: ReceiptType.TopUpReceipt,
        userId: locked.userId,
        bookingId: null,
        sourceId: id,
        amount: locked.amount,
        details: {
          bookingReference: null,
          lines: [],
          method: methodOf(locked.operator),
          operator: locked.operator,
          phoneMasked: locked.phoneMasked,
          providerReference: locked.providerReference,
        },
      });
      return effect;
    });
  }

  private async claim(id: string, providerReference: string): Promise<boolean> {
    try {
      const claimed = await this.topUps.update(
        { id, providerReference: IsNull() },
        { providerReference },
      );
      return claimed.affected === 1;
    } catch (error) {
      if (isUniqueViolation(error, 'uq_wallet_top_ups_provider_reference')) {
        throw paymentReferenceMismatch();
      }
      throw error;
    }
  }

  private recordAnomaly(topUp: WalletTopUp, observed: ObservedTransaction, id: string) {
    return this.anomalies.record({
      operation: ProviderOperation.Charge,
      id,
      status: topUp.status,
      observed,
      expectedAmount: topUp.amount,
    });
  }

  private async close(id: string, failureReason: string): Promise<void> {
    await this.topUps.update(
      { id, status: ChargeStatus.Initiated },
      { status: ChargeStatus.Failed, failureReason, closedAt: this.clock.now() },
    );
  }

  private async owned(userId: string, id: string): Promise<WalletTopUp> {
    const topUp = await this.topUps.findOneBy({ id, userId });
    if (!topUp) throw topUpNotFound();
    return topUp;
  }
}
