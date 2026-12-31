import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersCoreModule } from '../users/users-core.module';
import { AdminCompaniesController, CompaniesController } from './companies.controller';
import { CompaniesService } from './companies.service';
import { CompanySpendingService } from './company-spending.service';
import { Company, CompanyEvent, CompanyMember } from './entities/company.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Company, CompanyMember, CompanyEvent]), UsersCoreModule],
  controllers: [CompaniesController, AdminCompaniesController],
  providers: [CompaniesService, CompanySpendingService],
})
export class CompaniesModule {}
