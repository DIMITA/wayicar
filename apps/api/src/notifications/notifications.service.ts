import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import { db, deviceTokens, notifLog, users } from '@carpool/db';
import { FcmService } from './fcm.service';
import { WhatsappService } from './whatsapp.service';
import { SmsService } from './sms.service';
import { templates } from './templates';

export type NotifEvent =
  | { type: 'otp'; phone: string; code: string; locale: 'fr' | 'en' }
  | { type: 'kyc_submitted_agent'; kycId: string; userPhone: string; city: string | null }
  | { type: 'kyc_approved'; userId: string }
  | { type: 'kyc_rejected'; userId: string; reason: string }
  | { type: 'welcome'; userId: string };

@Injectable()
export class NotificationsService {
  private readonly log = new Logger(NotificationsService.name);

  constructor(
    private readonly fcm: FcmService,
    private readonly whatsapp: WhatsappService,
    private readonly sms: SmsService,
    private readonly config: ConfigService,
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
        case 'kyc_approved':
          await this.dispatchUserPush(event.userId, 'kyc_approved', undefined, undefined);
          break;
        case 'kyc_rejected':
          await this.dispatchUserPush(event.userId, 'kyc_rejected', undefined, event.reason);
          break;
        case 'welcome':
          await this.dispatchUserWhatsapp(event.userId, 'welcome');
          break;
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

  private async dispatchUserPush(userId: string, eventType: 'kyc_approved' | 'kyc_rejected', _unused?: any, reason?: string) {
    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!user) return;
    const locale = user.locale as 'fr' | 'en';
    const payload = eventType === 'kyc_approved'
      ? templates.kycApproved(locale)
      : templates.kycRejected(locale, reason!);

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
}
