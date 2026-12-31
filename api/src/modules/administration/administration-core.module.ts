import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { ApprovalsService } from './approvals.service';
import { AdminApproval } from './entities/approval.entity';
import { EvidenceHold } from './entities/evidence-hold.entity';
import { EvidenceHoldsService } from './evidence-holds.service';

/** Double validation et gel de preuves, appelés par tous les modules. */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([AdminApproval, EvidenceHold, User])],
  providers: [ApprovalsService, EvidenceHoldsService],
  exports: [ApprovalsService, EvidenceHoldsService],
})
export class AdministrationCoreModule {}
