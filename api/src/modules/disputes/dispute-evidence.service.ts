import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Not, QueryFailedError } from 'typeorm';
import { AuthUser, ClientContext } from '../../common/auth/auth-user';
import { Clock } from '../../common/clock/clock';
import { SettingsService } from '../../settings/settings.service';
import { isMp4 } from '../../storage/image-size';
import { detectDocumentType } from '../../storage/image-type';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { EvidenceHoldsService } from '../administration/evidence-holds.service';
import {
  assertRemovable,
  assertReviewable,
  assertUpload,
  EvidenceStatus,
  FileFormat,
} from './domain/dispute-evidence';
import { DisputeRuleError } from './domain/dispute-rule-error';
import { actorOf, isAdminUser, staffActor, viewerOf } from './dispute-access';
import { Actor, DisputeJournal } from './dispute-journal';
import { DisputeStore } from './dispute.store';
import {
  adminOnly,
  applyDisputeRule,
  evidenceCorrupted,
  evidenceNotFound,
  evidenceUnavailable,
  fileMissing,
  formatUnsupported,
} from './disputes.errors';
import { EvidenceDto, DisputeReasonDto } from './disputes.dto';
import { DisputeEvidence } from './entities/dispute-evidence.entity';
import { Dispute } from './entities/dispute.entity';

const UNIQUE_VIOLATION = '23505';

interface DescribedFile {
  format: FileFormat;
  mime: string;
  extension: 'jpg' | 'png' | 'webp' | 'pdf' | 'mp4';
}

function describe(file: Buffer): DescribedFile {
  const document = detectDocumentType(file);
  if (document) {
    return { format: document.mime === 'application/pdf' ? 'PDF' : 'IMAGE', ...document };
  }
  if (isMp4(file)) return { format: 'VIDEO', mime: 'video/mp4', extension: 'mp4' };
  throw formatUnsupported();
}

/**
 * Preuves du dossier (MFC-11B) : fichiers chiffrés au repos avec leur empreinte SHA-256, vérifiée
 * à chaque lecture ; chaque consultation est journalisée.
 */
@Injectable()
export class DisputeEvidenceService {
  constructor(
    private readonly holds: EvidenceHoldsService,
    private readonly store: DisputeStore,
    private readonly journal: DisputeJournal,
    private readonly files: PrivateFileStorage,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
  ) {}

  async upload(
    user: AuthUser,
    id: string,
    dto: EvidenceDto,
    file: Buffer | undefined,
    client: ClientContext | null,
  ): Promise<DisputeEvidence> {
    if (!file?.length) throw fileMissing();
    const dispute = await this.store.get(id);
    const actor = actorOf(viewerOf(dispute, user), user, client);
    const described = describe(file);
    const sha256 = createHash('sha256').update(file).digest('hex');
    const live = { disputeId: id, status: Not(EvidenceStatus.Deleted) };
    const [count, duplicate] = await Promise.all([
      this.store.evidence.countBy({ ...live, source: 'UPLOAD' }),
      this.store.evidence.existsBy({ ...live, sha256 }),
    ]);
    applyDisputeRule(() =>
      assertUpload({
        kind: dto.kind,
        format: described.format,
        bytes: file.length,
        count,
        duplicate,
        status: dispute.status,
        limits: {
          imageMaxBytes: this.settings.get('disputes.imageMaxBytes'),
          videoMaxBytes: this.settings.get('disputes.videoMaxBytes'),
          documentMaxBytes: this.settings.get('disputes.documentMaxBytes'),
          maxPerDispute: this.settings.get('disputes.maxEvidencePerDispute'),
        },
      }),
    );
    const replaced = dto.replacesId
      ? await this.replaceable(dispute, dto.replacesId, user, actor)
      : null;
    const storageKey = await this.files.save('disputes', described.extension, file);
    try {
      const evidence = await this.store.evidence.manager.transaction(async (manager) => {
        if (replaced) {
          await manager.update(
            DisputeEvidence,
            { id: replaced.id },
            { status: EvidenceStatus.Deleted, deletedAt: this.clock.now(), deletedById: user.id },
          );
        }
        const saved = await manager.save(
          manager.create(DisputeEvidence, {
            disputeId: id,
            kind: dto.kind,
            source: 'UPLOAD',
            status: EvidenceStatus.Pending,
            storageKey,
            mime: described.mime,
            bytes: file.length,
            sha256,
            description: dto.description ?? null,
            capturedAt: dto.capturedAt ? new Date(dto.capturedAt) : null,
            latitude: dto.latitude ?? null,
            longitude: dto.longitude ?? null,
            uploadedById: user.id,
            uploaderRole: actor.role,
            replacesId: replaced?.id ?? null,
          }),
        );
        await this.journal.record(
          id,
          'EVIDENCE_ADDED',
          actor,
          {
            evidenceId: saved.id,
            kind: dto.kind,
            sha256,
            bytes: file.length,
            replacesId: saved.replacesId,
          },
          manager,
        );
        return saved;
      });
      return evidence;
    } catch (error) {
      await this.files.remove(storageKey);
      if (isUniqueViolation(error)) rule('DISPUTE_EVIDENCE_DUPLICATE');
      throw error;
    }
  }

  /** Retrait par son auteur tant qu'elle n'est pas validée : suppression logique tracée. */
  async remove(
    user: AuthUser,
    id: string,
    evidenceId: string,
    client: ClientContext | null,
  ): Promise<void> {
    const dispute = await this.store.get(id);
    const viewer = viewerOf(dispute, user);
    const evidence = await this.get(id, evidenceId);
    applyDisputeRule(() =>
      assertRemovable({
        status: evidence.status,
        uploadedById: evidence.uploadedById,
        actorId: user.id,
        staff: viewer.kind === 'STAFF',
      }),
    );
    await this.store.evidence.update(
      { id: evidenceId },
      { status: EvidenceStatus.Deleted, deletedAt: this.clock.now(), deletedById: user.id },
    );
    await this.journal.record(id, 'EVIDENCE_DELETED', actorOf(viewer, user, client), {
      evidenceId,
    });
  }

  /** Suppression définitive du fichier (MFC-11B §9) : administration seulement. */
  async purge(
    user: AuthUser,
    id: string,
    evidenceId: string,
    dto: DisputeReasonDto,
    client: ClientContext | null,
  ) {
    if (!isAdminUser(user)) throw adminOnly();
    const evidence = await this.get(id, evidenceId);
    const { bookingId } = await this.store.disputes.findOneByOrFail({ id });
    await this.holds.assertNotHeld(id, bookingId);
    if (evidence.storageKey) await this.files.remove(evidence.storageKey);
    const now = this.clock.now();
    await this.store.evidence.update(
      { id: evidenceId },
      {
        status: EvidenceStatus.Deleted,
        deletedAt: evidence.deletedAt ?? now,
        deletedById: user.id,
        purgedAt: now,
      },
    );
    await this.journal.record(id, 'EVIDENCE_PURGED', staffActor(user, client), {
      evidenceId,
      reason: dto.reason,
    });
  }

  async review(
    user: AuthUser,
    id: string,
    evidenceId: string,
    decision: { validated: true } | { validated: false; reason: string },
    client: ClientContext | null,
  ): Promise<DisputeEvidence> {
    const evidence = await this.get(id, evidenceId);
    applyDisputeRule(() => assertReviewable(evidence.status));
    const updated = await this.store.evidence.update(
      { id: evidenceId, status: EvidenceStatus.Pending },
      {
        status: decision.validated ? EvidenceStatus.Validated : EvidenceStatus.Rejected,
        reviewedById: user.id,
        reviewedAt: this.clock.now(),
        rejectionReason: decision.validated ? null : decision.reason,
      },
    );
    if (updated.affected !== 1) rule('DISPUTE_EVIDENCE_NOT_PENDING');
    await this.journal.record(
      id,
      decision.validated ? 'EVIDENCE_VALIDATED' : 'EVIDENCE_REJECTED',
      staffActor(user, client),
      { evidenceId, ...(!decision.validated && { reason: decision.reason }) },
    );
    return this.get(id, evidenceId);
  }

  /** Lecture d'une pièce : intégrité vérifiée, consultation journalisée (MFC-11B §6). */
  async file(user: AuthUser, id: string, evidenceId: string, client: ClientContext | null) {
    const dispute = await this.store.get(id);
    const actor = actorOf(viewerOf(dispute, user), user, client);
    const evidence = await this.get(id, evidenceId);
    const hidden =
      evidence.status === EvidenceStatus.Deleted &&
      actor.role !== 'ADMIN' &&
      actor.role !== 'SUPPORT';
    if (hidden) throw evidenceNotFound();
    if (!evidence.storageKey || evidence.purgedAt) throw evidenceUnavailable();
    const content = await this.files.read(evidence.storageKey);
    if (createHash('sha256').update(content).digest('hex') !== evidence.sha256) {
      await this.journal.record(id, 'EVIDENCE_CORRUPTED', actor, { evidenceId });
      throw evidenceCorrupted();
    }
    await this.journal.record(id, 'EVIDENCE_VIEWED', actor, { evidenceId });
    return { content, mime: evidence.mime ?? 'application/octet-stream' };
  }

  private async get(disputeId: string, evidenceId: string): Promise<DisputeEvidence> {
    const evidence = await this.store.evidence.findOneBy({ id: evidenceId, disputeId });
    if (!evidence) throw evidenceNotFound();
    return evidence;
  }

  private async replaceable(dispute: Dispute, replacesId: string, user: AuthUser, actor: Actor) {
    const previous = await this.get(dispute.id, replacesId);
    applyDisputeRule(() =>
      assertRemovable({
        status: previous.status,
        uploadedById: previous.uploadedById,
        actorId: user.id,
        staff: actor.role === 'SUPPORT' || actor.role === 'ADMIN',
      }),
    );
    return previous;
  }
}

/** Règle violée par une écriture concurrente, traduite comme les autres. */
const rule = (code: string) =>
  applyDisputeRule(() => {
    throw new DisputeRuleError(code);
  });

const isUniqueViolation = (error: unknown) =>
  error instanceof QueryFailedError &&
  (error.driverError as { code?: string } | undefined)?.code === UNIQUE_VIOLATION;
