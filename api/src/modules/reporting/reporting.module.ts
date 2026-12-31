import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalyticsService } from './analytics.service';
import { PlatformReportSchedule } from './entities/platform-report-schedule.entity';
import { PlatformReportsService } from './platform-reports.service';
import { ReportingController } from './reporting.controller';

@Module({
  imports: [TypeOrmModule.forFeature([PlatformReportSchedule])],
  controllers: [ReportingController],
  providers: [PlatformReportsService, AnalyticsService],
})
export class ReportingModule {}
