import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { hkdfSync } from 'node:crypto';
import { Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { DomainError } from '../../common/errors/domain-error';
import { maskPhone } from '../../common/masking/mask';
import { SettingsService } from '../../settings/settings.service';
import {
  decryptFile,
  encryptFile,
  parseEncryptionKey,
} from '../../storage/private-file-encryption';
import { OtpChannel, OtpPurpose } from '../otp/entities/otp-code.entity';
import { OtpService } from '../otp/otp.service';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { User } from '../users/entities/user.entity';
import { methodOf, Payer, payerFingerprint, resolvePayer } from './domain/payer';
import { PayoutAccount } from './entities/payout-account.entity';
import { recipientOperators } from './payment-operators';
import { PaymentNotifier } from './payment-notifier';
import {
  applyPaymentRule,
  payoutAccountCodeRequired,
  payoutAccountNotFound,
  payoutAccountPhoneUnverified,
} from './payments.errors';

export interface PayoutAccountTarget {
  operator: string;
  phone: string;
}

export interface PayoutAccountInput extends PayoutAccountTarget {
  holderName: string;
  /** Code SMS reçu pour ces coordonnées (ré-authentification). */
  code?: string;
}

export const toPayoutAccountView = (account: PayoutAccount) => ({
  method: account.method,
  operator: account.operator,
  phoneMasked: account.phoneMasked,
  holderName: account.holderName,
  updatedAt: account.updatedAt,
});

/**
 * Coordonnées de versement, Mobile Money ou IBAN (WF-05, MFC-06E §4 et §9). Le numéro est chiffré au repos avec
 * une clé dérivée de PRIVATE_STORAGE_KEY, comme les pièces KYC, et n'est jamais renvoyé en clair.
 * Changer les coordonnées exige un code SMS envoyé au numéro vérifié du compte et lié aux
 * coordonnées demandées : une session volée ne suffit pas à détourner les versements.
 */
@Injectable()
export class PayoutAccountsService {
  private readonly key: Buffer;

  constructor(
    @InjectRepository(PayoutAccount) private readonly accounts: Repository<PayoutAccount>,
    private readonly settings: SettingsService,
    private readonly securityEvents: SecurityEventsService,
    private readonly notifier: PaymentNotifier,
    private readonly otp: OtpService,
    @InjectRepository(User) private readonly users: Repository<User>,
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

  /** Envoie le code au numéro vérifié du compte, jamais au numéro de versement saisi. */
  async requestCode(ownerId: string, target: PayoutAccountTarget) {
    const payer = this.resolve(target);
    const phone = await this.verifiedPhoneOf(ownerId);
    const { expiresInSeconds } = await this.otp.issue({
      destination: phone,
      purpose: OtpPurpose.PayoutAccountChange,
      channel: OtpChannel.Sms,
      userId: ownerId,
      subject: payerFingerprint(payer),
    });
    return { expiresInSeconds, phoneMasked: maskPhone(phone) };
  }

  async save(
    ownerId: string,
    input: PayoutAccountInput,
    client: ClientContext,
  ): Promise<PayoutAccount> {
    const payer = this.resolve(input);
    await this.verifyCode(ownerId, payer, input.code, client);
    const phoneMasked = maskPhone(payer.phone);
    await this.accounts.save(
      this.accounts.create({
        ownerId,
        method: methodOf(payer.operator),
        operator: payer.operator,
        phoneEncrypted: encryptFile(Buffer.from(payer.phone, 'utf8'), this.key).toString('base64'),
        phoneMasked,
        holderName: input.holderName.trim(),
      }),
    );
    await this.securityEvents.record({
      type: SecurityEventType.PayoutAccountChanged,
      userId: ownerId,
      client,
      metadata: { operator: payer.operator, phoneMasked },
    });
    await this.notifier.accountChanged(ownerId, payer.operator, phoneMasked);
    return this.get(ownerId);
  }

  /** Destinataire du versement, déchiffré au moment de l'envoi au prestataire seulement. */
  recipient(account: PayoutAccount): Payer {
    const phone = decryptFile(Buffer.from(account.phoneEncrypted, 'base64'), this.key);
    return {
      operator: account.operator,
      phone: phone.toString('utf8'),
      holderName: account.holderName,
    };
  }

  private resolve(target: PayoutAccountTarget): Payer {
    return applyPaymentRule(() =>
      resolvePayer({ operator: target.operator, phone: target.phone }, null, {
        operators: recipientOperators(this.settings),
        countries: this.settings.get('auth.allowedPhoneCountries'),
      }),
    );
  }

  /** Échec journalisé : un code absent ou faux peut signaler une session détournée. */
  private async verifyCode(
    ownerId: string,
    payer: Payer,
    code: string | undefined,
    client: ClientContext,
  ): Promise<void> {
    try {
      if (!code) throw payoutAccountCodeRequired();
      await this.otp.verify({
        destination: await this.verifiedPhoneOf(ownerId),
        purpose: OtpPurpose.PayoutAccountChange,
        code,
        subject: payerFingerprint(payer),
      });
    } catch (error) {
      await this.securityEvents.record({
        type: SecurityEventType.PayoutAccountChangeFailed,
        userId: ownerId,
        client,
        result: 'FAILURE',
        metadata: {
          reason: error instanceof DomainError ? error.code : 'OTP_ERROR',
          operator: payer.operator,
          phoneMasked: maskPhone(payer.phone),
        },
      });
      throw error;
    }
  }

  private async verifiedPhoneOf(userId: string): Promise<string> {
    const user = await this.users.findOneBy({ id: userId });
    if (!user?.phone || !user.phoneVerifiedAt) throw payoutAccountPhoneUnverified();
    return user.phone;
  }
}
