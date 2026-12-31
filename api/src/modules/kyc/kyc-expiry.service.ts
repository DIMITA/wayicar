import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, LessThanOrEqual, Repository } from 'typeorm';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { SettingsService } from '../../settings/settings.service';
import { KycStatus } from './domain/kyc-status';
import { KycFile } from './entities/kyc-file.entity';
import { isoDate, KycFileStore } from './kyc-file.store';
import { KycNotifier } from './kyc-notifier';

const DAY_MS = 86_400_000;

/**
 * Expiration des dossiers validés et relance avant expiration (MFC-02G §5).
 * Appliquée à la lecture (statut toujours juste) et par le balayage régulier.
 */
@Injectable()
export class KycExpiryService implements OnModuleInit {
  constructor(
    @InjectRepository(KycFile) private readonly files: Repository<KycFile>,
    private readonly store: KycFileStore,
    private readonly notifier: KycNotifier,
    private readonly settings: SettingsService,
    private readonly tasks: PeriodicTasks,
  ) {}

  onModuleInit(): void {
    this.tasks.register({ name: 'Dossiers KYC', run: () => this.runMaintenance() });
  }

  async refresh(file: KycFile, now = new Date()): Promise<KycFile> {
    const dossier = this.store.dossierOf(file);
    const transition = dossier.expireIfDue(isoDate(now));
    if (!transition) return file;
    const updated = await this.store.commit({
      file,
      dossier,
      transitions: [{ ...transition, actorId: null, reason: 'DOCUMENT_EXPIRED' }],
    });
    await this.notifier.statusChanged(file.userId, transition);
    return updated;
  }

  async runMaintenance(now = new Date()): Promise<{ expired: number; reminded: number }> {
    const today = isoDate(now);
    const due = await this.files.findBy({ status: KycStatus.Verified, expiresOn: LessThan(today) });
    for (const file of due) await this.refresh(file, now);

    const reminderDays = this.settings.get('kyc.expiryReminderDays');
    const horizon = isoDate(new Date(now.getTime() + reminderDays * DAY_MS));
    const upcoming = await this.files.findBy({
      status: KycStatus.Verified,
      expiresOn: LessThanOrEqual(horizon),
      expiryReminderSentAt: IsNull(),
    });
    let reminded = 0;
    for (const file of upcoming) {
      if (!this.store.dossierOf(file).needsExpiryReminder(today, reminderDays)) continue;
      const claimed = await this.files.update(
        { id: file.id, expiryReminderSentAt: IsNull() },
        { expiryReminderSentAt: now },
      );
      if (claimed.affected !== 1) continue;
      await this.notifier.expiryReminder(file.userId, file.expiresOn!);
      reminded += 1;
    }
    return { expired: due.length, reminded };
  }
}
