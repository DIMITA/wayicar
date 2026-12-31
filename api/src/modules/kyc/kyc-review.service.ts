import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { forbidden, notFound } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { UsersService } from '../users/users.service';
import {
  DocumentSide,
  dossierExpiry,
  KycDocumentStatus,
  KycDocumentType,
} from './domain/kyc-documents';
import {
  KycDossier,
  KycRejectionReason,
  KycTransition,
  publicRejection,
} from './domain/kyc-dossier';
import { isAwaitingDecision, KycStatus } from './domain/kyc-status';
import { KycDocument } from './entities/kyc-document.entity';
import { KycFile } from './entities/kyc-file.entity';
import { applyRule } from './kyc.errors';
import { KycDocumentsService } from './kyc-documents.service';
import { KycExpiryService } from './kyc-expiry.service';
import { KycFileStore } from './kyc-file.store';
import { KycNotifier } from './kyc-notifier';
import {
  AdminKycFileView,
  AdminKycSummary,
  toAdminDocumentView,
  toFileSummary,
  toHistoryView,
} from './kyc.view';

const QUEUE_STATUSES = [KycStatus.ManualReview, KycStatus.AppealPending];
const LIVE_DOCUMENTS = [
  KycDocumentStatus.Draft,
  KycDocumentStatus.InReview,
  KycDocumentStatus.Accepted,
];

interface Decision {
  actorId: string;
  fileId: string;
  comment: string;
  client: ClientContext;
  action: string;
  reason?: KycRejectionReason | null;
  /** Message montré à l'utilisateur (demande de compléments). */
  message?: string;
  /** expiresOn : expiration la plus proche des pièces non refusées, pour une validation. */
  rule: (dossier: KycDossier, now: Date, expiresOn: string | null) => KycTransition;
  changes?: Partial<KycFile>;
  documents?: (manager: EntityManager, file: KycFile) => Promise<void>;
}

/** Back-office de revue manuelle (WF-30) : file d'attente, consultation et décisions tracées. */
@Injectable()
export class KycReviewService {
  constructor(
    @InjectRepository(KycFile) private readonly files: Repository<KycFile>,
    private readonly store: KycFileStore,
    private readonly users: UsersService,
    private readonly documents: KycDocumentsService,
    private readonly storage: PrivateFileStorage,
    private readonly expiry: KycExpiryService,
    private readonly notifier: KycNotifier,
    private readonly settings: SettingsService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  /** Par défaut : dossiers à décider, et comptes vérifiés qui ont ajouté une pièce. */
  async queue(statuses?: KycStatus[]): Promise<AdminKycSummary[]> {
    const supplements = statuses ? [] : await this.supplementUserIds();
    const files = await this.files.find({
      where: [
        { status: In(statuses ?? QUEUE_STATUSES) },
        { status: KycStatus.Verified, userId: In(supplements) },
      ],
      relations: { user: true },
      order: { submittedAt: { direction: 'ASC', nulls: 'LAST' }, createdAt: 'ASC' },
      take: 200,
    });
    const slaMs = this.settings.get('kyc.reviewSlaHours') * 3_600_000;
    const now = Date.now();
    return files.map((file) =>
      toFileSummary(
        file,
        (isAwaitingDecision(file.status) || supplements.includes(file.userId)) &&
          !!file.submittedAt &&
          now - file.submittedAt.getTime() > slaMs,
      ),
    );
  }

  async detail(fileId: string): Promise<AdminKycFileView> {
    const file = await this.expiry.refresh(await this.store.getById(fileId));
    const user = await this.users.getById(file.userId);
    const all = await this.files.manager.find(KycDocument, {
      where: { userId: file.userId },
      order: { createdAt: 'DESC' },
    });
    const history = await this.store.history(file.id);
    const current = await this.store.currentDocuments(file.userId);
    return {
      id: file.id,
      status: file.status,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        birthDate: user.birthDate,
        phone: user.phone,
        email: user.email,
        roles: user.roles,
      },
      anomalies: file.anomalies,
      rejectionReason: file.rejectionReason,
      rejectionCount: file.rejectionCount,
      appealCount: file.appealCount,
      appealMessage: file.appealMessage,
      requestedDocuments: file.requestedDocuments,
      userMessage: file.userMessage,
      lockedUntil: file.lockedUntil,
      submittedAt: file.submittedAt,
      decidedAt: file.decidedAt,
      verifiedAt: file.verifiedAt,
      expiresOn: file.expiresOn,
      documents: current.map(toAdminDocumentView),
      previousDocuments: all
        .filter((doc) => doc.status === KycDocumentStatus.Replaced)
        .map(toAdminDocumentView),
      history: history.map(toHistoryView),
    };
  }

  /** Chaque consultation d'une pièce est tracée (MFC-13E). */
  async readImage(
    actorId: string,
    documentId: string,
    side: DocumentSide,
    client: ClientContext,
  ): Promise<{ content: Buffer; mime: string }> {
    const document = await this.documents.findById(documentId);
    const image = document && this.documents.readImage(document, side);
    if (!document || !image) {
      throw notFound('KYC_DOCUMENT_NOT_FOUND', 'Document introuvable.');
    }
    const content = await this.storage.read(image.key);
    await this.securityEvents.record({
      type: SecurityEventType.KycDocumentViewed,
      userId: document.userId,
      actorId,
      client,
      metadata: { documentId, documentType: document.type, side },
    });
    return { content, mime: image.mime };
  }

  approve(actorId: string, fileId: string, comment: string, client: ClientContext) {
    return this.decide({
      actorId,
      fileId,
      comment,
      client,
      action: 'APPROVE',
      rule: (dossier, now, expiresOn) => dossier.approve(expiresOn, now),
      documents: async (manager, file) => {
        await this.store.setDocumentStatus(
          manager,
          file.userId,
          [KycDocumentStatus.InReview],
          KycDocumentStatus.Accepted,
        );
        await this.store.fillBirthDateFromIdentity(manager, file.userId);
      },
    });
  }

  reject(
    actorId: string,
    fileId: string,
    reason: KycRejectionReason,
    comment: string,
    final: boolean,
    client: ClientContext,
  ) {
    return this.decide({
      actorId,
      fileId,
      comment,
      client,
      action: 'REJECT',
      reason,
      rule: (dossier, now) => dossier.reject(reason, now, { final }),
      documents: (manager, file) =>
        this.store.setDocumentStatus(
          manager,
          file.userId,
          [KycDocumentStatus.InReview],
          KycDocumentStatus.Rejected,
        ),
    });
  }

  requestInformation(
    actorId: string,
    fileId: string,
    documents: KycDocumentType[],
    message: string,
    client: ClientContext,
  ) {
    return this.decide({
      actorId,
      fileId,
      comment: message,
      message,
      client,
      action: 'REQUEST_INFORMATION',
      rule: (dossier, now) =>
        dossier.requestInformation(
          { selfieRetake: documents.includes(KycDocumentType.Selfie) },
          now,
        ),
      changes: { requestedDocuments: documents, userMessage: message },
      documents: (manager, file) =>
        this.store.setDocumentStatus(
          manager,
          file.userId,
          LIVE_DOCUMENTS,
          KycDocumentStatus.Rejected,
          documents,
        ),
    });
  }

  close(actorId: string, fileId: string, comment: string, client: ClientContext) {
    return this.decide({
      actorId,
      fileId,
      comment,
      client,
      action: 'CLOSE',
      rule: (dossier) => dossier.close(),
    });
  }

  suspend(actorId: string, fileId: string, comment: string, client: ClientContext) {
    return this.decide({
      actorId,
      fileId,
      comment,
      client,
      action: 'SUSPEND',
      rule: (dossier) => dossier.suspend(),
    });
  }

  reactivate(actorId: string, fileId: string, comment: string, client: ClientContext) {
    return this.decide({
      actorId,
      fileId,
      comment,
      client,
      action: 'REACTIVATE',
      rule: (dossier) => dossier.reactivate(),
    });
  }

  /** Révocation : nouveau parcours KYC complet, toutes les pièces sont à renvoyer (MFC-02G §3). */
  revoke(actorId: string, fileId: string, comment: string, client: ClientContext) {
    return this.decide({
      actorId,
      fileId,
      comment,
      client,
      action: 'REVOKE',
      rule: (dossier) => dossier.revoke(),
      documents: (manager, file) =>
        this.store.setDocumentStatus(
          manager,
          file.userId,
          LIVE_DOCUMENTS,
          KycDocumentStatus.Rejected,
        ),
    });
  }

  /** Expiration du dossier vérifié : la pièce examinée n'y compte que si elle est acceptée. */
  private acceptedExpiry(current: KycDocument[], includeReviewed: boolean): string | null {
    const kept = [
      KycDocumentStatus.Accepted,
      ...(includeReviewed ? [KycDocumentStatus.InReview] : []),
    ];
    return dossierExpiry(
      current.filter((doc) => kept.includes(doc.status)).map((doc) => doc.expiryDate),
    );
  }

  private async supplementUserIds(): Promise<string[]> {
    const documents = await this.files.manager.find(KycDocument, {
      where: { status: KycDocumentStatus.InReview },
      select: { userId: true },
    });
    return [...new Set(documents.map((document) => document.userId))];
  }

  private async decide(decision: Decision): Promise<AdminKycFileView> {
    const now = new Date();
    const file = await this.store.getById(decision.fileId);
    if (file.userId === decision.actorId) {
      await this.securityEvents.record({
        type: SecurityEventType.AdminActionDenied,
        userId: file.userId,
        actorId: decision.actorId,
        client: decision.client,
        result: 'FAILURE',
        metadata: { action: `KYC_${decision.action}_SELF` },
      });
      throw forbidden(
        'KYC_SELF_REVIEW_FORBIDDEN',
        'Vous ne pouvez pas traiter votre propre dossier de vérification.',
      );
    }
    const current = await this.store.currentDocuments(file.userId);
    const expiresOn = dossierExpiry(
      current
        .filter((doc) => doc.status !== KycDocumentStatus.Rejected)
        .map((doc) => doc.expiryDate),
    );
    const dossier = this.store.dossierOf(file);
    const supplement =
      file.status === KycStatus.Verified &&
      ['APPROVE', 'REJECT'].includes(decision.action) &&
      current.some((doc) => doc.status === KycDocumentStatus.InReview);
    const transition = applyRule(() =>
      supplement
        ? dossier.decideSupplement(this.acceptedExpiry(current, decision.action === 'APPROVE'))
        : decision.rule(dossier, now, expiresOn),
    );
    await this.store.commit({
      file,
      dossier,
      transitions: [
        {
          ...transition,
          actorId: decision.actorId,
          reason: decision.reason ?? null,
          comment: decision.comment,
        },
      ],
      changes: {
        decidedAt: now,
        ...decision.changes,
        ...(supplement && {
          userMessage: decision.reason ? publicRejection(decision.reason).message : null,
        }),
      },
      documents: decision.documents && ((manager) => decision.documents!(manager, file)),
    });
    await this.securityEvents.record({
      type: SecurityEventType.KycDecision,
      userId: file.userId,
      actorId: decision.actorId,
      client: decision.client,
      metadata: {
        fileId: file.id,
        action: decision.action,
        from: transition.from,
        to: transition.to,
        reason: decision.reason ?? null,
      },
    });
    await this.notifier.statusChanged(file.userId, transition, {
      reason: decision.reason ?? dossier.snapshot().rejectionReason,
      message: decision.message,
    });
    return this.detail(file.id);
  }
}
