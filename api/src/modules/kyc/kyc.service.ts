import { HttpStatus, Injectable } from '@nestjs/common';
import { ClientContext } from '../../common/auth/auth-user';
import { DomainError } from '../../common/errors/domain-error';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import {
  detectAnomalies,
  KycAnomaly,
  KycDocumentStatus,
  KycDocumentType,
  requiredDocumentsFor,
  submissionGaps,
} from './domain/kyc-documents';
import { publicRejection } from './domain/kyc-dossier';
import { canStartReview, KycStatus } from './domain/kyc-status';
import { KycDocument } from './entities/kyc-document.entity';
import { KycFile } from './entities/kyc-file.entity';
import { applyRule, kycDocumentsLocked } from './kyc.errors';
import { KycDocumentsService } from './kyc-documents.service';
import { KycExpiryService } from './kyc-expiry.service';
import { isoDate, KycFileStore } from './kyc-file.store';
import { KycNotifier } from './kyc-notifier';
import { KycVerifier } from './kyc-verifier';
import { KycFileView, toDocumentView } from './kyc.view';

const hasDraft = (documents: KycDocument[]) =>
  documents.some((document) => document.status === KycDocumentStatus.Draft);

/** Parcours KYC de l'utilisateur : consultation, transmission du dossier et recours. */
@Injectable()
export class KycService {
  constructor(
    private readonly store: KycFileStore,
    private readonly users: UsersService,
    private readonly documents: KycDocumentsService,
    private readonly expiry: KycExpiryService,
    private readonly verifier: KycVerifier,
    private readonly notifier: KycNotifier,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  async getView(userId: string): Promise<KycFileView> {
    const file = await this.expiry.refresh(await this.store.getOrCreate(userId));
    return this.toView(file, await this.users.getById(userId));
  }

  async submit(userId: string, client: ClientContext): Promise<KycFileView> {
    const now = new Date();
    const user = await this.users.getById(userId);
    const file = await this.expiry.refresh(await this.store.getOrCreate(userId));
    const current = await this.store.currentDocuments(userId);
    const gaps = submissionGaps(current, this.requiredFor(user), isoDate(now));
    if (gaps.missing.length || gaps.expired.length || gaps.toReplace.length) {
      throw new DomainError(
        'KYC_INCOMPLETE',
        'Votre dossier est incomplet. Ajoutez les documents manquants ou expirés avant de l’envoyer.',
        HttpStatus.UNPROCESSABLE_ENTITY,
        { ...gaps },
      );
    }
    if (file.status === KycStatus.Verified)
      return this.submitSupplement(user, file, current, client);
    const dossier = this.store.dossierOf(file);
    const started = applyRule(() => dossier.startReview(now));
    const routed = dossier.route(await this.verifier.assess(userId, current));
    const updated = await this.store.commit({
      file,
      dossier,
      transitions: [
        { ...started, actorId: userId },
        { ...routed, actorId: null },
      ],
      changes: {
        submittedAt: now,
        decidedAt: null,
        anomalies: await this.anomalies(user, current),
        requestedDocuments: [],
        userMessage: null,
        appealMessage: null,
      },
      documents: (manager) =>
        this.store.setDocumentStatus(
          manager,
          userId,
          [KycDocumentStatus.Draft],
          KycDocumentStatus.InReview,
        ),
    });
    await this.securityEvents.record({
      type: SecurityEventType.KycSubmitted,
      userId,
      client,
      metadata: { fileId: file.id },
    });
    await this.notifier.statusChanged(userId, routed);
    return this.toView(updated, user);
  }

  /** Pièce d'un nouveau rôle : examinée sans suspendre l'identité déjà vérifiée. */
  private async submitSupplement(
    user: User,
    file: KycFile,
    current: KycDocument[],
    client: ClientContext,
  ): Promise<KycFileView> {
    if (!hasDraft(current)) throw kycDocumentsLocked();
    const updated = await this.store.commit({
      file,
      dossier: this.store.dossierOf(file),
      transitions: [],
      changes: {
        submittedAt: new Date(),
        anomalies: await this.anomalies(user, current),
        userMessage: null,
      },
      documents: (manager) =>
        this.store.setDocumentStatus(
          manager,
          user.id,
          [KycDocumentStatus.Draft],
          KycDocumentStatus.InReview,
        ),
    });
    await this.securityEvents.record({
      type: SecurityEventType.KycSubmitted,
      userId: user.id,
      client,
      metadata: { fileId: file.id, supplement: true },
    });
    return this.toView(updated, user);
  }

  /** Recours sur un refus : les pièces refusées et les nouvelles pièces repartent en revue (MFC-02H). */
  async appeal(userId: string, message: string, client: ClientContext): Promise<KycFileView> {
    const user = await this.users.getById(userId);
    const file = await this.store.getOrCreate(userId);
    const dossier = this.store.dossierOf(file);
    const transition = applyRule(() => dossier.appeal(new Date()));
    const current = await this.store.currentDocuments(userId);
    const updated = await this.store.commit({
      file,
      dossier,
      transitions: [{ ...transition, actorId: userId, comment: message }],
      changes: { appealMessage: message, anomalies: await this.anomalies(user, current) },
      documents: (manager) =>
        this.store.setDocumentStatus(
          manager,
          userId,
          [KycDocumentStatus.Draft, KycDocumentStatus.Rejected],
          KycDocumentStatus.InReview,
        ),
    });
    await this.securityEvents.record({
      type: SecurityEventType.KycAppealed,
      userId,
      client,
      metadata: { fileId: file.id },
    });
    await this.notifier.statusChanged(userId, transition);
    return this.toView(updated, user);
  }

  private requiredFor(user: User): KycDocumentType[] {
    return requiredDocumentsFor(user.roles, this.store.requiredDocumentsPolicy());
  }

  private async anomalies(user: User, current: KycDocument[]): Promise<KycAnomaly[]> {
    const identity = current.find((doc) => doc.type === KycDocumentType.Identity);
    if (!identity) return [];
    const licence = current.find((doc) => doc.type === KycDocumentType.DrivingLicence);
    const duplicates = await Promise.all(
      [identity, licence].filter((doc) => !!doc).map((doc) => this.documents.hasDuplicate(doc)),
    );
    return detectAnomalies({
      profile: user,
      identity: {
        firstName: identity.firstName ?? '',
        lastName: identity.lastName ?? '',
        birthDate: identity.birthDate,
      },
      licence: licence
        ? { firstName: licence.firstName ?? '', lastName: licence.lastName ?? '' }
        : null,
      duplicateDocument: duplicates.some(Boolean),
    });
  }

  private async toView(file: KycFile, user: User): Promise<KycFileView> {
    const now = new Date();
    const current = await this.store.currentDocuments(user.id);
    const required = this.requiredFor(user);
    const gaps = submissionGaps(current, required, isoDate(now));
    const locked = !!file.lockedUntil && file.lockedUntil > now;
    const complete = !gaps.missing.length && !gaps.expired.length && !gaps.toReplace.length;
    const rejected = file.status === KycStatus.Rejected || file.status === KycStatus.RejectedFinal;
    const deadline = this.store.dossierOf(file).appealDeadline();
    return {
      status: file.status,
      requiredDocuments: required,
      documents: current.map(toDocumentView),
      gaps,
      canSubmit:
        (canStartReview(file.status) ||
          (file.status === KycStatus.Verified && hasDraft(current))) &&
        complete &&
        !locked,
      rejection: rejected && file.rejectionReason ? publicRejection(file.rejectionReason) : null,
      requestedDocuments: file.requestedDocuments,
      userMessage: file.userMessage,
      appeal: { allowed: !!deadline && deadline > now, deadline },
      lockedUntil: locked ? file.lockedUntil : null,
      submittedAt: file.submittedAt,
      verifiedAt: file.verifiedAt,
      expiresOn: file.expiresOn,
    };
  }
}
