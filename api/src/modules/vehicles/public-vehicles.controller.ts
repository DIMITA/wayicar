import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Public } from '../../common/auth/auth-user';
import { SettingsService } from '../../settings/settings.service';
import { isPubliclyVisible } from './domain/vehicle-status';
import { Energy, Transmission } from './domain/vehicle-details';
import { VehicleDocumentType } from './domain/vehicle-documents';
import { OptionUnit } from './domain/vehicle-features';
import { MaintenanceType } from './domain/vehicle-maintenance';
import { PhotoAngle } from './domain/vehicle-photos';
import { VehicleCalendarService } from './vehicle-calendar.service';
import { VehiclePricingService } from './vehicle-pricing.service';
import { VehicleStore } from './vehicle.store';
import { VehicleViews } from './vehicle-views';
import { VehiclePeriodQueryDto, QuoteQueryDto } from './vehicles.dto';
import { vehicleNotFound } from './vehicles.errors';

const Id = () => Param('id', ParseUUIDPipe);

/** Fiche publique, disponibilités et simulation de prix d'une annonce publiée. */
@Controller('vehicles')
@Public()
export class PublicVehiclesController {
  constructor(
    private readonly store: VehicleStore,
    private readonly views: VehicleViews,
    private readonly calendar: VehicleCalendarService,
    private readonly pricing: VehiclePricingService,
    private readonly settings: SettingsService,
  ) {}

  /** Référentiels pour les formulaires de l'app (MFC-03F §11 : catalogue configurable). */
  @Get('catalog')
  catalog() {
    const get = this.settings.get.bind(this.settings);
    return {
      categories: get('vehicles.categories'),
      energies: Object.values(Energy),
      transmissions: Object.values(Transmission),
      countries: get('vehicles.allowedCountries'),
      equipment: get('vehicles.equipmentCatalog'),
      options: get('vehicles.optionCatalog'),
      optionUnits: Object.values(OptionUnit),
      photoAngles: Object.values(PhotoAngle),
      documentTypes: Object.values(VehicleDocumentType),
      requiredDocuments: get('vehicles.requiredDocuments'),
      documentsRequiringExpiry: get('vehicles.documentsRequiringExpiry'),
      maintenanceTypes: Object.values(MaintenanceType).filter(
        (type) => type !== MaintenanceType.AdministrativeImmobilisation,
      ),
      limits: {
        minPhotos: get('vehicles.minPhotos'),
        maxPhotos: get('vehicles.maxPhotos'),
        photoMaxBytes: get('vehicles.photoMaxBytes'),
        documentMaxBytes: get('vehicles.documentMaxBytes'),
        minDailyPrice: get('vehicles.minDailyPrice'),
        maxDailyPrice: get('vehicles.maxDailyPrice'),
        minDepositAmount: get('vehicles.minDepositAmount'),
        maxDepositAmount: get('vehicles.maxDepositAmount'),
        maxDiscountPercent: get('vehicles.maxDiscountPercent'),
        weeklyDiscountMinDays: get('vehicles.weeklyDiscountMinDays'),
        monthlyDiscountMinDays: get('vehicles.monthlyDiscountMinDays'),
        descriptionMinLength: get('vehicles.descriptionMinLength'),
        calendarHorizonDays: get('vehicles.calendarHorizonDays'),
        halfDayMaxHours: get('vehicles.halfDayMaxHours'),
        maxDeliveryRadiusKm: get('vehicles.maxDeliveryRadiusKm'),
        maxDeliveryFee: get('vehicles.maxDeliveryFee'),
      },
    };
  }

  @Get(':id')
  async detail(@Id() id: string) {
    const vehicle = await this.store.getById(id);
    if (!isPubliclyVisible(vehicle.status)) throw vehicleNotFound();
    return this.views.public(vehicle);
  }

  @Get(':id/availability')
  availability(@Id() id: string, @Query() query: VehiclePeriodQueryDto) {
    return this.calendar.publicAvailability(id, query);
  }

  @Get(':id/quote')
  quote(@Id() id: string, @Query() query: QuoteQueryDto) {
    return this.pricing.publicQuote(id, query);
  }
}
