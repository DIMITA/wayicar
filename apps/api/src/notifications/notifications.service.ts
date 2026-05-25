import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import { db, deviceTokens, notifLog, users } from '@carpool/db';
import { FcmService } from './fcm.service';
import { WhatsappService } from './whatsapp.service';
import { SmsService } from './sms.service';
import { templates } from './templates';
import { NotificationsGateway } from './notifications.gateway';

export type NotifEvent =
  | { type: 'otp'; phone: string; code: string; locale: 'fr' | 'en' }
  | { type: 'kyc_submitted_agent'; kycId: string; userPhone: string; city: string | null }
  | { type: 'kyc_approved'; userId: string }
  | { type: 'kyc_rejected'; userId: string; reason: string }
  | { type: 'welcome'; userId: string }
  | { type: 'vehicle_submitted_agent'; vehicleSummary: string; hostName: string; vehicleId: string }
  | { type: 'vehicle_approved'; vehicleSummary: string; userId: string; locale: 'fr' | 'en' }
  | { type: 'vehicle_rejected'; vehicleSummary: string; reason: string; userId: string; locale: 'fr' | 'en' };

@Injectable()
export class NotificationsService {
  private readonly log = new Logger(NotificationsService.name);

  constructor(
    private readonly fcm: FcmService,
    private readonly whatsapp: WhatsappService,
    private readonly sms: SmsService,
    private readonly config: ConfigService,
    private readonly gateway: NotificationsGateway,
  ) {}

  async dispatch(event: NotifEvent): Promise<void> {
    try {
      switch (event.type) {
        case 'otp':
          await this.dispatchOtp(event.phone, event.locale, event.code);
          break;
        case 'kyc_submitted_agent':
          await this.dispatchKycToAgents(event);
          break;
        case 'kyc_approved': {
          const [user] = await db.select().from(users).where(eq(users.id, event.userId)).limit(1);
          if (!user) break;
          const payload = templates.kycApproved(user.locale as 'fr' | 'en');
          await this.dispatchUserPush(event.userId, 'kyc_approved', payload);
          break;
        }
        case 'kyc_rejected': {
          const [user] = await db.select().from(users).where(eq(users.id, event.userId)).limit(1);
          if (!user) break;
          const payload = templates.kycRejected(user.locale as 'fr' | 'en', event.reason);
          await this.dispatchUserPush(event.userId, 'kyc_rejected', payload);
          break;
        }
        case 'welcome':
          await this.dispatchUserWhatsapp(event.userId, 'welcome');
          break;
        case 'vehicle_submitted_agent':
          await this.dispatchVehicleToAgents(event);
          break;
        case 'vehicle_approved': {
          this.gateway.emitToUser(event.userId, 'vehicle.statusChanged', {
            status: 'approved',
            summary: event.vehicleSummary,
          });
          const payload = templates.vehicleApproved(event.locale, event.vehicleSummary);
          await this.dispatchUserPush(event.userId, 'vehicle_approved', payload);
          break;
        }
        case 'vehicle_rejected': {
          this.gateway.emitToUser(event.userId, 'vehicle.statusChanged', {
            status: 'rejected',
            summary: event.vehicleSummary,
            rejectReason: event.reason,
          });
          const payload = templates.vehicleRejected(event.locale, event.vehicleSummary, event.reason);
          await this.dispatchUserPush(event.userId, 'vehicle_rejected', payload);
          break;
        }
      }
    } catch (e: any) {
      this.log.error(`dispatch failed: ${e.message}`);
    }
  }

  private async logSend(
    userId: string | null, eventType: string, channel: string,
    status: string, providerMsgid?: string, error?: string, attemptN = 1,
  ) {
    await db.insert(notifLog).values({
      userId, waitlistId: null, eventType, channel, status, providerMsgid, error, attemptN,
    });
  }

  private async dispatchOtp(phone: string, locale: 'fr' | 'en', code: string) {
    const body = templates.otp(locale, code);
    try {
      const sid = await this.sms.send(phone, body);
      await this.logSend(null, 'otp', 'sms', 'sent', sid);
    } catch (e: any) {
      await this.logSend(null, 'otp', 'sms', 'failed', undefined, e.message);
      throw e;
    }
  }

  private async dispatchKycToAgents(event: Extract<NotifEvent, { type: 'kyc_submitted_agent' }>) {
    const numbers = (this.config.get<string>('KYC_AGENT_WHATSAPP_NUMBERS') || '')
      .split(',').map((s) => s.trim()).filter(Boolean);
    const body = templates.kycSubmittedToAgent(event.userPhone, event.city, event.kycId);
    for (const number of numbers) {
      try {
        const sid = await this.whatsapp.send(number, body);
        await this.logSend(null, 'kyc_submitted_agent', 'whatsapp', 'sent', sid);
      } catch (e: any) {
        await this.logSend(null, 'kyc_submitted_agent', 'whatsapp', 'failed', undefined, e.message);
      }
    }
  }

  private async dispatchUserPush(
    userId: string,
    eventType: string,
    payload: { title: string; body: string },
  ): Promise<void> {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return;

    const tokens = await db.select().from(deviceTokens).where(eq(deviceTokens.userId, userId));

    let pushOk = false;
    let attempt = 1;
    for (const t of tokens) {
      try {
        const sid = await this.fcm.sendToToken(t.fcmToken, { ...payload, data: { type: eventType } });
        await this.logSend(userId, eventType, 'fcm', 'sent', sid, undefined, attempt);
        pushOk = true;
      } catch (e: any) {
        await this.logSend(userId, eventType, 'fcm', 'failed', undefined, e.message, attempt);
        if (e.code === 'messaging/registration-token-not-registered') {
          await db.delete(deviceTokens).where(eq(deviceTokens.fcmToken, t.fcmToken));
        }
      }
      attempt++;
    }

    if (!pushOk) {
      // fallback WhatsApp
      try {
        const sid = await this.whatsapp.send(user.phone, `${payload.title}\n\n${payload.body}`);
        await this.logSend(userId, eventType, 'whatsapp', 'sent', sid, undefined, attempt);
      } catch (e: any) {
        await this.logSend(userId, eventType, 'whatsapp', 'failed', undefined, e.message, attempt);
        attempt++;
        try {
          const sid = await this.sms.send(user.phone, `${payload.title}: ${payload.body}`);
          await this.logSend(userId, eventType, 'sms', 'sent', sid, undefined, attempt);
        } catch (e2: any) {
          await this.logSend(userId, eventType, 'sms', 'failed', undefined, e2.message, attempt);
        }
      }
    }
  }

  private async dispatchUserWhatsapp(userId: string, eventType: 'welcome') {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return;
    const body = templates.welcome(user.locale as 'fr' | 'en', user.firstName);
    try {
      const sid = await this.whatsapp.send(user.phone, body);
      await this.logSend(userId, eventType, 'whatsapp', 'sent', sid);
    } catch (e: any) {
      await this.logSend(userId, eventType, 'whatsapp', 'failed', undefined, e.message);
      try {
        const sid = await this.sms.send(user.phone, body);
        await this.logSend(userId, eventType, 'sms', 'sent', sid, undefined, 2);
      } catch (e2: any) {
        await this.logSend(userId, eventType, 'sms', 'failed', undefined, e2.message, 2);
      }
    }
  }

  private async dispatchVehicleToAgents(event: Extract<NotifEvent, { type: 'vehicle_submitted_agent' }>) {
    const numbers = (this.config.get<string>('KYC_AGENT_WHATSAPP_NUMBERS') || '')
      .split(',').map((s) => s.trim()).filter(Boolean);
    const body = templates.vehicleSubmittedToAgent(event.vehicleSummary, event.hostName, event.vehicleId);
    for (const number of numbers) {
      try {
        const sid = await this.whatsapp.send(number, body);
        await this.logSend(null, 'vehicle_submitted_agent', 'whatsapp', 'sent', sid);
      } catch (e: any) {
        await this.logSend(null, 'vehicle_submitted_agent', 'whatsapp', 'failed', undefined, e.message);
      }
    }
  }
}
