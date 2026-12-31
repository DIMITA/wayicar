import { HttpStatus, Injectable } from '@nestjs/common';
import { Clock } from '../../common/clock/clock';
import { DomainError } from '../../common/errors/domain-error';
import { KycDocumentStatus, KycDocumentType } from './domain/kyc-documents';
import { grantsVerifiedAccess, KycStatus } from './domain/kyc-status';
import { KycExpiryService } from './kyc-expiry.service';
import { isoDate, KycFileStore } from './kyc-file.store';

export enum KycPurpose {
  Booking = 'BOOKING',
  Listing = 'LISTING',
  /** Retrait du wallet : identité vérifiée, sans permis (MFC-06B §6). */
  Withdrawal = 'WITHDRAWAL',
}

const MESSAGES: Record<KycPurpose, string> = {
  [KycPurpose.Booking]:
    'Vérifiez votre identité et votre permis de conduire pour réserver un véhicule.',
  [KycPurpose.Listing]: 'Vérifiez votre identité pour publier un véhicule.',
  [KycPurpose.Withdrawal]: 'Vérifiez votre identité pour retirer de l’argent de votre wallet.',
};

/**
 * Point de contrôle KYC des autres modules : réservation (MFC-05) et publication (MFC-03).
 * RM-004, RG-KYC-01 à 03 : KYC validé et pièces requises valides à la date du jour.
 */
@Injectable()
export class KycGate {
  constructor(
    private readonly store: KycFileStore,
    private readonly expiry: KycExpiryService,
    private readonly clock: Clock,
  ) {}

  async assertVerified(userId: string, purpose: KycPurpose): Promise<void> {
    const now = this.clock.now();
    const found = await this.store.findByUser(userId);
    const file = found ? await this.expiry.refresh(found, now) : null;
    const status = file?.status ?? KycStatus.NotStarted;
    if (!grantsVerifiedAccess(status)) throw this.required(purpose, status, []);

    const policy = this.store.requiredDocumentsPolicy();
    const required = purpose === KycPurpose.Booking ? policy.driver : policy.owner;
    const today = isoDate(now);
    const valid = (await this.store.currentDocuments(userId)).filter(
      (doc) =>
        doc.status === KycDocumentStatus.Accepted && (!doc.expiryDate || doc.expiryDate >= today),
    );
    const missing = required.filter((type) => !valid.some((doc) => doc.type === type));
    if (missing.length) throw this.required(purpose, status, missing);
  }

  private required(purpose: KycPurpose, status: KycStatus, missingDocuments: KycDocumentType[]) {
    return new DomainError('KYC_REQUIRED', MESSAGES[purpose], HttpStatus.FORBIDDEN, {
      status,
      purpose,
      missingDocuments,
    });
  }
}
