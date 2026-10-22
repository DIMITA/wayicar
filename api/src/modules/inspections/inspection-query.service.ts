import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { BookingStore } from '../bookings/booking.store';
import { BookingParty } from '../bookings/domain/booking-status';
import { UserRole } from '../users/entities/user.entity';
import { FuelLevel } from './domain/inspection-checklist';
import { contentDigest } from './domain/inspection-content';
import { MediaStatus } from './domain/inspection-media';
import { InspectionParty } from './domain/inspection-signing';
import { InspectionMedia } from './entities/inspection-media.entity';
import { Inspection, InspectionPhase } from './entities/inspection.entity';
import { Actor, InspectionJournal } from './inspection-journal';
import { InspectionStore } from './inspection.store';
import { integrityAnomaly, mediaNotFound } from './inspections.errors';
import { InspectionDetails, toInspectionView, toReportView, ViewerParty } from './inspections.view';
import { ReturnClaimService } from './return-claim.service';

interface Viewer {
  id: string;
  party: ViewerParty;
  actor: Actor;
}

/** Consultation des états des lieux, de leurs preuves et du rapport (MFC-08F), journalisée. */
@Injectable()
export class InspectionQueryService {
  private readonly logger = new Logger('Inspections');

  constructor(
    private readonly store: InspectionStore,
    private readonly bookings: BookingStore,
    private readonly claims: ReturnClaimService,
    private readonly files: PrivateFileStorage,
    private readonly journal: InspectionJournal,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async overview(user: AuthUser, bookingId: string, client: ClientContext) {
    const viewer = await this.viewerOf(user, bookingId, client);
    const [checkIn, checkOut] = await Promise.all(
      (['CHECK_IN', 'CHECK_OUT'] as const).map((phase) => this.store.find(bookingId, phase)),
    );
    const report = (await this.store.report(bookingId))
      ? await this.claims.current(bookingId)
      : null;
    for (const inspection of [checkIn, checkOut]) {
      if (inspection) await this.logView(viewer, inspection);
    }
    return {
      checkIn: checkIn ? toInspectionView(await this.details(checkIn), viewer) : null,
      checkOut: checkOut ? toInspectionView(await this.details(checkOut), viewer) : null,
      report: report ? toReportView(report, viewer) : null,
      requiredZones: this.settings.get('inspections.requiredZones'),
      accessoryCatalog: this.settings.get('inspections.accessoryCatalog'),
      fuelLevels: Object.values(FuelLevel),
    };
  }

  async one(user: AuthUser, bookingId: string, phase: InspectionPhase, client: ClientContext) {
    const viewer = await this.viewerOf(user, bookingId, client);
    const inspection = await this.store.get(bookingId, phase);
    await this.logView(viewer, inspection);
    return toInspectionView(await this.details(inspection), viewer);
  }

  async report(user: AuthUser, bookingId: string, client: ClientContext) {
    const viewer = await this.viewerOf(user, bookingId, client);
    return toReportView(await this.claims.current(bookingId), viewer);
  }

  /** Fichier d'une preuve : vérifié contre son empreinte avant d'être servi (MFC-08C §11). */
  async mediaFile(
    user: AuthUser,
    bookingId: string,
    phase: InspectionPhase,
    mediaId: string,
    client: ClientContext,
  ): Promise<{ content: Buffer; mime: string }> {
    const viewer = await this.viewerOf(user, bookingId, client);
    const inspection = await this.store.get(bookingId, phase);
    const media = await this.store.media.findOneBy({ id: mediaId, inspectionId: inspection.id });
    if (!media || (media.status === MediaStatus.Deleted && viewer.party !== null)) {
      throw mediaNotFound();
    }
    const content = await this.files.read(media.storageKey);
    if (sha256(content) !== media.sha256) {
      this.logger.error(`Empreinte altérée : média ${media.id} de la réservation ${bookingId}.`);
      throw integrityAnomaly();
    }
    await this.journal.viewed(
      {
        bookingId,
        inspectionId: inspection.id,
        type: 'MEDIA_VIEWED',
        actor: viewer.actor,
        details: { mediaId },
      },
      this.settings.get('inspections.viewLogWindowMinutes'),
    );
    return { content, mime: media.mime };
  }

  /** Contrôle d'intégrité (MFC-08F §11) : empreinte du contenu et de chaque fichier. */
  async integrity(
    user: AuthUser,
    bookingId: string,
    phase: InspectionPhase,
    client: ClientContext,
  ) {
    const viewer = await this.viewerOf(user, bookingId, client);
    const inspection = await this.store.get(bookingId, phase);
    const { media, damages } = await this.details(inspection);
    const alteredMedia: string[] = [];
    for (const item of media) {
      if (sha256(await this.files.read(item.storageKey)) !== item.sha256)
        alteredMedia.push(item.id);
    }
    const contentIntact =
      inspection.contentSha256 === null ||
      contentDigest({ ...inspection, media, damages }) === inspection.contentSha256;
    const intact = contentIntact && alteredMedia.length === 0;
    if (!intact) {
      this.logger.error(`Intégrité non vérifiée : état des lieux ${inspection.id}.`);
    }
    await this.journal.record({
      bookingId,
      inspectionId: inspection.id,
      type: 'INTEGRITY_CHECKED',
      actor: viewer.actor,
      details: { intact, alteredMedia },
    });
    return {
      intact,
      contentSha256: inspection.contentSha256,
      alteredMedia,
      checkedAt: this.clock.now(),
    };
  }

  async details(inspection: Inspection): Promise<InspectionDetails> {
    const media: InspectionMedia[] = await this.store.liveMedia(inspection.id);
    return {
      inspection,
      media,
      damages: await this.store.damagesOf(inspection.id),
      missing: this.store.missing(inspection, media),
    };
  }

  private async viewerOf(
    user: AuthUser,
    bookingId: string,
    client: ClientContext,
  ): Promise<Viewer> {
    const booking = await this.bookings.getById(bookingId);
    const { party } = this.bookings.viewerOf(booking, user);
    const viewerParty =
      party === BookingParty.Renter
        ? InspectionParty.Renter
        : party === BookingParty.Owner
          ? InspectionParty.Owner
          : null;
    const role = viewerParty ?? (user.roles.includes(UserRole.Admin) ? 'ADMIN' : 'SUPPORT');
    return { id: user.id, party: viewerParty, actor: { id: user.id, role, client } };
  }

  private logView(viewer: Viewer, inspection: Inspection): Promise<void> {
    return this.journal.viewed(
      {
        bookingId: inspection.bookingId,
        inspectionId: inspection.id,
        type: 'VIEWED',
        actor: viewer.actor,
      },
      this.settings.get('inspections.viewLogWindowMinutes'),
    );
  }
}

const sha256 = (content: Buffer) => createHash('sha256').update(content).digest('hex');
