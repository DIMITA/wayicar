import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { SettingsService } from '../../settings/settings.service';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { SecurityEventType } from '../security-events/security-event.entity';
import { RetentionRun } from './entities/retention-run.entity';

const YEAR_MS = 365.25 * 24 * 3_600_000;
/** Par règle et par balayage : la purge ne bloque jamais les autres travaux de fond. */
const BATCH = 100;
export const ERASED_MESSAGE = 'Message effacé (fin de conservation)';

type RetentionKey =
  | 'retention.messageYears'
  | 'retention.reviewYears'
  | 'retention.kycYears'
  | 'inspections.retentionYears';

const HELD = `SELECT "objectId" FROM evidence_holds WHERE "liftedAt" IS NULL`;

/**
 * Réservations closes avant $1, sans gel de preuves (réservation, véhicule, personnes) ni litige
 * encore conservé.
 */
const CLOSED_BOOKING = `
  b.status IN ('COMPLETED', 'CANCELLED', 'REFUSED', 'EXPIRED')
  AND GREATEST(b."endAt", b."checkedOutAt") < $1
  AND NOT ARRAY[b.id, b."vehicleId", b."renterId", b."ownerId"] && ARRAY(${HELD})
  AND NOT EXISTS (SELECT 1 FROM disputes d
                   WHERE d."bookingId" = b.id AND d."archiveStatus" <> 'ANONYMIZED')`;

/** Purge automatique des données anciennes (D-106). Les durées viennent des réglages. */
@Injectable()
export class DataRetentionService implements OnModuleInit {
  constructor(
    @InjectRepository(RetentionRun) private readonly history: Repository<RetentionRun>,
    private readonly files: PrivateFileStorage,
    private readonly settings: SettingsService,
    private readonly tasks: PeriodicTasks,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.tasks.register({ name: 'Purge des données anciennes', run: () => this.runDue() });
  }

  runs(): Promise<RetentionRun[]> {
    return this.history.find({ order: { ranAt: 'DESC' }, take: 200 });
  }

  async runDue(): Promise<void> {
    const erased = {
      messages: await this.eraseMessages(this.before('retention.messageYears')),
      inspections: await this.eraseInspections(this.before('inspections.retentionYears')),
      reviews: await this.eraseReviews(this.before('retention.reviewYears')),
      identities: await this.eraseIdentities(this.before('retention.kycYears')),
    };
    if (Object.values(erased).some(Boolean)) await this.history.save(erased);
  }

  private before(key: RetentionKey): Date {
    return new Date(this.clock.now().getTime() - this.settings.get(key) * YEAR_MS);
  }

  private async eraseMessages(limit: Date): Promise<number> {
    const bookings = await this.ids(
      `SELECT b.id FROM bookings b
        WHERE ${CLOSED_BOOKING}
          AND (b."renterMessage" IS NOT NULL OR b."ownerMessage" IS NOT NULL
               OR EXISTS (SELECT 1 FROM booking_messages m
                           WHERE m."bookingId" = b.id AND m.body IS DISTINCT FROM '${ERASED_MESSAGE}'))
          AND NOT EXISTS (SELECT 1 FROM message_reports r
                            JOIN booking_messages m ON m.id = r."messageId"
                           WHERE m."bookingId" = b.id AND r.status = 'PENDING')`,
      limit,
    );
    for (const id of bookings) {
      await this.erase(
        `SELECT "storageKey" AS key FROM booking_messages WHERE "bookingId" = $1`,
        id,
        async (manager) => {
          await manager.query(
            `UPDATE booking_messages
                SET body = $2, "storageKey" = NULL, mime = NULL, bytes = NULL, sha256 = NULL,
                    "durationMs" = NULL
              WHERE "bookingId" = $1`,
            [id, ERASED_MESSAGE],
          );
          await manager.query(
            `DELETE FROM message_translations
              WHERE "messageId" IN (SELECT id FROM booking_messages WHERE "bookingId" = $1)`,
            [id],
          );
          await manager.query(
            `UPDATE bookings SET "renterMessage" = NULL, "ownerMessage" = NULL WHERE id = $1`,
            [id],
          );
        },
      );
    }
    return bookings.length;
  }

  /** Relevés, dommages et montants restent ; photos, positions et textes libres partent. */
  private async eraseInspections(limit: Date): Promise<number> {
    const bookings = await this.ids(
      `SELECT b.id FROM bookings b
        WHERE ${CLOSED_BOOKING}
          AND EXISTS (SELECT 1 FROM inspections i
                       WHERE i."bookingId" = b.id AND i."purgedAt" IS NULL)`,
      limit,
    );
    for (const id of bookings) {
      await this.erase(
        `SELECT "storageKey" AS key FROM inspection_media WHERE "bookingId" = $1`,
        id,
        async (manager) => {
          await manager.query(`DELETE FROM inspection_media WHERE "bookingId" = $1`, [id]);
          await manager.query(
            `UPDATE inspection_damages SET description = '', "mediaIds" = '{}'
              WHERE "bookingId" = $1`,
            [id],
          );
          await manager.query(
            `UPDATE inspection_reports SET "contestReason" = NULL WHERE "bookingId" = $1`,
            [id],
          );
          // L'empreinte portait sur les photos : elle ne peut plus être vérifiée.
          await manager.query(
            `UPDATE inspections
                SET notes = '{}', "contentSha256" = NULL, "purgedAt" = $2,
                    signatures = COALESCE(
                      (SELECT jsonb_agg(s || '{"latitude":null,"longitude":null}'::jsonb)
                         FROM jsonb_array_elements(signatures) s), '[]')
              WHERE "bookingId" = $1`,
            [id, this.clock.now()],
          );
        },
      );
    }
    return bookings.length;
  }

  private async eraseReviews(limit: Date): Promise<number> {
    const [, erased] = await this.history.manager.query<[unknown, number]>(
      `UPDATE reviews SET comment = NULL, response = NULL
        WHERE id IN (
          SELECT r.id FROM reviews r
           WHERE COALESCE(r."submittedAt", r.deadline) < $1
             AND (r.comment IS NOT NULL OR r.response IS NOT NULL)
             AND NOT ARRAY[r."authorId", r."subjectId", r."bookingId"] && ARRAY(${HELD})
             AND NOT EXISTS (SELECT 1 FROM review_cases c
                              WHERE c."reviewId" = r.id AND c.status <> 'CLOSED')
           LIMIT ${BATCH})`,
      [limit],
    );
    return erased;
  }

  private async eraseIdentities(limit: Date): Promise<number> {
    const users = await this.ids(
      `SELECT u.id FROM users u
        WHERE u.status = 'DELETED' AND u.id NOT IN (${HELD})
          AND EXISTS (SELECT 1 FROM kyc_documents k WHERE k."userId" = u.id)
          AND EXISTS (SELECT 1 FROM security_events e
                       WHERE e."userId" = u.id AND e.type = '${SecurityEventType.AccountDeleted}'
                         AND e."occurredAt" < $1)`,
      limit,
    );
    for (const id of users) {
      await this.erase(
        `SELECT unnest(ARRAY["frontKey", "backKey"]) AS key FROM kyc_documents WHERE "userId" = $1`,
        id,
        (manager) => manager.query(`DELETE FROM kyc_documents WHERE "userId" = $1`, [id]),
      );
    }
    return users.length;
  }

  /** Fichiers d'abord : un arrêt au milieu laisse la ligne, reprise au balayage suivant. */
  private async erase(
    keysSql: string,
    id: string,
    apply: (manager: EntityManager) => Promise<unknown>,
  ): Promise<void> {
    const rows = await this.history.manager.query<{ key: string | null }[]>(keysSql, [id]);
    for (const { key } of rows) if (key) await this.files.remove(key);
    await this.history.manager.transaction(apply);
  }

  private async ids(sql: string, limit: Date): Promise<string[]> {
    const rows = await this.history.manager.query<{ id: string }[]>(`${sql} LIMIT ${BATCH}`, [
      limit,
    ]);
    return rows.map(({ id }) => id);
  }
}
