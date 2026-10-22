import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersCoreModule } from '../users/users-core.module';
import { AdminKycController } from './admin-kyc.controller';
import { KycDocument } from './entities/kyc-document.entity';
import { KycFile } from './entities/kyc-file.entity';
import { KycStatusHistory } from './entities/kyc-status-history.entity';
import { KycDocumentsService } from './kyc-documents.service';
import { KycExpiryService } from './kyc-expiry.service';
import { KycFileStore } from './kyc-file.store';
import { KycGate } from './kyc-gate';
import { KycNotifier } from './kyc-notifier';
import { KycReviewService } from './kyc-review.service';
import { KycService } from './kyc.service';
import { KycVerifier, ManualKycVerifier } from './kyc-verifier';
import { KycRequirementsController } from './kyc-requirements.controller';
import { MeKycController } from './me-kyc.controller';

@Module({
  imports: [TypeOrmModule.forFeature([KycFile, KycDocument, KycStatusHistory]), UsersCoreModule],
  controllers: [MeKycController, AdminKycController, KycRequirementsController],
  providers: [
    KycFileStore,
    KycDocumentsService,
    KycExpiryService,
    KycNotifier,
    KycService,
    KycReviewService,
    KycGate,
    { provide: KycVerifier, useClass: ManualKycVerifier },
  ],
  exports: [KycGate],
})
export class KycModule {}
