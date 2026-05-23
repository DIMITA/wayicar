import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as admin from 'firebase-admin';
import * as fs from 'fs';

@Injectable()
export class FcmService implements OnModuleInit {
  private app?: admin.app.App;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    if (admin.apps.length > 0) {
      this.app = admin.apps[0]!;
      return;
    }
    const json = this.config.get<string>('FIREBASE_ADMIN_SDK_JSON');
    const path = this.config.get<string>('FIREBASE_ADMIN_SDK_PATH');
    let credObject: admin.ServiceAccount;
    if (json) {
      credObject = JSON.parse(json);
    } else if (path && fs.existsSync(path)) {
      credObject = JSON.parse(fs.readFileSync(path, 'utf-8'));
    } else {
      throw new Error('No Firebase Admin SDK credentials provided');
    }
    this.app = admin.initializeApp({ credential: admin.credential.cert(credObject) });
  }

  async sendToToken(token: string, payload: { title: string; body: string; data?: Record<string, string> }): Promise<string> {
    const messaging = admin.messaging(this.app);
    return messaging.send({
      token,
      notification: { title: payload.title, body: payload.body },
      data: payload.data ?? {},
      android: { priority: 'high' },
      apns: { headers: { 'apns-priority': '10' } },
    });
  }
}
