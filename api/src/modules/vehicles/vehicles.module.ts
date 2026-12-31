import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsCoreModule } from '../bookings/bookings-core.module';
import { KycModule } from '../kyc/kyc.module';
import { User } from '../users/entities/user.entity';
import { AdminVehiclesController } from './admin-vehicles.controller';
import { VehicleBlock } from './entities/vehicle-block.entity';
import { VehicleDocument } from './entities/vehicle-document.entity';
import { VehicleHistory } from './entities/vehicle-history.entity';
import { VehicleMaintenance } from './entities/vehicle-maintenance.entity';
import { VehiclePromoCode } from './entities/vehicle-promo-code.entity';
import { VehicleServicePlan } from './entities/vehicle-service-plan.entity';
import { VehiclePhoto } from './entities/vehicle-photo.entity';
import { VehiclePriceRule } from './entities/vehicle-price-rule.entity';
import { Vehicle } from './entities/vehicle.entity';
import { MeVehicleCalendarController } from './me-vehicle-calendar.controller';
import {
  CalendarFeedController,
  MeVehiclePlanningController,
  PromoCodesController,
} from './me-vehicle-planning.controller';
import { MeVehicleMediaController } from './me-vehicle-media.controller';
import { MeVehiclesController } from './me-vehicles.controller';
import { PublicVehiclesController } from './public-vehicles.controller';
import { VehicleCalendarService } from './vehicle-calendar.service';
import { VehicleCompliance } from './vehicle-compliance';
import { VehicleDocumentsService } from './vehicle-documents.service';
import { VehicleExpiryService } from './vehicle-expiry.service';
import { VehicleLifecycleService } from './vehicle-lifecycle.service';
import { VehicleMaintenanceService } from './vehicle-maintenance.service';
import { VehicleModerationService } from './vehicle-moderation.service';
import { VehicleNotifier } from './vehicle-notifier';
import { VehiclePhotoFiles } from './vehicle-photo-files';
import { VehiclePhotosService } from './vehicle-photos.service';
import { VehiclePricingService } from './vehicle-pricing.service';
import { VehicleCalendarSyncService } from './vehicle-calendar-sync.service';
import { VehiclePromoCodesService } from './vehicle-promo-codes.service';
import { VehicleServicePlansService } from './vehicle-service-plans.service';
import { VehicleStore } from './vehicle.store';
import { VehicleViews } from './vehicle-views';
import { VehiclesService } from './vehicles.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Vehicle,
      VehicleDocument,
      VehiclePhoto,
      VehicleBlock,
      VehicleMaintenance,
      VehiclePriceRule,
      VehicleHistory,
      VehiclePromoCode,
      VehicleServicePlan,
      User,
    ]),
    KycModule,
    BookingsCoreModule,
  ],
  controllers: [
    PublicVehiclesController,
    MeVehiclesController,
    MeVehicleMediaController,
    MeVehicleCalendarController,
    MeVehiclePlanningController,
    PromoCodesController,
    CalendarFeedController,
    AdminVehiclesController,
  ],
  providers: [
    VehicleStore,
    VehicleCompliance,
    VehicleViews,
    VehicleNotifier,
    VehiclesService,
    VehicleDocumentsService,
    VehiclePhotosService,
    VehiclePhotoFiles,
    VehicleCalendarService,
    VehiclePricingService,
    VehicleMaintenanceService,
    VehicleModerationService,
    VehicleLifecycleService,
    VehicleExpiryService,
    VehicleCalendarSyncService,
    VehiclePromoCodesService,
    VehicleServicePlansService,
  ],
  exports: [
    BookingsCoreModule,
    VehicleCalendarService,
    VehiclePricingService,
    VehicleViews,
    VehicleStore,
    VehicleCompliance,
    VehicleNotifier,
    VehiclesService,
    VehiclePromoCodesService,
    VehicleServicePlansService,
  ],
})
export class VehiclesModule {}
