import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, FindOptionsWhere, In, MoreThan, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { DomainError } from '../../common/errors/domain-error';
import { methodOf } from './domain/payer';
import { SettingsService } from '../../settings/settings.service';
import { ComplianceScreening } from '../compliance/compliance-screening.service';
import { Booking } from '../bookings/entities/booking.entity';
import { KycGate, KycPurpose } from '../kyc/kyc-gate';
import { ObservedTransaction, ProviderStatus } from './domain/charge-status';
import { payoutPosting, PayoutStage } from './domain/ledger';
import {
  bookingPayoutWait,
  nextPayoutAttempt,
  PayoutBlocker,
  payoutBlockers,
  PayoutItem,
  payoutItems,
  PayoutStatus,
  PayoutWait,
  reconcilePayout,
  releasePayout,
  submitPayout,
} from './domain/payout';
import { ReceiptType } from './domain/receipt';
import { RefundStatus } from './domain/refund';
import { PaymentRefund } from './entities/payment-refund.entity';
import { PayoutAccount, PayoutHold } from './entities/payout-account.entity';
import { Payout } from './entities/payout.entity';
import { PaymentAnomalies } from './payment-anomalies';
import { PaymentLedger } from './payment-ledger';
import { PaymentNotifier } from './payment-notifier';
import {
  bookingNotVisible,
  payoutHoldExists,
  payoutHoldNotFound,
  payoutNotFound,
} from './payments.errors';
import { PayoutAccountsService } from './payout-accounts.service';
import { PaymentProvider, ProviderOperation } from './providers/payment-provider';
import { ReceiptsService } from './receipts.service';
import { PaymentVerifier, WALLET_OPERATOR, WalletRail } from './wallet/wallet-rail';

const HOUR_MS = 3_600_000;
const OPEN = [PayoutStatus.Held, PayoutStatus.Ready, PayoutStatus.InProgress];
const REFUND_BLOCKING = [RefundStatus.Requested, RefundStatus.InProgress, RefundStatus.Failed];

export interface PendingEarning {
  bookingId: string;
  reference: string;
  balance: number;
  wait: PayoutWait | null;
}

interface RunPlan {
  payout: Payout | null;
  submit: boolean;
  notifyBlocked: boolean;
}

/**
 * Versements aux propriétaires (MFC-06E, WF-24) : net lu dans le journal (revenus, retenues de
 * caution, dettes nées d'un remboursement), réservations terminées depuis le délai configuré,
 * sans litige ni remboursement en cours ni retenue imposée. Un versement ouvert par propriétaire.
 */
@Injectable()
export class PayoutsService {
  private readonly logger = new Logger('PayoutsService');

  constructor(
    @InjectRepository(Payout) private readonly payouts: Repository<Payout>,
    @InjectRepository(PayoutHold) private readonly holds: Repository<PayoutHold>,
    @InjectRepository(Booking) private readonly bookings: Repository<Booking>,
    private readonly ledger: PaymentLedger,
    private readonly accounts: PayoutAccountsService,
    private readonly kyc: KycGate,
    private readonly compliance: ComplianceScreening,
    private readonly provider: PaymentProvider,
    private readonly verifier: PaymentVerifier,
    private readonly wallet: WalletRail,
    private readonly receipts: ReceiptsService,
    private readonly anomalies: PaymentAnomalies,
    private readonly notifier: PaymentNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  /** Calendrier configuré : appelé par le balayage périodique. */
  async runAll(): Promise<number> {
    const owners = new Set((await this.ledger.ownerBalances()).map((row) => row.ownerId));
    let submitted = 0;
    for (const ownerId of owners) {
      const payout = await this.runOwner(ownerId);
      if (payout?.status === PayoutStatus.InProgress) submitted += 1;
    }
    return submitted;
  }

  /** `requestedBy` : versement manuel du staff, qui relance aussi après un échec. */
  async runOwner(ownerId: string, requestedBy?: string): Promise<Payout | null> {
    const plan = await this.payouts.manager.transaction((manager) =>
      this.plan(manager, ownerId, requestedBy),
    );
    if (plan.notifyBlocked && plan.payout) await this.notifier.payoutBlocked(plan.payout);
    if (plan.submit && plan.payout) return this.submit(plan.payout.id);
    return plan.payout;
  }

  async submit(payoutId: string): Promise<Payout> {
    const payout = await this.get(payoutId);
    if (payout.status !== PayoutStatus.Ready) return payout;
    if (payout.operator === WALLET_OPERATOR) return this.creditWallet(payout);
    const account = await this.accounts.find(payout.ownerId);
    if (!account) return this.fail(payout, 'PAYOUT_ACCOUNT_MISSING');
    let status: ProviderStatus;
    let providerReference: string;
    try {
      ({ status, providerReference } = await this.provider.createPayout({
        payoutId: payout.id,
        amount: payout.amount,
        currency: 'XOF',
        recipient: this.accounts.recipient(account),
      }));
    } catch (error) {
      this.logger.warn(`Versement ${payout.id} non transmis : ${String(error)}`);
      return this.fail(payout, 'PROVIDER_UNAVAILABLE');
    }
    if (status === ProviderStatus.Failed) return this.fail(payout, 'PROVIDER_DECLINED');
    await this.payouts.update(
      { id: payout.id, status: PayoutStatus.Ready },
      {
        status: submitPayout(PayoutStatus.Ready, true),
        providerReference,
        submittedAt: this.clock.now(),
      },
    );
    return this.get(payout.id);
  }

  private async creditWallet(payout: Payout): Promise<Payout> {
    const providerReference = await this.wallet.payout({
      id: payout.id,
      userId: payout.ownerId,
      amount: payout.amount,
    });
    await this.payouts.update(
      { id: payout.id, status: PayoutStatus.Ready },
      { status: PayoutStatus.InProgress, providerReference, submittedAt: this.clock.now() },
    );
    return this.sync(payout.id);
  }

  async sync(payoutId: string): Promise<Payout> {
    const payout = await this.get(payoutId);
    if (!payout.providerReference) return payout;
    let observed: ObservedTransaction;
    try {
      observed = await this.verifier.fetch(ProviderOperation.Payout, payout.providerReference);
    } catch (error) {
      this.logger.warn(`Vérification du versement ${payout.id} impossible : ${String(error)}`);
      return payout;
    }
    const { effect, receiptNumber } = await this.payouts.manager.transaction(async (manager) => {
      const locked = await this.lock(manager, payoutId);
      const decision = reconcilePayout(locked.status, observed, locked);
      if (decision.status === locked.status) return { effect: decision.effect, receiptNumber: '' };
      await manager.update(
        Payout,
        { id: payoutId },
        {
          status: decision.status,
          completedAt: this.clock.now(),
          ...(decision.effect === 'FAILED' && {
            failureReason: (observed.failureReason ?? 'PROVIDER_DECLINED').slice(0, 100),
          }),
        },
      );
      await this.post(manager, locked, decision.effect === 'PAID' ? 'SUCCEEDED' : 'FAILED');
      if (decision.effect !== 'PAID') return { effect: decision.effect, receiptNumber: '' };
      const receipt = await this.receipts.issue(manager, {
        type: ReceiptType.PayoutStatement,
        userId: locked.ownerId,
        bookingId: null,
        sourceId: locked.id,
        amount: locked.amount,
        details: {
          bookingReference: null,
          lines: [],
          method: methodOf(locked.operator),
          operator: locked.operator,
          phoneMasked: locked.recipientPhoneMasked,
          providerReference: locked.providerReference,
          items: locked.items,
        },
      });
      return { effect: decision.effect, receiptNumber: receipt.number };
    });
    const current = await this.get(payoutId);
    if (effect === 'ANOMALY') {
      await this.anomalies.record({
        operation: ProviderOperation.Payout,
        id: payout.id,
        status: payout.status,
        observed,
        expectedAmount: payout.amount,
      });
    }
    if (effect === 'PAID') await this.notifier.payoutPaid(current, receiptNumber);
    if (effect === 'FAILED') await this.notifyFailure(current);
    return current;
  }

  inProgress(): Promise<Payout[]> {
    return this.payouts.findBy({ status: PayoutStatus.InProgress });
  }

  async get(id: string): Promise<Payout> {
    const payout = await this.payouts.findOneBy({ id });
    if (!payout) throw payoutNotFound();
    return payout;
  }

  /** Versement d'un propriétaire ; celui d'un autre répond 404. */
  async getOwned(ownerId: string, id: string): Promise<Payout> {
    const payout = await this.payouts.findOneBy({ id, ownerId });
    if (!payout) throw payoutNotFound();
    return payout;
  }

  async list(where: FindOptionsWhere<Payout>, page: number, pageSize: number) {
    const [items, total] = await this.payouts.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  /** Revenus du propriétaire : versable, en attente (et pourquoi), conditions manquantes. */
  async overview(ownerId: string) {
    const earnings = await this.pendingEarnings(this.payouts.manager, ownerId);
    const { total } = payoutItems(
      earnings.filter((earning) => earning.wait === null),
      this.settings.get('payments.minPayoutAmount'),
    );
    const open = await this.payouts.findOneBy({ ownerId, status: In(OPEN) });
    return {
      currency: 'XOF' as const,
      availableAmount: total,
      pendingAmount: earnings
        .filter((earning) => earning.wait !== null)
        .reduce((sum, earning) => sum + earning.balance, 0),
      blockers: await this.blockersOf(ownerId),
      earnings,
      openPayout: open,
    };
  }

  async hold(actorId: string, bookingId: string, reason: string): Promise<PayoutHold> {
    const booking = await this.bookings.findOneBy({ id: bookingId });
    if (!booking) throw bookingNotVisible();
    if (await this.holds.existsBy({ bookingId })) throw payoutHoldExists();
    const hold = await this.holds.save(this.holds.create({ bookingId, reason, heldBy: actorId }));
    await this.notifier.payoutHeld(booking.ownerId, bookingId, reason);
    return hold;
  }

  async release(bookingId: string): Promise<void> {
    const result = await this.holds.delete({ bookingId });
    if (!result.affected) throw payoutHoldNotFound();
  }

  private async plan(
    manager: EntityManager,
    ownerId: string,
    requestedBy?: string,
  ): Promise<RunPlan> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`payout:${ownerId}`]);
    const open = await manager.findOneBy(Payout, { ownerId, status: In(OPEN) });
    const idle = { payout: open, submit: false, notifyBlocked: false };
    if (open && open.status !== PayoutStatus.Held) {
      return { ...idle, submit: open.status === PayoutStatus.Ready };
    }
    const earnings = await this.pendingEarnings(manager, ownerId);
    const { total, items } = payoutItems(
      earnings.filter((earning) => earning.wait === null),
      this.settings.get('payments.minPayoutAmount'),
    );
    if (total === 0) return idle;
    const account = await manager.findOneBy(PayoutAccount, { ownerId });
    if (!requestedBy && (await this.mustWait(manager, ownerId, account))) {
      return idle;
    }
    const toWallet = await this.wallet.isChosenFor(ownerId, 'payoutToWallet');
    const blockers = await this.blockersOf(ownerId, account);
    if (!blockers.length) {
      const alreadyRefused = !!open?.blockers.includes(PayoutBlocker.RiskRefused);
      if (await this.compliance.refusesPayout(ownerId, total, alreadyRefused)) {
        blockers.push(PayoutBlocker.RiskRefused);
      }
    }
    if (blockers.length)
      return this.holdForBlockers(manager, ownerId, open, total, items, blockers);
    const values = {
      amount: total,
      items,
      blockers: [],
      operator: toWallet ? WALLET_OPERATOR : account!.operator,
      recipientPhoneMasked: toWallet ? null : account!.phoneMasked,
      requestedBy: requestedBy ?? null,
    };
    let payout: Payout;
    if (open) {
      const status = releasePayout(open.status);
      await manager.update(Payout, { id: open.id }, { ...values, status });
      payout = { ...open, ...values, status };
    } else {
      payout = await manager.save(
        manager.create(Payout, {
          ownerId,
          status: PayoutStatus.Ready,
          provider: this.provider.name,
          ...values,
        }),
      );
    }
    await this.post(manager, payout, 'INITIATED');
    return { payout, submit: true, notifyBlocked: false };
  }

  private async holdForBlockers(
    manager: EntityManager,
    ownerId: string,
    open: Payout | null,
    amount: number,
    items: PayoutItem[],
    blockers: PayoutBlocker[],
  ): Promise<RunPlan> {
    if (open) {
      const changed = blockers.join() !== open.blockers.join();
      await manager.update(Payout, { id: open.id }, { amount, items, blockers });
      return {
        payout: { ...open, amount, items, blockers },
        submit: false,
        notifyBlocked: changed,
      };
    }
    const payout = await manager.save(
      manager.create(Payout, {
        ownerId,
        status: PayoutStatus.Held,
        amount,
        items,
        blockers,
        provider: this.provider.name,
      }),
    );
    return { payout, submit: false, notifyBlocked: true };
  }

  /** Fréquence des versements et espacement des nouveaux essais. Un versement manuel passe outre. */
  private async mustWait(
    manager: EntityManager,
    ownerId: string,
    account: PayoutAccount | null,
  ): Promise<boolean> {
    const now = this.clock.now();
    const lastPaid = await this.lastPaid(manager, ownerId);
    const intervalMs = this.settings.get('payments.payoutIntervalHours') * HOUR_MS;
    if (lastPaid && lastPaid.getTime() + intervalMs > now.getTime()) return true;
    const { retry, at } = nextPayoutAttempt(
      await this.failuresOf(manager, ownerId, account, lastPaid),
      this.settings.get('payments.payoutRetryDelaysMinutes'),
    );
    return !retry || (at !== null && at > now);
  }

  private async lastPaid(manager: EntityManager, ownerId: string): Promise<Date | null> {
    const paid = await manager.findOne(Payout, {
      where: { ownerId, status: PayoutStatus.Paid },
      order: { completedAt: 'DESC' },
    });
    return paid?.completedAt ?? null;
  }

  /** Échecs depuis le dernier versement réussi ou le dernier changement de coordonnées. */
  private async failuresOf(
    manager: EntityManager,
    ownerId: string,
    account: PayoutAccount | null,
    lastPaid: Date | null,
  ): Promise<Date[]> {
    const since = Math.max(lastPaid?.getTime() ?? 0, account?.updatedAt.getTime() ?? 0);
    const failed = await manager.findBy(Payout, {
      ownerId,
      status: PayoutStatus.Failed,
      completedAt: MoreThan(new Date(since)),
    });
    return failed.map((payout) => payout.completedAt!);
  }

  /** Prévenu au premier échec et à l'abandon, pas à chaque nouvel essai. */
  private async notifyFailure(payout: Payout): Promise<void> {
    const { manager } = this.payouts;
    const failures = await this.failuresOf(
      manager,
      payout.ownerId,
      await this.accounts.find(payout.ownerId),
      await this.lastPaid(manager, payout.ownerId),
    );
    const { retry } = nextPayoutAttempt(
      failures,
      this.settings.get('payments.payoutRetryDelaysMinutes'),
    );
    if (failures.length <= 1 || !retry) await this.notifier.payoutFailed(payout);
  }

  private async pendingEarnings(
    manager: EntityManager,
    ownerId: string,
  ): Promise<PendingEarning[]> {
    const balances = await this.ledger.ownerBalances(ownerId, manager);
    if (!balances.length) return [];
    const ids = balances.map((row) => row.bookingId);
    const bookings = await manager.findBy(Booking, { id: In(ids) });
    const held = new Set(
      (await manager.findBy(PayoutHold, { bookingId: In(ids) })).map((h) => h.bookingId),
    );
    const refunding = new Set(
      (
        await manager.findBy(PaymentRefund, { bookingId: In(ids), status: In(REFUND_BLOCKING) })
      ).map((refund) => refund.bookingId),
    );
    const context = {
      now: this.clock.now(),
      payoutDelayHours: this.settings.get('payments.payoutDelayHours'),
    };
    return balances.map((row) => {
      const booking = bookings.find((candidate) => candidate.id === row.bookingId)!;
      return {
        bookingId: row.bookingId,
        reference: booking.reference,
        balance: row.balance,
        wait: bookingPayoutWait(booking, {
          ...context,
          openRefunds: refunding.has(row.bookingId),
          held: held.has(row.bookingId),
        }),
      };
    });
  }

  private async blockersOf(ownerId: string, account?: PayoutAccount | null) {
    const found = account === undefined ? await this.accounts.find(ownerId) : account;
    const hasAccount = !!found || (await this.wallet.isChosenFor(ownerId, 'payoutToWallet'));
    return payoutBlockers({ hasAccount, kycVerified: await this.kycVerified(ownerId) });
  }

  private async kycVerified(ownerId: string): Promise<boolean> {
    try {
      await this.kyc.assertVerified(ownerId, KycPurpose.Listing);
      return true;
    } catch (error) {
      if (error instanceof DomainError && error.code === 'KYC_REQUIRED') return false;
      throw error;
    }
  }

  private async fail(payout: Payout, reason: string): Promise<Payout> {
    const failed = await this.payouts.manager.transaction(async (manager) => {
      const claimed = await manager.update(
        Payout,
        { id: payout.id, status: In([PayoutStatus.Ready, PayoutStatus.InProgress]) },
        { status: PayoutStatus.Failed, failureReason: reason, completedAt: this.clock.now() },
      );
      if (claimed.affected !== 1) return false;
      await this.post(manager, payout, 'FAILED');
      return true;
    });
    const current = await this.get(payout.id);
    if (failed) await this.notifyFailure(current);
    return current;
  }

  private post(manager: EntityManager, payout: Payout, stage: PayoutStage) {
    return this.ledger.post(manager, {
      key: `PAYOUT:${payout.id}:${stage}`,
      type: `PAYOUT_${stage}`,
      bookingId: null,
      sourceId: payout.id,
      lockKey: `payout:${payout.ownerId}`,
      build: () => payoutPosting(stage, payout.ownerId, payout.items),
    });
  }

  private lock(manager: EntityManager, id: string): Promise<Payout> {
    return manager
      .getRepository(Payout)
      .createQueryBuilder('payout')
      .setLock('pessimistic_write')
      .where('payout.id = :id', { id })
      .getOneOrFail();
  }
}
