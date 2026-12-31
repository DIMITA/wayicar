import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking } from '../bookings/entities/booking.entity';
import { Reputation } from '../reviews/entities/reputation.entity';
import { Review } from '../reviews/entities/review.entity';
import { VehiclePhoto } from '../vehicles/entities/vehicle-photo.entity';
import { VehiclePriceRule } from '../vehicles/entities/vehicle-price-rule.entity';
import { Vehicle } from '../vehicles/entities/vehicle.entity';
import { VehiclesModule } from '../vehicles/vehicles.module';
import {
  OwnerAdviceDecision,
  OwnerDashboardPreferences,
  OwnerReport,
  OwnerReportSchedule,
} from './entities/owner-insights.entity';
import { OwnerAdviceService } from './owner-advice.service';
import { OwnerDashboardService } from './owner-dashboard.service';
import { OwnerFacts } from './owner-facts';
import { OwnerInsightsController } from './owner-insights.controller';
import { OwnerReportsService } from './owner-reports.service';
import { OwnerReviewsService } from './owner-reviews.service';
import { OwnerStatisticsService } from './owner-statistics.service';
import { ReportTables } from './report-tables';

/** Pilotage de l'activité du propriétaire (MFC-12). */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      OwnerDashboardPreferences,
      OwnerAdviceDecision,
      OwnerReport,
      OwnerReportSchedule,
      Booking,
      Reputation,
      Review,
      Vehicle,
      VehiclePhoto,
      VehiclePriceRule,
    ]),
    VehiclesModule,
  ],
  controllers: [OwnerInsightsController],
  providers: [
    OwnerFacts,
    OwnerStatisticsService,
    OwnerDashboardService,
    OwnerAdviceService,
    OwnerReportsService,
    OwnerReviewsService,
    ReportTables,
  ],
})
export class InsightsModule {}
