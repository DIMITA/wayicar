import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, timingSafeEqual } from 'node:crypto';
import { Repository } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { advanceStatus, DeliveryStatus, receiptStatusOf } from './domain/delivery';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { NotificationJournal } from './notification-journal';
import { ReceiptDto } from './notifications.dto';
import { webhookDisabled, webhookUnauthorized } from './notifications.errors';

const PROVIDER = { id: null, role: 'PROVIDER' };

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Accusés de réception des fournisseurs (MFC-09F §5) : distribué, lu, échec. */
@Injectable()
export class NotificationReceiptsService {
  constructor(
    @InjectRepository(NotificationDelivery)
    private readonly deliveries: Repository<NotificationDelivery>,
    private readonly journal: NotificationJournal,
    private readonly config: ConfigService,
    private readonly clock: Clock,
  ) {}

  authenticate(secret: string | undefined): void {
    const expected = this.config.get<string>('NOTIFICATIONS_WEBHOOK_SECRET');
    if (!expected) throw webhookDisabled();
    if (!secret || !timingSafeEqual(digest(secret), digest(expected))) throw webhookUnauthorized();
  }

  async record(receipt: ReceiptDto): Promise<{ applied: boolean }> {
    const delivery = await this.deliveries.findOneBy({
      providerMessageId: receipt.providerMessageId,
    });
    const status = receiptStatusOf(receipt.status);
    if (!delivery || !status) {
      await this.journal.record({
        type: 'RECEIPT_UNKNOWN',
        notificationId: delivery?.notificationId ?? null,
        deliveryId: delivery?.id ?? null,
        actor: PROVIDER,
        details: { ...receipt },
      });
      return { applied: false };
    }
    const next = advanceStatus(delivery.status, status);
    if (!next) return { applied: false };
    const now = this.clock.now();
    await this.deliveries.update(delivery.id, {
      status: next,
      ...(next === DeliveryStatus.Delivered ? { deliveredAt: now } : {}),
      ...(next === DeliveryStatus.Read
        ? { readAt: now, deliveredAt: delivery.deliveredAt ?? now }
        : {}),
      ...(next === DeliveryStatus.Failed
        ? { failedAt: now, lastErrorCode: receipt.code ?? 'PROVIDER_REPORTED_FAILURE' }
        : {}),
    });
    await this.journal.record({
      type:
        next === DeliveryStatus.Failed
          ? 'FAILED'
          : next === DeliveryStatus.Read
            ? 'READ'
            : 'DELIVERED',
      notificationId: delivery.notificationId,
      deliveryId: delivery.id,
      actor: PROVIDER,
      details: { code: receipt.code ?? null },
    });
    return { applied: true };
  }
}
