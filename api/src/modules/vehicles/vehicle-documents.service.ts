import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, Not, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { DomainError, notFound } from '../../common/errors/domain-error';
import { NotificationTemplate } from '../../notifications/templates';
import { SettingsService } from '../../settings/settings.service';
import { detectDocumentType } from '../../storage/image-type';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { isoDate } from '../kyc/kyc-file.store';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import {
  checkVehicleDocumentDates,
  VehicleDocumentStatus,
  VehicleDocumentType,
} from './domain/vehicle-documents';
import { VehicleAction, VehicleStatus } from './domain/vehicle-status';
import { VehicleDocument } from './entities/vehicle-document.entity';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleCompliance } from './vehicle-compliance';
import { VehicleNotifier, VehicleDecisionReason } from './vehicle-notifier';
import { VehicleStore } from './vehicle.store';
import { DocumentRejectionReason, VehicleDocumentDto } from './vehicles.dto';
import { vehicleLocked } from './vehicles.errors';
import { DocumentView, toDocumentView } from './vehicles.view';

export interface UploadedSides {
  front?: Buffer;
  back?: Buffer;
}

export type DocumentSide = 'FRONT' | 'BACK';

const REJECTION_MESSAGES: Record<DocumentRejectionReason, string> = {
  [DocumentRejectionReason.Unreadable]: 'Le document est illisible ou incomplet.',
  [DocumentRejectionReason.Expired]: 'Le document est expiré.',
  [DocumentRejectionReason.Inconsistent]:
    'Les informations du document ne correspondent pas au véhicule.',
  [DocumentRejectionReason.HolderMismatch]:
    'Le titulaire du document ne correspond pas à votre identité : joignez un mandat du propriétaire.',
  [DocumentRejectionReason.Forged]:
    'Nous ne pouvons pas valider ce document. Contactez le support Wayicar.',
  [DocumentRejectionReason.WrongDocument]: 'Le fichier envoyé n’est pas le document demandé.',
};

const LIVE = [VehicleDocumentStatus.InReview, VehicleDocumentStatus.Accepted];

/**
 * Documents du véhicule (MFC-03B, MFC-02E) : dépôt chiffré, versions, revue par l'administration,
 * suspension automatique à l'expiration.
 */
@Injectable()
export class VehicleDocumentsService {
  constructor(
    @InjectRepository(VehicleDocument) private readonly documents: Repository<VehicleDocument>,
    private readonly store: VehicleStore,
    private readonly compliance: VehicleCompliance,
    private readonly storage: PrivateFileStorage,
    private readonly notifier: VehicleNotifier,
    private readonly settings: SettingsService,
    private readonly securityEvents: SecurityEventsService,
  ) {}

  async upload(
    ownerId: string,
    vehicleId: string,
    dto: VehicleDocumentDto,
    sides: UploadedSides,
  ): Promise<DocumentView> {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    if ([VehicleStatus.Archived, VehicleStatus.Deleted].includes(vehicle.status)) {
      throw vehicleLocked();
    }
    if (!sides.front) {
      throw new DomainError('FILE_REQUIRED', 'Ajoutez la photo ou le PDF du document.');
    }
    this.assertFields(dto);
    const front = await this.storeFile(sides.front);
    const back = sides.back ? await this.storeFile(sides.back) : null;
    const document = await this.documents.manager.transaction(async (manager) => {
      // Un nouveau dépôt remplace la version encore en analyse ; la version validée reste en vigueur.
      await manager.update(
        VehicleDocument,
        {
          vehicleId,
          type: dto.type,
          status: In([VehicleDocumentStatus.InReview, VehicleDocumentStatus.Rejected]),
        },
        { status: VehicleDocumentStatus.Replaced },
      );
      return manager.save(
        manager.create(VehicleDocument, {
          vehicleId,
          type: dto.type,
          status: VehicleDocumentStatus.InReview,
          documentNumber: dto.documentNumber ?? null,
          holderName: dto.holderName ?? null,
          issueDate: dto.issueDate ?? null,
          expiryDate: dto.expiryDate ?? null,
          issuingAuthority: dto.issuingAuthority ?? null,
          frontKey: front.key,
          frontMime: front.mime,
          backKey: back?.key ?? null,
          backMime: back?.mime ?? null,
          uploadedBy: ownerId,
        }),
      );
    });
    await this.store.record(vehicle, {
      action: 'DOCUMENT_UPLOADED',
      actorId: ownerId,
      details: { documentId: document.id, type: dto.type },
    });
    await this.notifier.document(vehicle, NotificationTemplate.VehicleDocumentReceived, dto.type);
    return this.view(document);
  }

  async list(ownerId: string, vehicleId: string): Promise<DocumentView[]> {
    await this.store.getOwned(ownerId, vehicleId);
    return this.listAll(vehicleId);
  }

  async listAll(vehicleId: string): Promise<DocumentView[]> {
    const documents = await this.documents.find({
      where: { vehicleId },
      order: { createdAt: 'DESC' },
    });
    return documents.map((document) => this.view(document));
  }

  /** Seule une version non validée peut être retirée par le propriétaire (MFC-03B §10). */
  async remove(ownerId: string, vehicleId: string, documentId: string): Promise<void> {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const document = await this.find(vehicleId, documentId);
    if (
      ![VehicleDocumentStatus.InReview, VehicleDocumentStatus.Rejected].includes(document.status)
    ) {
      throw new DomainError(
        'VEHICLE_DOCUMENT_LOCKED',
        'Un document validé est conservé pour l’historique : déposez une nouvelle version pour le remplacer.',
        HttpStatus.CONFLICT,
      );
    }
    await this.documents.update({ id: document.id }, { status: VehicleDocumentStatus.Replaced });
    await this.store.record(vehicle, {
      action: 'DOCUMENT_WITHDRAWN',
      actorId: ownerId,
      details: { documentId, type: document.type },
    });
  }

  async ownerFile(ownerId: string, vehicleId: string, documentId: string, side: DocumentSide) {
    await this.store.getOwned(ownerId, vehicleId);
    return this.readFile(await this.find(vehicleId, documentId), side);
  }

  /** Lecture par le back-office : chaque accès est journalisé. */
  async staffFile(actorId: string, documentId: string, side: DocumentSide, client: ClientContext) {
    const document = await this.documents.findOneBy({ id: documentId });
    if (!document) throw this.notFound();
    const file = await this.readFile(document, side);
    const vehicle = await this.store.getById(document.vehicleId);
    await this.securityEvents.record({
      type: SecurityEventType.VehicleDocumentViewed,
      userId: vehicle.ownerId,
      actorId,
      client,
      metadata: { vehicleId: vehicle.id, documentId, documentType: document.type, side },
    });
    return file;
  }

  async accept(actorId: string, documentId: string): Promise<DocumentView> {
    const document = await this.pending(documentId);
    const vehicle = await this.store.getById(document.vehicleId);
    await this.documents.manager.transaction(async (manager) => {
      await manager.update(
        VehicleDocument,
        {
          vehicleId: document.vehicleId,
          type: document.type,
          status: In(LIVE),
          createdAt: LessThan(document.createdAt),
        },
        { status: VehicleDocumentStatus.Replaced },
      );
      await manager.update(
        VehicleDocument,
        { id: document.id },
        { status: VehicleDocumentStatus.Accepted, reviewedBy: actorId, reviewedAt: new Date() },
      );
    });
    await this.store.record(vehicle, {
      action: 'DOCUMENT_ACCEPTED',
      actorId,
      details: { documentId, type: document.type },
    });
    await this.notifier.document(
      vehicle,
      NotificationTemplate.VehicleDocumentAccepted,
      document.type,
    );
    await this.reinstateIfCompliant(vehicle);
    return this.view(await this.documents.findOneByOrFail({ id: documentId }));
  }

  async reject(
    actorId: string,
    documentId: string,
    reason: DocumentRejectionReason,
    message: string,
  ): Promise<DocumentView> {
    const document = await this.pending(documentId);
    const vehicle = await this.store.getById(document.vehicleId);
    await this.documents.update(
      { id: documentId },
      {
        status: VehicleDocumentStatus.Rejected,
        rejectionReason: reason,
        reviewMessage: message,
        reviewedBy: actorId,
        reviewedAt: new Date(),
      },
    );
    await this.store.record(vehicle, {
      action: 'DOCUMENT_REJECTED',
      actorId,
      reason,
      comment: message,
      details: { documentId, type: document.type },
    });
    await this.notifier.document(
      vehicle,
      NotificationTemplate.VehicleDocumentRejected,
      document.type,
      {
        reason: REJECTION_MESSAGES[reason],
        message,
      },
    );
    return this.view(await this.documents.findOneByOrFail({ id: documentId }));
  }

  /** Le support peut demander un remplacement sans pouvoir refuser (MFC-03B §10). */
  async requestReplacement(actorId: string, documentId: string, message: string) {
    const document = await this.documents.findOneBy({
      id: documentId,
      status: Not(VehicleDocumentStatus.Replaced),
    });
    if (!document) throw this.notFound();
    const vehicle = await this.store.getById(document.vehicleId);
    await this.documents.update(
      { id: documentId },
      { replacementRequestedAt: new Date(), reviewMessage: message },
    );
    await this.store.record(vehicle, {
      action: 'DOCUMENT_REPLACEMENT_REQUESTED',
      actorId,
      comment: message,
      details: { documentId, type: document.type },
    });
    await this.notifier.document(
      vehicle,
      NotificationTemplate.VehicleDocumentReplacementRequested,
      document.type,
      { message },
    );
    return this.view(await this.documents.findOneByOrFail({ id: documentId }));
  }

  /** Une annonce suspendue pour documents expirés revient en ligne dès qu'ils sont validés. */
  async reinstateIfCompliant(vehicle: Vehicle): Promise<void> {
    const current = await this.store.getById(vehicle.id);
    if (
      current.status !== VehicleStatus.Suspended ||
      current.statusReason !== VehicleDecisionReason.DocumentsExpired ||
      !(await this.compliance.documentsValid(current))
    ) {
      return;
    }
    const { vehicle: reinstated } = await this.store.transition({
      vehicle: current,
      action: VehicleAction.Reinstate,
      actorId: null,
      details: { trigger: 'DOCUMENTS_RENEWED' },
    });
    await this.notifier.statusChanged(reinstated, VehicleAction.Reinstate);
  }

  view(document: VehicleDocument): DocumentView {
    return toDocumentView(
      document,
      isoDate(new Date()),
      this.settings.get('vehicles.documentExpiryReminderDays'),
    );
  }

  private assertFields(dto: VehicleDocumentDto): void {
    if (dto.type === VehicleDocumentType.Registration && !dto.holderName) {
      throw new DomainError(
        'HOLDER_NAME_REQUIRED',
        'Indiquez le nom du titulaire inscrit sur la carte grise.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    if (
      this.settings.get('vehicles.documentsRequiringExpiry').includes(dto.type) &&
      !dto.expiryDate
    ) {
      throw new DomainError(
        'DOCUMENT_EXPIRY_REQUIRED',
        'Indiquez la date d’expiration de ce document.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const violations = checkVehicleDocumentDates(
      { issueDate: dto.issueDate ?? null, expiryDate: dto.expiryDate ?? null },
      isoDate(new Date()),
    );
    if (violations.includes('EXPIRED')) {
      throw new DomainError(
        'DOCUMENT_EXPIRED',
        'Ce document est expiré. Envoyez un document en cours de validité.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    if (violations.length) {
      throw new DomainError(
        'DOCUMENT_DATES_INVALID',
        'Les dates du document sont incohérentes. Vérifiez les dates de délivrance et d’expiration.',
        HttpStatus.UNPROCESSABLE_ENTITY,
        { violations },
      );
    }
  }

  private async storeFile(content: Buffer): Promise<{ key: string; mime: string }> {
    const maxBytes = this.settings.get('vehicles.documentMaxBytes');
    if (content.length > maxBytes) {
      throw new DomainError(
        'FILE_TOO_LARGE',
        `Fichier trop volumineux (${Math.floor(maxBytes / 1_048_576)} Mo maximum). Compressez-le puis réessayez.`,
        HttpStatus.PAYLOAD_TOO_LARGE,
      );
    }
    const detected = detectDocumentType(content);
    if (!detected) {
      throw new DomainError(
        'FILE_TYPE_UNSUPPORTED',
        'Format non supporté. Utilisez une photo JPEG, PNG, WebP ou un PDF.',
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      );
    }
    const key = await this.storage.save('vehicle-documents', detected.extension, content);
    return { key, mime: detected.mime };
  }

  private async readFile(document: VehicleDocument, side: DocumentSide) {
    const key = side === 'FRONT' ? document.frontKey : document.backKey;
    const mime = side === 'FRONT' ? document.frontMime : document.backMime;
    if (!key || !mime) throw this.notFound();
    return { content: await this.storage.read(key), mime };
  }

  private async find(vehicleId: string, documentId: string): Promise<VehicleDocument> {
    const document = await this.documents.findOneBy({ id: documentId, vehicleId });
    if (!document) throw this.notFound();
    return document;
  }

  private async pending(documentId: string): Promise<VehicleDocument> {
    const document = await this.documents.findOneBy({ id: documentId });
    if (!document) throw this.notFound();
    if (document.status !== VehicleDocumentStatus.InReview) {
      throw new DomainError(
        'VEHICLE_DOCUMENT_ALREADY_REVIEWED',
        'Ce document a déjà été traité ou remplacé.',
        HttpStatus.CONFLICT,
      );
    }
    return document;
  }

  private notFound() {
    return notFound('VEHICLE_DOCUMENT_NOT_FOUND', 'Document introuvable.');
  }
}
