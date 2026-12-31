import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingChange } from '../bookings/entities/booking-change.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { BookingContracts } from '../bookings/ports/booking-contracts.port';
import { KycDocument } from '../kyc/entities/kyc-document.entity';
import { KycModule } from '../kyc/kyc.module';
import { OtpModule } from '../otp/otp.module';
import { User } from '../users/entities/user.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { ContractAccessGuard } from './contract-access.guard';
import { ContractAdminService } from './contract-admin.service';
import { ContractArchiver } from './contract-archiver';
import { ContractFacts } from './contract-facts';
import { ContractGenerator } from './contract-generator';
import { ContractJournal } from './contract-journal';
import { ContractLifecycle } from './contract-lifecycle';
import { ContractNotifier } from './contract-notifier';
import { ContractQueryService } from './contract-query.service';
import { ContractSharingService } from './contract-sharing.service';
import { ContractSigningService } from './contract-signing.service';
import { ContractTemplatesService } from './contract-templates.service';
import { ContractStore } from './contract.store';
import { ContractDocument } from './entities/contract-document.entity';
import { ContractEvent } from './entities/contract-event.entity';
import { ContractShare } from './entities/contract-share.entity';
import { ContractSignature } from './entities/contract-signature.entity';
import { ContractTemplate } from './entities/contract-template.entity';
import { Contract } from './entities/contract.entity';

/**
 * Socle des contrats, importé par la Réservation : implémente son port BookingContracts sans
 * dépendre du module Réservation (lecture seule de ses entités).
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Contract,
      ContractDocument,
      ContractSignature,
      ContractEvent,
      ContractTemplate,
      ContractShare,
      Booking,
      BookingChange,
      Vehicle,
      User,
      KycDocument,
    ]),
    KycModule,
    OtpModule,
  ],
  providers: [
    ContractStore,
    ContractJournal,
    ContractFacts,
    ContractTemplatesService,
    ContractGenerator,
    ContractNotifier,
    ContractArchiver,
    ContractLifecycle,
    ContractAccessGuard,
    ContractQueryService,
    ContractSharingService,
    ContractSigningService,
    ContractAdminService,
    { provide: BookingContracts, useExisting: ContractLifecycle },
  ],
  exports: [
    BookingContracts,
    ContractQueryService,
    ContractSharingService,
    ContractSigningService,
    ContractAdminService,
    ContractTemplatesService,
  ],
})
export class ContractsCoreModule {}
