import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Twilio from 'twilio';

@Injectable()
export class WhatsappService {
  private client?: ReturnType<typeof Twilio>;

  constructor(private readonly config: ConfigService) {}

  private get c() {
    if (!this.client) {
      this.client = Twilio(
        this.config.get<string>('TWILIO_ACCOUNT_SID')!,
        this.config.get<string>('TWILIO_AUTH_TOKEN')!,
      );
    }
    return this.client;
  }

  async send(phoneE164: string, body: string): Promise<string> {
    const from = this.config.get<string>('TWILIO_WHATSAPP_FROM')!;
    const r = await this.c.messages.create({ from, to: `whatsapp:${phoneE164}`, body });
    return r.sid;
  }
}
