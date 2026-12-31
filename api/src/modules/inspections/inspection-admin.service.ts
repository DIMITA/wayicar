import { Injectable } from '@nestjs/common';
import { Between, FindOptionsWhere, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { conflict } from '../../common/errors/domain-error';
import { UserRole } from '../users/entities/user.entity';
import { assertFuelLevel, assertMileage } from './domain/inspection-checklist';
import { contentDigest } from './domain/inspection-content';
import { InspectionRuleError } from './domain/inspection-rule-error';
import { MediaStatus } from './domain/inspection-media';
import { isLocked, InspectionStatus } from './domain/inspection-signing';
import { Inspection } from './entities/inspection.entity';
import { InspectionMedia } from './entities/inspection-media.entity';
import { Actor, InspectionJournal } from './inspection-journal';
import { InspectionQueryService } from './inspection-query.service';
import { InspectionStore } from './inspection.store';
import { InspectionsService } from './inspections.service';
import { AdminInspectionQueryDto, CorrectionDto, InspectionReasonDto } from './inspections.dto';
import { applyInspectionRule, inspectionNotFound, mediaNotFound } from './inspections.errors';
import { toInspectionView } from './inspections.view';

const DEFAULT_PAGE_SIZE = 20;

/**
 * Administration des états des lieux (MFC-08 §7, 08C §9, 08F §9) : recherche, correction et
 * suppression tracées après validation, restauration, validation en l'absence d'une partie.
 */
@Injectable()
export class InspectionAdminService {
  constructor(
    private readonly store: InspectionStore,
    private readonly inspections: InspectionsService,
    private readonly query: InspectionQueryService,
    private readonly journal: InspectionJournal,
    private readonly clock: Clock,
  ) {}

  async search(dto: AdminInspectionQueryDto) {
    const page = dto.page ?? 1;
    const pageSize = dto.pageSize ?? DEFAULT_PAGE_SIZE;
    const where: FindOptionsWhere<Inspection> = {
      ...(dto.phase && { phase: dto.phase }),
      ...(dto.status && { status: dto.status as InspectionStatus }),
      ...(dto.bookingId && { bookingId: dto.bookingId }),
      ...createdRange(dto.from, dto.to),
    };
    const [items, total] = await this.store.inspections.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items: items.map(summary), total, page, pageSize };
  }

  async detail(id: string) {
    const inspection = await this.byId(id);
    return {
      inspection: toInspectionView(await this.query.details(inspection), { id: null, party: null }),
      history: await this.journal.history(inspection.bookingId),
    };
  }

  /** Modification après validation, réservée à l'administration et tracée (MFC-08 §7). */
  async correct(user: AuthUser, client: ClientContext, id: string, dto: CorrectionDto) {
    if (dto.mileageKm !== undefined) applyInspectionRule(() => assertMileage(dto.mileageKm!));
    if (dto.fuelLevel !== undefined) applyInspectionRule(() => assertFuelLevel(dto.fuelLevel!));
    await this.store.manager.transaction(async (manager) => {
      const inspection = await this.store.lock(manager, id);
      if (!isLocked(inspection.status)) throw notValidatedYet();
      const corrected = {
        ...inspection,
        mileageKm: dto.mileageKm ?? inspection.mileageKm,
        fuelLevel: dto.fuelLevel ?? inspection.fuelLevel,
        version: inspection.version + 1,
      };
      const media = await this.store.liveMedia(id, manager);
      const damages = await this.store.damagesOf(id, manager);
      await manager.update(Inspection, id, {
        mileageKm: corrected.mileageKm,
        fuelLevel: corrected.fuelLevel,
        version: corrected.version,
        contentSha256: contentDigest({ ...corrected, media, damages }),
      });
      await this.journal.record(
        {
          bookingId: inspection.bookingId,
          inspectionId: id,
          type: 'CORRECTED',
          actor: adminActor(user, client),
          details: {
            reason: dto.reason,
            before: { mileageKm: inspection.mileageKm, fuelLevel: inspection.fuelLevel },
            after: { mileageKm: corrected.mileageKm, fuelLevel: corrected.fuelLevel },
          },
        },
        manager,
      );
    });
    return this.detail(id);
  }

  /** Suppression tracée d'une preuve (MFC-08C §6) ; le fichier reste conservé, restaurable. */
  async deleteMedia(
    user: AuthUser,
    client: ClientContext,
    id: string,
    mediaId: string,
    dto: InspectionReasonDto,
  ) {
    const media = await this.mediaOf(id, mediaId);
    await this.store.media.update(mediaId, {
      status: MediaStatus.Deleted,
      deletedAt: this.clock.now(),
      deletedById: user.id,
      deletionReason: dto.reason,
    });
    await this.journal.record({
      bookingId: media.bookingId,
      inspectionId: id,
      type: 'MEDIA_DELETED',
      actor: adminActor(user, client),
      details: { mediaId, reason: dto.reason, previousStatus: media.status },
    });
    return this.detail(id);
  }

  /** Restauration d'une preuve supprimée (MFC-08F §3). */
  async restoreMedia(
    user: AuthUser,
    client: ClientContext,
    id: string,
    mediaId: string,
    dto: InspectionReasonDto,
  ) {
    const media = await this.mediaOf(id, mediaId);
    if (media.status !== MediaStatus.Deleted) throw notDeleted();
    const inspection = await this.byId(id);
    await this.store.media.update(mediaId, {
      status: inspection.archivedAt ? MediaStatus.Archived : MediaStatus.Validated,
      deletedAt: null,
      deletedById: null,
      deletionReason: null,
    });
    await this.journal.record({
      bookingId: media.bookingId,
      inspectionId: id,
      type: 'MEDIA_ADDED',
      actor: adminActor(user, client),
      details: { mediaId, restored: true, reason: dto.reason },
    });
    return this.detail(id);
  }

  /**
   * Validation par l'administration quand une partie est absente ou injoignable (clés laissées
   * à l'accueil, WF-23). Mêmes conséquences qu'une double signature.
   */
  async validate(user: AuthUser, client: ClientContext, id: string, dto: InspectionReasonDto) {
    const actor = adminActor(user, client);
    const validated = await this.store.manager.transaction(async (manager) => {
      const inspection = await this.store.lock(manager, id);
      if (isLocked(inspection.status)) throw alreadyValidated();
      const missing = this.store.missing(inspection, await this.store.liveMedia(id, manager));
      if (missing.length) applyInspectionRule(() => rejectIncomplete(missing));
      const now = this.clock.now();
      await manager.update(Inspection, id, {
        status: InspectionStatus.Validated,
        firstSignedAt: inspection.firstSignedAt ?? now,
        validatedAt: now,
      });
      await this.journal.record(
        {
          bookingId: inspection.bookingId,
          inspectionId: id,
          type: 'SIGNED',
          actor,
          details: { version: inspection.version, reason: dto.reason, onBehalfOfAbsentParty: true },
        },
        manager,
      );
      await this.inspections.validate(manager, actor, id);
      return this.store.lock(manager, id);
    });
    await this.inspections.afterValidation(validated);
    return this.detail(id);
  }

  private async byId(id: string): Promise<Inspection> {
    const inspection = await this.store.inspections.findOneBy({ id });
    if (!inspection) throw inspectionNotFound();
    return inspection;
  }

  private async mediaOf(id: string, mediaId: string): Promise<InspectionMedia> {
    const media = await this.store.media.findOneBy({ id: mediaId, inspectionId: id });
    if (!media) throw mediaNotFound();
    return media;
  }
}

const adminActor = (user: AuthUser, client: ClientContext): Actor => ({
  id: user.id,
  role: user.roles.includes(UserRole.Admin) ? 'ADMIN' : 'SUPPORT',
  client,
});

const summary = (inspection: Inspection) => ({
  id: inspection.id,
  bookingId: inspection.bookingId,
  phase: inspection.phase,
  status: inspection.status,
  version: inspection.version,
  mileageKm: inspection.mileageKm,
  fuelLevel: inspection.fuelLevel,
  validatedAt: inspection.validatedAt,
  archivedAt: inspection.archivedAt,
  createdAt: inspection.createdAt,
});

function createdRange(from?: string, to?: string): FindOptionsWhere<Inspection> {
  if (from && to) return { createdAt: Between(new Date(from), new Date(to)) };
  if (from) return { createdAt: MoreThanOrEqual(new Date(from)) };
  if (to) return { createdAt: LessThanOrEqual(new Date(to)) };
  return {};
}

function rejectIncomplete(missing: string[]): never {
  throw new InspectionRuleError('INSPECTION_INCOMPLETE', { missing });
}

const notValidatedYet = () =>
  conflict(
    'INSPECTION_NOT_VALIDATED',
    'Avant validation, les parties modifient elles-mêmes l’état des lieux.',
  );
const alreadyValidated = () => conflict('INSPECTION_LOCKED', 'Cet état des lieux est déjà validé.');
const notDeleted = () => conflict('INSPECTION_MEDIA_NOT_DELETED', 'Ce média n’est pas supprimé.');
