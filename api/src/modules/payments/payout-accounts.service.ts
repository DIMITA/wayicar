import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { hkdfSync } from 'node:crypto';
import { Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { maskPhone } from '../../common/masking/mask';
import { SettingsService } from '../../settings/settings.service';
import {
  decryptFile,
  encryptFile,
  parseEncryptionKey,
} from '../../storage/private-file-encryption';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { Payer, resolvePayer } from './domain/payer';
import { PayoutAccount } from './entities/payout-account.entity';
import { PaymentNotifier } from './payment-notifier';
import { applyPaymentRule, payoutAccountNotFound } from './payments.errors';

export interface PayoutAccountInput {
  operator: string;
  phone: string;
  holderName: string;
}

export const toPayoutAccountView = (account: PayoutAccount) => ({
  method: account.method,
  operator: account.operator,
  phoneMasked: account.phoneMasked,
  holderName: account.holderName,
  updatedAt: account.updatedAt,
});

/**
 * Coordonnées de versement Mobile Money (WF-05, MFC-06E §9). Le numéro est chiffré au repos avec
 * une clé dérivée de PRIVATE_STORAGE_KEY, comme les pièces KYC, et n'est jamais renvoyé en clair.
 */
@Injectable()
export class PayoutAccountsService {
  private readonly key: Buffer;

  constructor(
    @InjectRepository(PayoutAccount) private readonly accounts: Repository<PayoutAccount>,
    private readonly settings: SettingsService,
    private readonly securityEvents: SecurityEventsService,
    private readonly notifier: PaymentNotifier,
    config: ConfigService,
  ) {
    const masterKey = parseEncryptionKey(config.getOrThrow<string>('PRIVATE_STORAGE_KEY'));
    this.key = Buffer.from(hkdfSync('sha256', masterKey, '', 'payout-account-phone', 32));
  }

  async get(ownerId: string): Promise<PayoutAccount> {
    const account = await this.accounts.findOneBy({ ownerId });
    if (!account) throw payoutAccountNotFound();
    return account;
  }

  find(ownerId: string): Promise<PayoutAccount | null> {
    return this.accounts.findOneBy({ ownerId });
  }

  async save(
    ownerId: string,
    input: PayoutAccountInput,
    client: ClientContext,
    actorId?: string,
  ): Promise<PayoutAccount> {
    const payer = applyPaymentRule(() =>
      resolvePayer({ operator: input.operator, phone: input.phone }, null, {
        operators: this.settings.get('payments.mobileMoneyOperators'),
        countries: this.settings.get('auth.allowedPhoneCountries'),
      }),
    );
    const phoneMasked = maskPhone(payer.phone);
    await this.accounts.save(
      this.accounts.create({
        ownerId,
        method: 'MOBILE_MONEY',
        operator: payer.operator,
        phoneEncrypted: encryptFile(Buffer.from(payer.phone, 'utf8'), this.key).toString('base64'),
        phoneMasked,
        holderName: input.holderName.trim(),
      }),
    );
    await this.securityEvents.record({
      type: SecurityEventType.PayoutAccountChanged,
      userId: ownerId,
      actorId,
      client,
      metadata: { operator: payer.operator, phoneMasked },
    });
    await this.notifier.accountChanged(ownerId, payer.operator, phoneMasked);
    return this.get(ownerId);
  }

  /** Destinataire du versement, déchiffré au moment de l'envoi au prestataire seulement. */
  recipient(account: PayoutAccount): Payer {
    const phone = decryptFile(Buffer.from(account.phoneEncrypted, 'base64'), this.key);
    return { operator: account.operator, phone: phone.toString('utf8') };
  }
}
