import { Injectable } from '@nestjs/common';
import { KycStatus } from './domain/kyc-status';
import { KycDocument } from './entities/kyc-document.entity';

export type KycAssessment = KycStatus.ManualReview | KycStatus.InfoRequired;

/**
 * Contrôles automatiques d'un dossier transmis (OCR, authenticité, face match, liveness).
 * Phase 1 : KYC manuel, tout dossier complet part en revue manuelle. Un fournisseur
 * (Smile Identity, phase 2) remplacera ce provider.
 */
export abstract class KycVerifier {
  abstract assess(userId: string, documents: KycDocument[]): Promise<KycAssessment>;
}

@Injectable()
export class ManualKycVerifier extends KycVerifier {
  assess(): Promise<KycAssessment> {
    return Promise.resolve(KycStatus.ManualReview);
  }
}
