import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, hkdfSync } from 'node:crypto';
import { In, Not, Repository } from 'typeorm';
import { ClientContext } from '../../common/auth/auth-user';
import { DomainError } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { detectDocumentType, detectImageType } from '../../storage/image-type';
import { parseEncryptionKey } from '../../storage/private-file-encryption';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { SecurityEventType } from '../security-events/security-event.entity';
import { SecurityEventsService } from '../security-events/security-events.service';
import { UserStatus } from '../users/entities/user.entity';
import {
  canSupplement,
  checkDocumentDates,
  DocumentSide,
  hasRequiredLicenceCategory,
  KycDocumentStatus,
  KycDocumentType,
  requiredSides,
} from './domain/kyc-documents';
import { canStartReview, KycStatus } from './domain/kyc-status';
import { KycDocument } from './entities/kyc-document.entity';
import { KycFile } from './entities/kyc-file.entity';
import { applyRule, kycDocumentsLocked } from './kyc.errors';
import { DrivingLicenceDto, IdentityDocumentDto } from './kyc.dto';
import { isoDate, KycFileStore } from './kyc-file.store';
import { KycDocumentView, toDocumentView } from './kyc.view';

export interface UploadedSides {
  front?: Buffer;
  back?: Buffer;
}

type DocumentFields = Partial<
  Pick<
    KycDocument,
    | 'kind'
    | 'documentNumberHash'
    | 'documentNumberLast4'
    | 'issuingCountry'
    | 'nationality'
    | 'firstName'
    | 'lastName'
    | 'birthDate'
    | 'issueDate'
    | 'expiryDate'
    | 'issuingAuthority'
    | 'categories'
    | 'restrictions'
  >
>;

/** Dépôt des pièces : contrôles automatiques du MVP (type réel, taille, faces, dates, catégorie). */
@Injectable()
export class KycDocumentsService {
  private readonly hmacKey: Buffer;

  constructor(
    @InjectRepository(KycDocument) private readonly documents: Repository<KycDocument>,
    private readonly store: KycFileStore,
    private readonly storage: PrivateFileStorage,
    private readonly settings: SettingsService,
    private readonly securityEvents: SecurityEventsService,
    config: ConfigService,
  ) {
    const masterKey = parseEncryptionKey(config.getOrThrow<string>('PRIVATE_STORAGE_KEY'));
    this.hmacKey = Buffer.from(hkdfSync('sha256', masterKey, '', 'kyc-document-number', 32));
  }

  async uploadIdentity(
    userId: string,
    dto: IdentityDocumentDto,
    sides: UploadedSides,
    client: ClientContext,
  ): Promise<KycDocumentView> {
    await this.assertEditable(userId, KycDocumentType.Identity);
    this.assertSides(requiredSides(KycDocumentType.Identity, dto.kind), sides);
    this.assertDates(dto.issueDate ?? null, dto.expiryDate);
    return this.save(
      userId,
      KycDocumentType.Identity,
      {
        kind: dto.kind,
        ...this.documentNumber(KycDocumentType.Identity, dto.issuingCountry, dto.documentNumber),
        issuingCountry: dto.issuingCountry,
        nationality: dto.nationality ?? null,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        birthDate: dto.birthDate,
        issueDate: dto.issueDate ?? null,
        expiryDate: dto.expiryDate,
        issuingAuthority: dto.issuingAuthority?.trim() ?? null,
      },
      sides,
      client,
    );
  }

  async uploadDrivingLicence(
    userId: string,
    dto: DrivingLicenceDto,
    sides: UploadedSides,
    client: ClientContext,
  ): Promise<KycDocumentView> {
    await this.assertEditable(userId, KycDocumentType.DrivingLicence);
    this.assertSides(requiredSides(KycDocumentType.DrivingLicence), sides);
    this.assertDates(dto.issueDate, dto.expiryDate);
    const required = this.settings.get('kyc.requiredLicenceCategories');
    if (!hasRequiredLicenceCategory(dto.categories, required)) {
      throw new DomainError(
        'LICENCE_CATEGORY_INSUFFICIENT',
        `Votre permis doit comporter la catégorie ${required.join(' ou ')} pour louer une voiture.`,
        HttpStatus.UNPROCESSABLE_ENTITY,
        { required },
      );
    }
    return this.save(
      userId,
      KycDocumentType.DrivingLicence,
      {
        ...this.documentNumber(
          KycDocumentType.DrivingLicence,
          dto.issuingCountry,
          dto.documentNumber,
        ),
        issuingCountry: dto.issuingCountry,
        firstName: dto.firstName.trim(),
        lastName: dto.lastName.trim(),
        issueDate: dto.issueDate,
        expiryDate: dto.expiryDate,
        categories: [...new Set(dto.categories)],
        restrictions: dto.restrictions?.trim() || null,
      },
      sides,
      client,
    );
  }

  async uploadSelfie(
    userId: string,
    content: Buffer | undefined,
    client: ClientContext,
  ): Promise<KycDocumentView> {
    if (!content) throw new DomainError('FILE_REQUIRED', 'Prenez votre selfie puis réessayez.');
    await this.assertEditable(userId, KycDocumentType.Selfie);
    return this.save(userId, KycDocumentType.Selfie, {}, { front: content }, client);
  }

  /** Autre compte actif portant le même numéro de pièce (MFC-02A §6). */
  async hasDuplicate(document: KycDocument): Promise<boolean> {
    if (!document.documentNumberHash) return false;
    const count = await this.documents
      .createQueryBuilder('document')
      .innerJoin('document.user', 'owner')
      .where('document.documentNumberHash = :hash', { hash: document.documentNumberHash })
      .andWhere('document.userId <> :userId', { userId: document.userId })
      .andWhere('document.status NOT IN (:...statuses)', {
        statuses: [KycDocumentStatus.Replaced, KycDocumentStatus.Rejected],
      })
      .andWhere('owner.status <> :deleted', { deleted: UserStatus.Deleted })
      .getCount();
    return count > 0;
  }

  async findById(id: string): Promise<KycDocument | null> {
    return this.documents.findOneBy({ id });
  }

  readImage(document: KycDocument, side: DocumentSide): { key: string; mime: string } | null {
    if (side === 'FRONT') return { key: document.frontKey, mime: document.frontMime };
    return document.backKey && document.backMime
      ? { key: document.backKey, mime: document.backMime }
      : null;
  }

  private async save(
    userId: string,
    type: KycDocumentType,
    fields: DocumentFields,
    sides: UploadedSides,
    client: ClientContext,
  ): Promise<KycDocumentView> {
    const front = await this.storeImage(type, sides.front!);
    const back = sides.back ? await this.storeImage(type, sides.back) : null;
    const document = await this.documents.manager.transaction(async (manager) => {
      await manager.update(
        KycDocument,
        { userId, type, status: Not(In([KycDocumentStatus.Replaced])) },
        { status: KycDocumentStatus.Replaced },
      );
      return manager.save(
        manager.create(KycDocument, {
          userId,
          type,
          status: KycDocumentStatus.Draft,
          ...fields,
          frontKey: front.key,
          frontMime: front.mime,
          backKey: back?.key ?? null,
          backMime: back?.mime ?? null,
        }),
      );
    });
    await this.securityEvents.record({
      type: SecurityEventType.KycDocumentUploaded,
      userId,
      client,
      metadata: { documentType: type, documentId: document.id },
    });
    return toDocumentView(document);
  }

  private async storeImage(
    type: KycDocumentType,
    content: Buffer,
  ): Promise<{ key: string; mime: string }> {
    const maxBytes = this.settings.get('kyc.documentMaxBytes');
    if (content.length > maxBytes) {
      throw new DomainError(
        'FILE_TOO_LARGE',
        `Fichier trop volumineux (${Math.floor(maxBytes / 1_048_576)} Mo maximum). Compressez-le puis réessayez.`,
        HttpStatus.PAYLOAD_TOO_LARGE,
      );
    }
    const detected =
      type === KycDocumentType.Selfie ? detectImageType(content) : detectDocumentType(content);
    if (!detected) {
      throw new DomainError(
        'FILE_TYPE_UNSUPPORTED',
        type === KycDocumentType.Selfie
          ? 'Format de selfie non supporté. Utilisez JPEG, PNG ou WebP.'
          : 'Format non supporté. Utilisez une photo JPEG, PNG, WebP ou un PDF.',
        HttpStatus.UNSUPPORTED_MEDIA_TYPE,
      );
    }
    const key = await this.storage.save(
      `kyc-${type.toLowerCase().replace('_', '-')}`,
      detected.extension,
      content,
    );
    return { key, mime: detected.mime };
  }

  private async assertEditable(userId: string, type: KycDocumentType): Promise<KycFile> {
    const file = await this.store.getOrCreate(userId);
    if (file.status === KycStatus.Verified) {
      if (canSupplement(await this.store.currentDocuments(userId), type)) return file;
      throw kycDocumentsLocked();
    }
    if (!canStartReview(file.status)) throw kycDocumentsLocked();
    applyRule(() => this.store.dossierOf(file).startReview(new Date()));
    return file;
  }

  private assertSides(required: DocumentSide[], sides: UploadedSides): void {
    const missing = required.filter((side) => (side === 'FRONT' ? !sides.front : !sides.back));
    if (missing.length) {
      throw new DomainError(
        'KYC_DOCUMENT_SIDE_MISSING',
        missing.includes('FRONT')
          ? 'Ajoutez la photo du recto de votre document.'
          : 'Ajoutez la photo du verso de votre document.',
        HttpStatus.BAD_REQUEST,
        { sides: missing },
      );
    }
  }

  private assertDates(issueDate: string | null, expiryDate: string): void {
    const violations = checkDocumentDates({ issueDate, expiryDate }, isoDate(new Date()));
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

  /** Le numéro complet n'est jamais stocké : empreinte HMAC pour les doublons, 4 derniers caractères pour l'affichage. */
  private documentNumber(type: KycDocumentType, country: string, raw: string): DocumentFields {
    const normalized = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return {
      documentNumberHash: createHmac('sha256', this.hmacKey)
        .update(`kyc-document-number:${type}:${country}:${normalized}`)
        .digest('hex'),
      documentNumberLast4: normalized.slice(-4),
    };
  }
}
