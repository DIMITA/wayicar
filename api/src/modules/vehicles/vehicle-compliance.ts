import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { SettingsService } from '../../settings/settings.service';
import { KycStatus } from '../kyc/domain/kyc-status';
import { User } from '../users/entities/user.entity';
import { isoDate } from '../kyc/kyc-file.store';
import { missingFields, technicalIssues } from './domain/vehicle-details';
import {
  currentDocumentOf,
  DocumentGaps,
  documentGaps,
  holderMatches,
  requiredDocumentTypes,
  VehicleDocumentStatus,
  VehicleDocumentType,
} from './domain/vehicle-documents';
import { publicationReadiness, Readiness } from './domain/vehicle-lifecycle';
import { COUNTED_PHOTO_STATUSES } from './domain/vehicle-photos';
import { VehicleDocument } from './entities/vehicle-document.entity';
import { VehiclePhoto } from './entities/vehicle-photo.entity';
import { Vehicle } from './entities/vehicle.entity';
import { toDetails } from './vehicle-details.mapper';

export interface DocumentSituation {
  documents: VehicleDocument[];
  required: VehicleDocumentType[];
  holderIsOwner: boolean;
  gaps: DocumentGaps;
}

/** Contrôles de conformité d'une fiche : champs, documents (BR-02), photos, KYC du propriétaire. */
@Injectable()
export class VehicleCompliance {
  constructor(
    @InjectRepository(VehicleDocument) private readonly documents: Repository<VehicleDocument>,
    @InjectRepository(VehiclePhoto) private readonly photos: Repository<VehiclePhoto>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly settings: SettingsService,
  ) {}

  async documentSituation(vehicle: Vehicle, now = new Date()): Promise<DocumentSituation> {
    const documents = await this.documents.find({
      where: { vehicleId: vehicle.id, status: Not(VehicleDocumentStatus.Replaced) },
      order: { createdAt: 'DESC' },
    });
    const owner = await this.users.findOneByOrFail({ id: vehicle.ownerId });
    const registration = currentDocumentOf(documents, VehicleDocumentType.Registration);
    const holderIsOwner = holderMatches(registration?.holderName ?? null, owner);
    const required = requiredDocumentTypes(
      this.settings.get('vehicles.requiredDocuments'),
      holderIsOwner,
    );
    return {
      documents,
      required,
      holderIsOwner,
      gaps: documentGaps(documents, required, isoDate(now)),
    };
  }

  countPhotos(vehicleId: string): Promise<number> {
    return this.photos.countBy({ vehicleId, status: In(COUNTED_PHOTO_STATUSES) });
  }

  async readiness(
    vehicle: Vehicle,
    stage: 'SUBMIT' | 'APPROVE',
    now = new Date(),
  ): Promise<Readiness> {
    const details = toDetails(vehicle);
    const { gaps } = await this.documentSituation(vehicle, now);
    return publicationReadiness(
      {
        missingFields: missingFields(details, {
          vinRequired: this.settings.get('vehicles.vinRequired'),
          descriptionMinLength: this.settings.get('vehicles.descriptionMinLength'),
        }),
        technicalIssues: technicalIssues(details, now),
        documents: gaps,
        photoCount: await this.countPhotos(vehicle.id),
        minPhotos: this.settings.get('vehicles.minPhotos'),
      },
      stage,
    );
  }

  /** Tous les documents obligatoires validés et en cours de validité. */
  async documentsValid(vehicle: Vehicle, now = new Date()): Promise<boolean> {
    const { gaps } = await this.documentSituation(vehicle, now);
    return Object.values(gaps).every((types: unknown[]) => !types.length);
  }

  async ownerVerified(vehicle: Vehicle): Promise<boolean> {
    const owner = await this.users.findOneBy({ id: vehicle.ownerId });
    return owner?.kycStatus === KycStatus.Verified;
  }
}
