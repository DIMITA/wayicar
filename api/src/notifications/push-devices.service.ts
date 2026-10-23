import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Clock } from '../common/clock/clock';
import { SettingsService } from '../settings/settings.service';
import { DevicePlatform, PushDevice } from './entities/push-device.entity';
import { deviceNotFound } from './notifications.errors';

/** Appareils qui reçoivent les push. Un jeton déjà connu change de compte avec l'appareil. */
@Injectable()
export class PushDevicesService {
  constructor(
    @InjectRepository(PushDevice) private readonly devices: Repository<PushDevice>,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async register(userId: string, token: string, platform: DevicePlatform) {
    const now = this.clock.now();
    const existing = await this.devices.findOneBy({ token });
    const device = existing
      ? await this.devices.save({ ...existing, userId, platform, lastSeenAt: now })
      : await this.devices.save(
          this.devices.create({ userId, token, platform, createdAt: now, lastSeenAt: now }),
        );
    await this.keepNewest(userId);
    return { id: device.id, platform: device.platform, createdAt: device.createdAt };
  }

  async remove(userId: string, id: string): Promise<void> {
    const result = await this.devices.delete({ id, userId });
    if (!result.affected) throw deviceNotFound();
  }

  tokensOf(userId: string): Promise<PushDevice[]> {
    return this.devices.find({ where: { userId }, order: { lastSeenAt: 'DESC' } });
  }

  async hasDevice(userId: string): Promise<boolean> {
    return (await this.devices.countBy({ userId })) > 0;
  }

  /** Jetons refusés par le fournisseur (MFC-09C §8 « Token Push expiré »). */
  async forget(tokens: string[]): Promise<void> {
    if (tokens.length > 0) await this.devices.delete({ token: In(tokens) });
  }

  /** Dépassement : au-delà du maximum, les appareils les plus anciens ne reçoivent plus rien. */
  private async keepNewest(userId: string): Promise<void> {
    const devices = await this.tokensOf(userId);
    const stale = devices.slice(this.settings.get('notifications.maxDevicesPerUser'));
    if (stale.length > 0) await this.devices.delete({ id: In(stale.map((device) => device.id)) });
  }
}
