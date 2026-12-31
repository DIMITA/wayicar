import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { hkdfSync } from 'node:crypto';
import { In, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { maskPhone } from '../../common/masking/mask';
import {
  decryptFile,
  encryptFile,
  parseEncryptionKey,
} from '../../storage/private-file-encryption';
import { isUniqueViolation } from '../vehicles/vehicles.errors';
import { ObservedTransaction, ProviderStatus } from './domain/charge-status';
import { ManualTransfer, ManualTransferStatus } from './entities/manual-transfer.entity';
import {
  manualTransferNotFound,
  manualTransferReferenceUsed,
  manualTransferSamePerson,
  manualTransferStateInvalid,
} from './payments.errors';
import {
  MANUAL_PREFIX,
  ManualTransferDesk,
  ManualTransferOrder,
} from './providers/manual-transfer-desk';
import { providerReferenceUnknown } from './providers/payment-provider';

const S = ManualTransferStatus;
const OBSERVED: Record<ManualTransferStatus, ProviderStatus> = {
  [S.Todo]: ProviderStatus.Pending,
  [S.Declared]: ProviderStatus.Pending,
  [S.Confirmed]: ProviderStatus.Succeeded,
  [S.Failed]: ProviderStatus.Failed,
};

/**
 * File des virements manuels : un membre du staff paie dans le tableau de bord du prestataire et
 * déclare la référence, un autre vérifie et confirme. L'état de l'opération ne suit que cette file.
 */
@Injectable()
export class ManualTransfersService extends ManualTransferDesk {
  private readonly key: Buffer;

  constructor(
    @InjectRepository(ManualTransfer) private readonly transfers: Repository<ManualTransfer>,
    private readonly clock: Clock,
    config: ConfigService,
  ) {
    super();
    const masterKey = parseEncryptionKey(config.getOrThrow<string>('PRIVATE_STORAGE_KEY'));
    this.key = Buffer.from(hkdfSync('sha256', masterKey, '', 'manual-transfer-phone', 32));
  }

  async open(order: ManualTransferOrder): Promise<string> {
    await this.transfers
      .createQueryBuilder()
      .insert()
      .values({
        id: order.id,
        operation: order.operation,
        status: S.Todo,
        amount: order.amount,
        chargeReference: order.chargeReference ?? null,
        operator: order.recipient?.operator ?? null,
        holderName: order.recipient?.holderName ?? null,
        phoneEncrypted: order.recipient ? this.encrypt(order.recipient.phone) : null,
      })
      .orIgnore()
      .execute();
    return `${MANUAL_PREFIX}${order.id}`;
  }

  async observe(reference: string): Promise<ObservedTransaction> {
    const transfer = await this.transfers.findOneBy({ id: reference.slice(MANUAL_PREFIX.length) });
    if (!transfer) throw providerReferenceUnknown();
    return {
      status: OBSERVED[transfer.status],
      amount: transfer.amount,
      currency: 'XOF',
      ...(transfer.failureReason && { failureReason: transfer.failureReason }),
    };
  }

  async list(status: ManualTransferStatus | undefined, page: number, pageSize: number) {
    const [items, total] = await this.transfers.findAndCount({
      where: { status: status ?? In([S.Todo, S.Declared]) },
      order: { createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items: items.map((item) => this.toView(item)), total, page, pageSize };
  }

  /** Numéro complet : nécessaire pour payer, consultation journalisée par l'appelant. */
  async reveal(id: string) {
    const transfer = await this.get(id);
    return { ...this.toView(transfer), phone: this.phoneOf(transfer) };
  }

  async declare(id: string, actorId: string, externalReference: string) {
    try {
      return await this.move(id, [S.Todo], {
        status: S.Declared,
        externalReference,
        declaredBy: actorId,
        declaredAt: this.clock.now(),
      });
    } catch (error) {
      if (isUniqueViolation(error, 'uq_manual_transfers_external_reference')) {
        throw manualTransferReferenceUsed();
      }
      throw error;
    }
  }

  async confirm(id: string, actorId: string) {
    const transfer = await this.get(id);
    if (transfer.declaredBy === actorId) throw manualTransferSamePerson();
    return this.move(id, [S.Declared], {
      status: S.Confirmed,
      confirmedBy: actorId,
      closedAt: this.clock.now(),
    });
  }

  /** Seulement avant toute déclaration de paiement : l'argent ne doit pas partir deux fois. */
  fail(id: string, reason: string) {
    return this.move(id, [S.Todo], {
      status: S.Failed,
      failureReason: reason,
      closedAt: this.clock.now(),
    });
  }

  /** Déclaration erronée, constatée par la seconde personne : retour dans la file. */
  async reopen(id: string) {
    return this.move(id, [S.Declared], {
      status: S.Todo,
      externalReference: null,
      declaredBy: null,
      declaredAt: null,
    });
  }

  private async move(
    id: string,
    from: ManualTransferStatus[],
    changes: Partial<ManualTransfer>,
  ): Promise<ManualTransfer> {
    const moved = await this.transfers.update({ id, status: In(from) }, changes);
    const transfer = await this.get(id);
    if (moved.affected !== 1) throw manualTransferStateInvalid();
    return transfer;
  }

  private async get(id: string): Promise<ManualTransfer> {
    const transfer = await this.transfers.findOneBy({ id });
    if (!transfer) throw manualTransferNotFound();
    return transfer;
  }

  toView(transfer: ManualTransfer) {
    const phone = this.phoneOf(transfer);
    return {
      id: transfer.id,
      operation: transfer.operation,
      status: transfer.status,
      amount: transfer.amount,
      currency: 'XOF' as const,
      chargeReference: transfer.chargeReference,
      operator: transfer.operator,
      holderName: transfer.holderName,
      phoneMasked: phone ? maskPhone(phone) : null,
      externalReference: transfer.externalReference,
      failureReason: transfer.failureReason,
      declaredBy: transfer.declaredBy,
      declaredAt: transfer.declaredAt,
      confirmedBy: transfer.confirmedBy,
      closedAt: transfer.closedAt,
      createdAt: transfer.createdAt,
    };
  }

  private encrypt(phone: string): string {
    return encryptFile(Buffer.from(phone, 'utf8'), this.key).toString('base64');
  }

  private phoneOf({ phoneEncrypted }: ManualTransfer): string | null {
    if (!phoneEncrypted) return null;
    return decryptFile(Buffer.from(phoneEncrypted, 'base64'), this.key).toString('utf8');
  }
}
