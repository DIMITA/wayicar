import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, MoreThan, Not, Repository } from 'typeorm';
import { Clock } from '../../../common/clock/clock';
import { maskPhone } from '../../../common/masking/mask';
import { SettingsService } from '../../../settings/settings.service';
import { ComplianceScreening } from '../../compliance/compliance-screening.service';
import { ScreenedOperation } from '../../compliance/entities/compliance-alert.entity';
import { KycGate, KycPurpose } from '../../kyc/kyc-gate';
import { User } from '../../users/entities/user.entity';
import { ObservedTransaction, ProviderStatus } from '../domain/charge-status';
import { methodOf, Payer, resolvePayer } from '../domain/payer';
import { ReceiptType } from '../domain/receipt';
import { assertWithdrawable, WalletMovement, withdrawalPaidPosting } from '../domain/wallet';
import { WalletWithdrawal, WithdrawalStatus } from '../entities/wallet.entity';
import { PaymentAnomalies } from '../payment-anomalies';
import { PaymentLedger } from '../payment-ledger';
import { applyPaymentRule, walletPhoneUnverified, withdrawalNotFound } from '../payments.errors';
import { PayoutAccountsService } from '../payout-accounts.service';
import { PaymentProvider, ProviderOperation } from '../providers/payment-provider';
import { ReceiptsService } from '../receipts.service';
import { WalletNotifier } from './wallet-notifier';
import { WalletStore } from './wallet-store';

const DAY_MS = 24 * 3_600_000;
const OPEN = [WithdrawalStatus.Requested, WithdrawalStatus.InProgress];

/**
 * Retrait du wallet vers Mobile Money (MFC-06B §6) : identité vérifiée, plafond sur 24 heures, et
 * seulement vers des coordonnées déjà prouvées (compte de versement confirmé par SMS, sinon numéro
 * vérifié du compte). Une session volée ne peut pas choisir un autre numéro.
 */
@Injectable()
export class WalletWithdrawalsService {
  private readonly logger = new Logger('WalletWithdrawals');

  constructor(
    @InjectRepository(WalletWithdrawal)
    private readonly withdrawals: Repository<WalletWithdrawal>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly store: WalletStore,
    private readonly ledger: PaymentLedger,
    private readonly provider: PaymentProvider,
    private readonly accounts: PayoutAccountsService,
    private readonly kyc: KycGate,
    private readonly compliance: ComplianceScreening,
    private readonly receipts: ReceiptsService,
    private readonly anomalies: PaymentAnomalies,
    private readonly notifier: WalletNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async request(userId: string, amount: number, operator: string): Promise<WalletWithdrawal> {
    await this.kyc.assertVerified(userId, KycPurpose.Withdrawal);
    const recipient = await this.recipientOf(userId, operator);
    await this.compliance.screen({
      userId,
      operation: ScreenedOperation.WalletWithdrawal,
      amount,
    });
    const withdrawal = await this.reserve(userId, amount, recipient);
    return this.submit(withdrawal);
  }

  async list(userId: string, page: number, pageSize: number) {
    const [items, total] = await this.withdrawals.findAndCount({
      where: { userId },
      order: { requestedAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items, total, page, pageSize };
  }

  open(): Promise<WalletWithdrawal[]> {
    return this.withdrawals.findBy({ status: In(OPEN) });
  }

  findByReference(providerReference: string): Promise<WalletWithdrawal | null> {
    return this.withdrawals.findOneBy({ provider: this.provider.name, providerReference });
  }

  /** Reprise d'un retrait réservé mais pas transmis, sinon vérification auprès du prestataire. */
  async resume(withdrawal: WalletWithdrawal): Promise<void> {
    if (withdrawal.status === WithdrawalStatus.Requested) await this.submit(withdrawal);
    else await this.sync(withdrawal.id);
  }

  async sync(id: string): Promise<void> {
    const withdrawal = await this.get(id);
    if (!withdrawal.providerReference) return;
    let observed: ObservedTransaction;
    try {
      observed = await this.provider.fetch(ProviderOperation.Payout, withdrawal.providerReference);
    } catch (error) {
      this.logger.warn(`Vérification du retrait ${id} impossible : ${String(error)}`);
      return;
    }
    if (observed.status === ProviderStatus.Pending) return;
    const closed = [WithdrawalStatus.Paid, WithdrawalStatus.Failed].includes(withdrawal.status);
    const succeeded = observed.status === ProviderStatus.Succeeded;
    const contradiction = closed && succeeded !== (withdrawal.status === WithdrawalStatus.Paid);
    if (contradiction || (succeeded && observed.amount !== withdrawal.amount)) {
      await this.anomalies.record({
        operation: ProviderOperation.Payout,
        id,
        status: withdrawal.status,
        observed,
        expectedAmount: withdrawal.amount,
      });
      return;
    }
    if (succeeded) await this.settle(withdrawal);
    else await this.fail(withdrawal, observed.failureReason ?? 'PROVIDER_DECLINED');
  }

  /** Solde et plafond vérifiés, puis montant réservé, sous le même verrou. */
  private reserve(userId: string, amount: number, recipient: Payer): Promise<WalletWithdrawal> {
    const now = this.clock.now();
    return this.withdrawals.manager.transaction(async (manager) => {
      await this.store.lock(manager, userId);
      const today = await manager.sum(WalletWithdrawal, 'amount', {
        userId,
        status: Not(WithdrawalStatus.Failed),
        requestedAt: MoreThan(new Date(now.getTime() - DAY_MS)),
      });
      const withdrawnToday = Number(today ?? 0);
      const withdrawal = manager.create(WalletWithdrawal, {
        userId,
        amount,
        status: WithdrawalStatus.Requested,
        operator: recipient.operator,
        phoneMasked: maskPhone(recipient.phone),
        provider: this.provider.name,
        requestedAt: now,
      });
      const limits = {
        min: this.settings.get('wallet.minWithdrawalAmount'),
        maxPerDay: this.settings.get('wallet.maxWithdrawalPerDay'),
      };
      const wallet = await this.store.open(userId, manager);
      const balance = await this.store.withdrawable(userId, manager);
      applyPaymentRule(() =>
        assertWithdrawable(wallet.status, { amount, balance, withdrawnToday }, limits),
      );
      const saved = await manager.save(withdrawal);
      await this.store.move(manager, {
        key: `WALLET_WITHDRAWAL:${saved.id}`,
        userId,
        movement: WalletMovement.Withdrawal,
        amount: -amount,
        sourceId: saved.id,
      });
      return saved;
    });
  }

  private async submit(withdrawal: WalletWithdrawal): Promise<WalletWithdrawal> {
    try {
      const recipient = await this.recipientOf(withdrawal.userId, withdrawal.operator);
      const { status, providerReference } = await this.provider.createPayout({
        payoutId: withdrawal.id,
        amount: withdrawal.amount,
        currency: 'XOF',
        recipient,
      });
      if (status === ProviderStatus.Failed) {
        await this.fail(withdrawal, 'PROVIDER_DECLINED');
      } else {
        await this.withdrawals.update(
          { id: withdrawal.id, status: WithdrawalStatus.Requested },
          { status: WithdrawalStatus.InProgress, providerReference },
        );
      }
    } catch (error) {
      // Reste réservé : le balayage le retransmet avec le même identifiant.
      this.logger.warn(`Retrait ${withdrawal.id} non transmis : ${String(error)}`);
    }
    return this.get(withdrawal.id);
  }

  private async settle(withdrawal: WalletWithdrawal): Promise<void> {
    const settled = await this.withdrawals.manager.transaction(async (manager) => {
      if (!(await this.claim(manager, withdrawal.id, WithdrawalStatus.Paid, null))) return false;
      await this.ledger.post(manager, {
        key: `WALLET_WITHDRAWAL_PAID:${withdrawal.id}`,
        type: 'WALLET_WITHDRAWAL_PAID',
        bookingId: null,
        sourceId: withdrawal.id,
        lockKey: `wallet:${withdrawal.userId}`,
        build: () => withdrawalPaidPosting(withdrawal.userId, withdrawal.amount),
      });
      await this.receipts.issue(manager, {
        type: ReceiptType.WithdrawalReceipt,
        userId: withdrawal.userId,
        bookingId: null,
        sourceId: withdrawal.id,
        amount: withdrawal.amount,
        details: {
          bookingReference: null,
          lines: [],
          method: methodOf(withdrawal.operator),
          operator: withdrawal.operator,
          phoneMasked: withdrawal.phoneMasked,
          providerReference: withdrawal.providerReference,
        },
      });
      return true;
    });
    if (settled) await this.notifier.withdrawal(withdrawal, true);
  }

  private async fail(withdrawal: WalletWithdrawal, reason: string): Promise<void> {
    const failed = await this.withdrawals.manager.transaction(async (manager) => {
      if (!(await this.claim(manager, withdrawal.id, WithdrawalStatus.Failed, reason))) {
        return false;
      }
      return this.store.move(manager, {
        key: `WALLET_WITHDRAWAL_REVERSED:${withdrawal.id}`,
        userId: withdrawal.userId,
        movement: WalletMovement.WithdrawalReversed,
        amount: withdrawal.amount,
        sourceId: withdrawal.id,
      });
    });
    if (failed) await this.notifier.withdrawal(withdrawal, false);
  }

  private async claim(
    manager: EntityManager,
    id: string,
    status: WithdrawalStatus,
    reason: string | null,
  ): Promise<boolean> {
    const claimed = await manager.update(
      WalletWithdrawal,
      { id, status: In(OPEN) },
      { status, failureReason: reason?.slice(0, 100) ?? null, completedAt: this.clock.now() },
    );
    return claimed.affected === 1;
  }

  private async recipientOf(userId: string, operator: string): Promise<Payer> {
    const account = await this.accounts.find(userId);
    if (account) return this.accounts.recipient(account);
    const user = await this.users.findOneByOrFail({ id: userId });
    if (!user.phone || !user.phoneVerifiedAt) throw walletPhoneUnverified();
    return applyPaymentRule(() =>
      resolvePayer({ operator }, user.phone, {
        operators: this.settings.get('payments.mobileMoneyOperators'),
        countries: this.settings.get('auth.allowedPhoneCountries'),
      }),
    );
  }

  private async get(id: string): Promise<WalletWithdrawal> {
    const withdrawal = await this.withdrawals.findOneBy({ id });
    if (!withdrawal) throw withdrawalNotFound();
    return withdrawal;
  }
}
