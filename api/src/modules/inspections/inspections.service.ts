import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { EntityManager, QueryFailedError } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { conflict } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { detectImageType } from '../../storage/image-type';
import { imageSize, isMp4 } from '../../storage/image-size';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { BookingHandoverService } from '../bookings/booking-handover.service';
import { BookingStore } from '../bookings/booking.store';
import { BookingParty } from '../bookings/domain/booking-status';
import { Booking } from '../bookings/entities/booking.entity';
import { assertDamage, DamageStatus } from './domain/damage';
import { assertFuelLevel, assertMileage, fuelPercentOf } from './domain/inspection-checklist';
import { contentDigest } from './domain/inspection-content';
import { assertMediaQuality, MediaKind, MediaStatus } from './domain/inspection-media';
import {
  afterEdit,
  assertEditable,
  InspectionParty,
  InspectionStatus,
  refuse,
  sign,
  SigningState,
} from './domain/inspection-signing';
import { InspectionDamage } from './entities/inspection-damage.entity';
import { InspectionMedia } from './entities/inspection-media.entity';
import { Inspection, InspectionPhase } from './entities/inspection.entity';
import { Actor, InspectionJournal } from './inspection-journal';
import { InspectionNotifier } from './inspection-notifier';
import { InspectionStore } from './inspection.store';
import { DamageDto, MediaDto, ReadingsDto, InspectionReasonDto, SignDto } from './inspections.dto';
import {
  accessoryUnknown,
  applyInspectionRule,
  damageNotFound,
  fileMissing,
  formatUnsupported,
  mediaLimitReached,
  mediaNotFound,
  mediaUnknown,
  notAuthor,
  phaseNotOpen,
} from './inspections.errors';
import { ReturnClaimService } from './return-claim.service';

const UNIQUE_VIOLATION = '23505';

export interface PartyContext {
  booking: Booking;
  party: InspectionParty;
  actor: Actor;
}

interface UploadedMedia {
  kind: MediaKind;
  mime: string;
  extension: string;
  width: number | null;
  height: number | null;
}

/**
 * États des lieux d'entrée et de sortie (MFC-08A, 08B, 08C, 08E) côté parties : ouverture,
 * relevés, photos, dommages, signature. La validation par les deux parties déclenche la remise
 * ou la restitution (MFC-05E) dans la même transaction.
 */
@Injectable()
export class InspectionsService {
  constructor(
    private readonly store: InspectionStore,
    private readonly bookings: BookingStore,
    private readonly handover: BookingHandoverService,
    private readonly claims: ReturnClaimService,
    private readonly files: PrivateFileStorage,
    private readonly journal: InspectionJournal,
    private readonly notifier: InspectionNotifier,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async partyOf(user: AuthUser, bookingId: string, client?: ClientContext): Promise<PartyContext> {
    const booking = await this.bookings.getById(bookingId);
    const party =
      this.bookings.assertParty(booking, user, [BookingParty.Renter, BookingParty.Owner]) ===
      BookingParty.Renter
        ? InspectionParty.Renter
        : InspectionParty.Owner;
    return { booking, party, actor: { id: user.id, role: party, client } };
  }

  /** Ouvre l'état des lieux, ou renvoie celui déjà ouvert par l'autre partie. */
  async open(ctx: PartyContext, phase: InspectionPhase): Promise<Inspection> {
    await this.assertPhaseOpen(ctx.booking, phase);
    const existing = await this.store.find(ctx.booking.id, phase);
    if (existing) return existing;
    try {
      const created = await this.store.inspections.save(
        this.store.inspections.create({
          bookingId: ctx.booking.id,
          phase,
          status: InspectionStatus.Draft,
          version: 1,
          openedById: ctx.actor.id!,
        }),
      );
      await this.journal.record({
        bookingId: ctx.booking.id,
        inspectionId: created.id,
        type: 'OPENED',
        actor: ctx.actor,
      });
      await this.notifier.opened(ctx.booking, created, ctx.party);
      return created;
    } catch (error) {
      if (isUniqueViolation(error)) return this.store.get(ctx.booking.id, phase);
      throw error;
    }
  }

  async updateReadings(
    ctx: PartyContext,
    phase: InspectionPhase,
    dto: ReadingsDto,
  ): Promise<Inspection> {
    if (dto.mileageKm !== undefined) applyInspectionRule(() => assertMileage(dto.mileageKm!));
    if (dto.fuelLevel !== undefined) applyInspectionRule(() => assertFuelLevel(dto.fuelLevel!));
    if (phase === 'CHECK_OUT') this.handover.assertCanReturn(ctx.booking, dto.mileageKm);
    const catalog = this.settings.get('inspections.accessoryCatalog');
    if (dto.accessories?.some((code) => !catalog.includes(code))) throw accessoryUnknown(catalog);
    return this.edit(ctx, phase, 'READINGS_UPDATED', async (inspection, manager) => {
      await manager.update(Inspection, inspection.id, {
        ...(dto.mileageKm !== undefined && { mileageKm: dto.mileageKm }),
        ...(dto.fuelLevel !== undefined && { fuelLevel: dto.fuelLevel }),
        ...(dto.accessories !== undefined && { accessories: [...new Set(dto.accessories)] }),
        ...(dto.notes !== undefined && { notes: { ...inspection.notes, [ctx.party]: dto.notes } }),
      });
      return { mileageKm: dto.mileageKm, fuelLevel: dto.fuelLevel };
    });
  }

  async addMedia(
    ctx: PartyContext,
    phase: InspectionPhase,
    dto: MediaDto,
    file: Buffer | undefined,
  ): Promise<InspectionMedia> {
    if (!file?.length) throw fileMissing();
    const inspection = await this.store.get(ctx.booking.id, phase);
    applyInspectionRule(() => assertEditable(inspection.status));
    const uploaded = describeUpload(file);
    const receivedAt = this.clock.now();
    applyInspectionRule(() =>
      assertMediaQuality({
        kind: uploaded.kind,
        bytes: file.length,
        size: uploaded.width ? { width: uploaded.width, height: uploaded.height! } : null,
        capturedAt: dto.capturedAt ? new Date(dto.capturedAt) : null,
        receivedAt,
        limits: {
          photoMaxBytes: this.settings.get('inspections.photoMaxBytes'),
          videoMaxBytes: this.settings.get('inspections.videoMaxBytes'),
          minPhotoSide: this.settings.get('inspections.minPhotoSide'),
          maxCaptureAgeMinutes: this.settings.get('inspections.maxCaptureAgeMinutes'),
        },
      }),
    );
    const storageKey = await this.files.save('inspections', uploaded.extension, file);
    let media: InspectionMedia | null = null;
    try {
      await this.edit(ctx, phase, 'MEDIA_ADDED', async (locked, manager) => {
        const max = this.settings.get('inspections.maxMediaPerInspection');
        if ((await this.store.liveMedia(locked.id, manager)).length >= max) {
          throw mediaLimitReached(max);
        }
        media = await manager.save(
          manager.create(InspectionMedia, {
            inspectionId: locked.id,
            bookingId: ctx.booking.id,
            zone: dto.zone,
            kind: uploaded.kind,
            status: MediaStatus.Validated,
            storageKey,
            mime: uploaded.mime,
            bytes: file.length,
            width: uploaded.width,
            height: uploaded.height,
            sha256: createHash('sha256').update(file).digest('hex'),
            capturedAt: dto.capturedAt ? new Date(dto.capturedAt) : null,
            receivedAt,
            latitude: dto.latitude ?? null,
            longitude: dto.longitude ?? null,
            accuracyM: dto.accuracyM ?? null,
            device: dto.device ?? null,
            comment: dto.comment ?? null,
            uploadedById: ctx.actor.id!,
            uploadedBy: ctx.party,
          }),
        );
        return { mediaId: media.id, zone: dto.zone, kind: uploaded.kind };
      });
    } catch (error) {
      await this.files.remove(storageKey);
      throw error;
    }
    return media!;
  }

  /** Retrait d'une photo par son auteur, avant validation (MFC-08C §6). */
  async removeMedia(ctx: PartyContext, phase: InspectionPhase, mediaId: string): Promise<void> {
    await this.edit(ctx, phase, 'MEDIA_DELETED', async (inspection, manager) => {
      const media = await manager.findOneBy(InspectionMedia, {
        id: mediaId,
        inspectionId: inspection.id,
        status: MediaStatus.Validated,
      });
      if (!media) throw mediaNotFound();
      if (media.uploadedById !== ctx.actor.id) throw notAuthor();
      const usedBy = (await this.store.damagesOf(inspection.id, manager)).some((damage) =>
        damage.mediaIds.includes(mediaId),
      );
      if (usedBy) throw mediaInUse();
      await manager.update(InspectionMedia, mediaId, {
        status: MediaStatus.Deleted,
        deletedAt: this.clock.now(),
        deletedById: ctx.actor.id,
        deletionReason: 'Retirée par son auteur avant validation',
      });
      return { mediaId, zone: media.zone };
    });
  }

  async declareDamage(
    ctx: PartyContext,
    phase: InspectionPhase,
    dto: DamageDto,
  ): Promise<InspectionDamage> {
    let damage: InspectionDamage | null = null;
    const inspection = await this.edit(ctx, phase, 'DAMAGE_DECLARED', async (locked, manager) => {
      const live = await this.store.liveMedia(locked.id, manager);
      if (dto.mediaIds.some((id) => !live.some((media) => media.id === id))) throw mediaUnknown();
      const existing = await this.store.damagesOf(locked.id, manager);
      applyInspectionRule(() =>
        assertDamage({
          phase,
          party: ctx.party,
          type: dto.type,
          severity: dto.severity,
          zone: dto.zone,
          mediaCount: dto.mediaIds.length,
          estimatedAmount: dto.estimatedAmount ?? null,
          existing,
          maxAmount: this.settings.get('inspections.maxDamageAmount'),
        }),
      );
      damage = await manager.save(
        manager.create(InspectionDamage, {
          inspectionId: locked.id,
          bookingId: ctx.booking.id,
          phase,
          type: dto.type,
          severity: dto.severity,
          zone: dto.zone,
          description: dto.description,
          mediaIds: [...new Set(dto.mediaIds)],
          status: DamageStatus.Declared,
          declaredById: ctx.actor.id!,
          declaredBy: ctx.party,
          estimatedAmount: dto.estimatedAmount ?? null,
        }),
      );
      return { damageId: damage.id, type: dto.type, zone: dto.zone };
    });
    await this.notifier.damageDeclared(ctx.booking, inspection, ctx.party, dto.zone);
    return damage!;
  }

  async withdrawDamage(ctx: PartyContext, phase: InspectionPhase, damageId: string): Promise<void> {
    await this.edit(ctx, phase, 'DAMAGE_WITHDRAWN', async (inspection, manager) => {
      const damage = await manager.findOneBy(InspectionDamage, {
        id: damageId,
        inspectionId: inspection.id,
      });
      if (!damage) throw damageNotFound();
      if (damage.declaredById !== ctx.actor.id) throw notAuthor();
      await manager.delete(InspectionDamage, damageId);
      return {
        damageId,
        type: damage.type,
        zone: damage.zone,
        description: damage.description,
        estimatedAmount: damage.estimatedAmount,
      };
    });
  }

  /**
   * Validation d'une partie sur la version affichée (MFC-08A §5). La seconde valide l'état des
   * lieux, l'archive avec son empreinte et démarre ou clôt la location.
   */
  async sign(ctx: PartyContext, phase: InspectionPhase, dto: SignDto): Promise<Inspection> {
    await this.assertPhaseOpen(ctx.booking, phase);
    const now = this.clock.now();
    const signed = await this.store.manager.transaction(async (manager) => {
      const current = await this.store.get(ctx.booking.id, phase);
      const inspection = await this.store.lock(manager, current.id);
      const media = await this.store.liveMedia(inspection.id, manager);
      const next = applyInspectionRule(() =>
        sign(signingState(inspection), {
          party: ctx.party,
          version: dto.version,
          missing: this.store.missing(inspection, media),
        }),
      );
      const signatures = [
        ...inspection.signatures,
        {
          party: ctx.party,
          userId: ctx.actor.id!,
          version: inspection.version,
          signedAt: now.toISOString(),
          latitude: dto.latitude ?? null,
          longitude: dto.longitude ?? null,
        },
      ];
      const validated = next.status === InspectionStatus.Validated;
      await manager.update(Inspection, inspection.id, {
        status: next.status,
        signatures,
        refusal: null,
        firstSignedAt: inspection.firstSignedAt ?? now,
        ...(validated && { validatedAt: now }),
      });
      await this.journal.record(
        {
          bookingId: ctx.booking.id,
          inspectionId: inspection.id,
          type: 'SIGNED',
          actor: ctx.actor,
          details: { version: inspection.version },
        },
        manager,
      );
      if (validated) await this.validate(manager, ctx.actor, inspection.id);
      return this.store.lock(manager, inspection.id);
    });
    if (signed.status === InspectionStatus.Validated) {
      await this.afterValidation(signed);
    } else {
      await this.notifier.toValidate(ctx.booking, signed, ctx.party);
    }
    return signed;
  }

  /** « Validation refusée » (MFC-08A §7) : les signatures sont effacées, la saisie reprend. */
  async refuse(
    ctx: PartyContext,
    phase: InspectionPhase,
    dto: InspectionReasonDto,
  ): Promise<Inspection> {
    const refused = await this.store.manager.transaction(async (manager) => {
      const inspection = await this.store.lock(
        manager,
        (await this.store.get(ctx.booking.id, phase)).id,
      );
      const next = applyInspectionRule(() => refuse(signingState(inspection)));
      await manager.update(Inspection, inspection.id, {
        status: next.status,
        signatures: [],
        refusal: {
          party: ctx.party,
          reason: dto.reason,
          refusedAt: this.clock.now().toISOString(),
        },
      });
      await this.journal.record(
        {
          bookingId: ctx.booking.id,
          inspectionId: inspection.id,
          type: 'REFUSED',
          actor: ctx.actor,
          details: { reason: dto.reason },
        },
        manager,
      );
      return this.store.lock(manager, inspection.id);
    });
    await this.notifier.refused(ctx.booking, refused, ctx.party, dto.reason);
    return refused;
  }

  /**
   * Fige l'état des lieux (empreinte, dommages du départ reconnus) puis démarre ou clôt la
   * location, dans la transaction de la dernière signature. Aussi utilisé par l'administration.
   */
  async validate(manager: EntityManager, actor: Actor, inspectionId: string): Promise<void> {
    const inspection = await this.store.lock(manager, inspectionId);
    const media = await this.store.liveMedia(inspection.id, manager);
    const damages = await this.store.damagesOf(inspection.id, manager);
    await manager.update(Inspection, inspection.id, {
      contentSha256: contentDigest({ ...inspection, media, damages }),
    });
    if (inspection.phase === 'CHECK_IN') {
      await manager.update(
        InspectionDamage,
        { inspectionId: inspection.id },
        { status: DamageStatus.Validated },
      );
    }
    await this.journal.record(
      { bookingId: inspection.bookingId, inspectionId, type: 'VALIDATED', actor },
      manager,
    );
    const readings = {
      mileageKm: inspection.mileageKm!,
      fuelLevelPercent: fuelPercentOf(inspection.fuelLevel!),
      notes: inspection.notes,
      inspectionId,
      recordedAt: this.clock.now(),
    };
    if (inspection.phase === 'CHECK_IN') {
      await this.handover.start(inspection.bookingId, readings, actor.id!, manager);
    } else {
      await this.handover.complete(inspection.bookingId, readings, actor.id!, manager);
    }
  }

  async afterValidation(inspection: Inspection): Promise<void> {
    const booking = await this.bookings.getById(inspection.bookingId);
    await this.notifier.validated(booking, inspection);
    if (inspection.phase === 'CHECK_OUT') await this.claims.generate(booking, inspection);
  }

  private async assertPhaseOpen(booking: Booking, phase: InspectionPhase): Promise<void> {
    if (phase === 'CHECK_IN') {
      await this.handover.assertCanStart(booking);
      return;
    }
    this.handover.assertCanReturn(booking);
    const checkIn = await this.store.find(booking.id, 'CHECK_IN');
    if (!checkIn?.validatedAt) throw phaseNotOpen();
  }

  /**
   * Modification sous verrou : l'état des lieux doit être modifiable, la version augmente et les
   * signatures déjà données sont effacées (on ne valide que ce qu'on a vu).
   */
  private async edit(
    ctx: PartyContext,
    phase: InspectionPhase,
    type:
      'READINGS_UPDATED' | 'MEDIA_ADDED' | 'MEDIA_DELETED' | 'DAMAGE_DECLARED' | 'DAMAGE_WITHDRAWN',
    change: (inspection: Inspection, manager: EntityManager) => Promise<Record<string, unknown>>,
  ): Promise<Inspection> {
    return this.store.manager.transaction(async (manager) => {
      const current = await this.store.get(ctx.booking.id, phase);
      const inspection = await this.store.lock(manager, current.id);
      const next = applyInspectionRule(() => afterEdit(signingState(inspection)));
      const details = await change(inspection, manager);
      await manager.update(Inspection, inspection.id, {
        status: next.status,
        version: next.version,
        signatures: [],
      });
      await this.journal.record(
        {
          bookingId: ctx.booking.id,
          inspectionId: inspection.id,
          type,
          actor: ctx.actor,
          details: { ...details, version: next.version },
        },
        manager,
      );
      return this.store.lock(manager, inspection.id);
    });
  }
}

export const signingState = (inspection: Inspection): SigningState => ({
  status: inspection.status,
  version: inspection.version,
  signedBy: inspection.signatures.map((signature) => signature.party),
});

function describeUpload(file: Buffer): UploadedMedia {
  const image = detectImageType(file);
  if (image) {
    const size = imageSize(file);
    return {
      kind: 'PHOTO',
      mime: image.mime,
      extension: image.extension,
      width: size?.width ?? null,
      height: size?.height ?? null,
    };
  }
  if (isMp4(file)) {
    return { kind: 'VIDEO', mime: 'video/mp4', extension: 'mp4', width: null, height: null };
  }
  throw formatUnsupported();
}

const isUniqueViolation = (error: unknown) =>
  error instanceof QueryFailedError &&
  (error.driverError as { code?: string } | undefined)?.code === UNIQUE_VIOLATION;

const mediaInUse = () =>
  conflict('MEDIA_IN_USE', 'Cette photo illustre un dommage : retirez d’abord le dommage.');
