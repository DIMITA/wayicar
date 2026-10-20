import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Not, Repository } from 'typeorm';
import { conflict, notFound } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { User } from '../users/entities/user.entity';
import {
  KycDocumentStatus,
  KycDocumentType,
  RequiredDocumentsPolicy,
} from './domain/kyc-documents';
import { KycDossier, KycDossierState, KycPolicy, KycTransition } from './domain/kyc-dossier';
import { KycDocument } from './entities/kyc-document.entity';
import { KycFile } from './entities/kyc-file.entity';
import { KycStatusHistory } from './entities/kyc-status-history.entity';

export interface RecordedTransition extends KycTransition {
  /** null : décision du système. */
  actorId: string | null;
  reason?: string | null;
  comment?: string | null;
}

export interface KycCommit {
  file: KycFile;
  dossier: KycDossier;
  transitions: RecordedTransition[];
  changes?: Partial<KycFile>;
  documents?: (manager: EntityManager) => Promise<void>;
}

const TYPE_ORDER = Object.values(KycDocumentType);

export const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** Persistance du dossier KYC : statut, historique et copie sur users.kycStatus dans une transaction. */
@Injectable()
export class KycFileStore {
  constructor(
    @InjectRepository(KycFile) private readonly files: Repository<KycFile>,
    @InjectRepository(KycDocument) private readonly documents: Repository<KycDocument>,
    private readonly settings: SettingsService,
  ) {}

  policy(): KycPolicy {
    return {
      maxRejectionsBeforeFinal: this.settings.get('kyc.maxRejectionsBeforeFinal'),
      maxAppeals: this.settings.get('kyc.maxAppeals'),
      appealWindowDays: this.settings.get('kyc.appealWindowDays'),
      maxSelfieFailures: this.settings.get('kyc.maxSelfieFailures'),
      selfieFailureLockHours: this.settings.get('kyc.selfieFailureLockHours'),
    };
  }

  requiredDocumentsPolicy(): RequiredDocumentsPolicy {
    return {
      driver: this.settings.get('kyc.requiredDocuments.driver'),
      owner: this.settings.get('kyc.requiredDocuments.owner'),
    };
  }

  dossierOf(file: KycFile): KycDossier {
    return KycDossier.restore(file, this.policy());
  }

  findByUser(userId: string): Promise<KycFile | null> {
    return this.files.findOneBy({ userId });
  }

  async getOrCreate(userId: string): Promise<KycFile> {
    await this.files.createQueryBuilder().insert().values({ userId }).orIgnore().execute();
    return this.files.findOneByOrFail({ userId });
  }

  async getById(id: string): Promise<KycFile> {
    const file = await this.files.findOneBy({ id });
    if (!file) throw notFound('KYC_FILE_NOT_FOUND', 'Dossier KYC introuvable.');
    return file;
  }

  /** Documents en vigueur (hors versions remplacées), dans l'ordre identité, permis, selfie. */
  async currentDocuments(userId: string, manager?: EntityManager): Promise<KycDocument[]> {
    const repository = manager?.getRepository(KycDocument) ?? this.documents;
    const documents = await repository.findBy({
      userId,
      status: Not(KycDocumentStatus.Replaced),
    });
    return documents.sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
  }

  async setDocumentStatus(
    manager: EntityManager,
    userId: string,
    from: KycDocumentStatus[],
    to: KycDocumentStatus,
    types?: KycDocumentType[],
  ): Promise<void> {
    await manager.update(
      KycDocument,
      { userId, status: In(from), ...(types ? { type: In(types) } : {}) },
      {
        status: to,
        ...(to === KycDocumentStatus.Accepted || to === KycDocumentStatus.Rejected
          ? { reviewedAt: new Date() }
          : {}),
      },
    );
  }

  /** Le profil verrouille la date de naissance dès le dépôt : la pièce validée la complète. */
  async fillBirthDateFromIdentity(manager: EntityManager, userId: string): Promise<void> {
    await manager.query(
      `UPDATE users u SET "birthDate" = d."birthDate"
         FROM kyc_documents d
        WHERE u.id = $1 AND u."birthDate" IS NULL
          AND d."userId" = u.id AND d.type = $2 AND d.status = $3 AND d."birthDate" IS NOT NULL`,
      [userId, KycDocumentType.Identity, KycDocumentStatus.Accepted],
    );
  }

  /**
   * Garde de concurrence : la mise à jour n'aboutit que si le statut lu n'a pas changé entre-temps
   * (deux relecteurs sur le même dossier).
   */
  async commit({
    file,
    dossier,
    transitions,
    changes = {},
    documents,
  }: KycCommit): Promise<KycFile> {
    const state: KycDossierState = dossier.snapshot();
    await this.files.manager.transaction(async (manager) => {
      const result = await manager.update(
        KycFile,
        { id: file.id, status: file.status },
        { ...state, ...changes },
      );
      if (result.affected !== 1) {
        throw conflict(
          'KYC_STATUS_CHANGED',
          'Le dossier a été modifié entre-temps. Rechargez-le puis réessayez.',
        );
      }
      for (const transition of transitions) {
        await manager.insert(KycStatusHistory, {
          fileId: file.id,
          userId: file.userId,
          fromStatus: transition.from,
          toStatus: transition.to,
          actorId: transition.actorId,
          reason: transition.reason ?? null,
          comment: transition.comment ?? null,
        });
      }
      await manager.update(User, { id: file.userId }, { kycStatus: state.status });
      await documents?.(manager);
    });
    return this.getById(file.id);
  }

  history(fileId: string): Promise<KycStatusHistory[]> {
    return this.files.manager.find(KycStatusHistory, {
      where: { fileId },
      order: { occurredAt: 'ASC' },
    });
  }
}
