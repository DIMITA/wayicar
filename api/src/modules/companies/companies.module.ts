import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentsCoreModule } from '../payments/payments-core.module';
import { UsersCoreModule } from '../users/users-core.module';
import { AdminCompaniesController, CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';
import { CompanySpendingService } from './company-spending.service';
import { Company, CompanyEvent, CompanyMember } from './entities/company.entity';

@Module({
  imports: [
    PaymentsCoreModule,
    TypeOrmModule.forFeature([Company, CompanyMember, CompanyEvent]),
    UsersCoreModule,
  ],
  controllers: [CompaniesController, AdminCompaniesController],
  providers: [CompaniesService, CompanySpendingService],
})
export class CompaniesModule {}
