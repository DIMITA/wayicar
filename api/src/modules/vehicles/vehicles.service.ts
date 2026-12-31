import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { DomainError } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { KycGate, KycPurpose } from '../kyc/kyc-gate';
import {
  changedFields,
  isValidVin,
  normalizePlate,
  normalizeVin,
  technicalIssues,
} from './domain/vehicle-details';
import { unknownCodes, validateOptions } from './domain/vehicle-features';
import { isEditableByOwner, VehicleAction, VehicleStatus } from './domain/vehicle-status';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleCompliance } from './vehicle-compliance';
import { toDetails, toPoint } from './vehicle-details.mapper';
import { VehicleNotifier } from './vehicle-notifier';
import { VehicleStore } from './vehicle.store';
import { VehicleViews } from './vehicle-views';
import {
  applyRule,
  isUniqueViolation,
  plateAlreadyUsed,
  vehicleIncomplete,
  vehicleLocked,
  vinAlreadyUsed,
} from './vehicles.errors';
import { CreateVehicleDto, UpdateVehicleDto, VehicleFeaturesDto } from './vehicles.dto';
import { OwnerVehicleView } from './vehicles.view';

type FieldsDto = Omit<UpdateVehicleDto, 'latitude' | 'longitude'> & {
  latitude?: number;
  longitude?: number;
};

const DUPLICATED_FIELDS = [
  'brand',
  'model',
  'version',
  'year',
  'energy',
  'transmission',
  'seats',
  'doors',
  'color',
  'category',
  'powerHp',
  'trunkLitres',
  'evRangeKm',
  'evPlugType',
  'evChargingKw',
  'description',
  'equipment',
  'options',
  'countryCode',
  'city',
  'locationLabel',
  'address',
  'location',
  'handoverStartTime',
  'handoverEndTime',
  'dailyPrice',
  'halfDayPrice',
  'weekendPrice',
  'automaticDiscounts',
  'minNoticeHours',
  'delivery',
  'weeklyDiscountPercent',
  'monthlyDiscountPercent',
  'minRentalDays',
  'maxRentalDays',
  'includedKmPerDay',
  'extraKmPrice',
  'depositAmount',
  'cancellationPolicy',
  'instantBooking',
  'rentalRules',
] as const satisfies (keyof Vehicle)[];

const HISTORY_EXCLUDED = new Set(['updatedAt', 'createdAt']);

/** Création, modification, équipements et soumission d'une fiche (MFC-03A, MFC-03F, MFC-03G). */
@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    private readonly store: VehicleStore,
    private readonly compliance: VehicleCompliance,
    private readonly views: VehicleViews,
    private readonly notifier: VehicleNotifier,
    private readonly kycGate: KycGate,
    private readonly settings: SettingsService,
  ) {}

  async create(ownerId: string, dto: CreateVehicleDto): Promise<OwnerVehicleView> {
    await this.kycGate.assertVerified(ownerId, KycPurpose.Listing);
    const fields = this.normalize(dto);
    const draft = this.vehicles.create({ ownerId, status: VehicleStatus.Draft });
    this.apply(draft, fields);
    this.assertCoherent(draft);
    await this.assertIdentifiersFree(draft);
    const vehicle = await this.saveUnique(draft);
    await this.store.record(vehicle, {
      action: 'CREATED',
      actorId: ownerId,
      toStatus: VehicleStatus.Draft,
    });
    return this.views.owner(vehicle);
  }

  /**
   * Copie d'une annonce pour un véhicule semblable (MFC-12B). Documents, photos, VIN et
   * kilométrage ne sont pas repris : ils appartiennent au véhicule d'origine.
   */
  async duplicate(ownerId: string, id: string, plateNumber: string): Promise<OwnerVehicleView> {
    await this.kycGate.assertVerified(ownerId, KycPurpose.Listing);
    const source = await this.store.getOwned(ownerId, id);
    const draft = this.vehicles.create({
      ...Object.fromEntries(DUPLICATED_FIELDS.map((field) => [field, source[field]])),
      ownerId,
      status: VehicleStatus.Draft,
    });
    this.apply(draft, this.normalize({ plateNumber }));
    await this.assertIdentifiersFree(draft);
    const vehicle = await this.saveUnique(draft);
    await this.store.record(vehicle, {
      action: 'CREATED',
      actorId: ownerId,
      toStatus: VehicleStatus.Draft,
      details: { duplicatedFrom: id },
    });
    return this.views.owner(vehicle);
  }

  async list(ownerId: string) {
    const vehicles = await this.vehicles.find({
      where: { ownerId, status: Not(VehicleStatus.Deleted) },
      order: { createdAt: 'DESC' },
    });
    return this.views.summaries(vehicles);
  }

  async detail(ownerId: string, id: string): Promise<OwnerVehicleView> {
    return this.views.owner(await this.store.getOwned(ownerId, id));
  }

  /**
   * Toute modification est historisée ; une modification critique d'une annonce publiée la
   * renvoie en validation (MFC-03A §6, RG-VEH-05).
   */
  async update(ownerId: string, id: string, dto: UpdateVehicleDto): Promise<OwnerVehicleView> {
    const vehicle = await this.editable(ownerId, id);
    const before = { ...vehicle };
    const updated = this.vehicles.create({ ...vehicle });
    this.apply(updated, this.normalize(dto));
    this.assertCoherent(updated);
    if (updated.plateNumber !== before.plateNumber || updated.vin !== before.vin) {
      await this.assertIdentifiersFree(updated);
    }
    const changes = this.historyChanges(before, updated);
    if (!Object.keys(changes).length) return this.views.owner(vehicle);
    await this.saveUnique(updated);
    const critical = this.settings.get('vehicles.criticalFields');
    const criticalChange = Object.keys(changes).some((field) => critical.includes(field));
    const approved = [VehicleStatus.Published, VehicleStatus.Paused].includes(vehicle.status);
    if (criticalChange && approved) {
      const { vehicle: moved } = await this.store.transition({
        vehicle: updated,
        action: VehicleAction.Revalidate,
        actorId: ownerId,
        details: { changes },
      });
      await this.notifier.statusChanged(moved, VehicleAction.Revalidate);
      return this.views.owner(moved);
    }
    await this.store.record(vehicle, { action: 'UPDATED', actorId: ownerId, details: { changes } });
    return this.views.owner(await this.store.getById(id));
  }

  async updateFeatures(
    ownerId: string,
    id: string,
    dto: VehicleFeaturesDto,
  ): Promise<OwnerVehicleView> {
    const vehicle = await this.editable(ownerId, id);
    const equipment = [...new Set(dto.equipment)];
    const unknown = unknownCodes(equipment, this.settings.get('vehicles.equipmentCatalog'));
    if (unknown.length) {
      throw new DomainError(
        'EQUIPMENT_UNKNOWN',
        'Un des équipements choisis n’existe pas dans le catalogue.',
        HttpStatus.UNPROCESSABLE_ENTITY,
        { codes: unknown },
      );
    }
    const options = applyRule(() =>
      validateOptions(
        dto.options.map(({ code, price, unit }) => ({ code, price, unit })),
        this.settings.get('vehicles.optionCatalog'),
      ),
    );
    const changes = changedFields(
      { equipment: vehicle.equipment, options: vehicle.options },
      { equipment, options },
    );
    if (Object.keys(changes).length) {
      await this.vehicles.update({ id }, { equipment, options });
      await this.store.record(vehicle, {
        action: 'FEATURES_UPDATED',
        actorId: ownerId,
        details: { changes },
      });
    }
    return this.views.owner(await this.store.getById(id));
  }

  /** Contrôles automatiques puis revue manuelle (MFC-03G §5) ; KYC exigé (RG-VEH-01). */
  async submit(ownerId: string, id: string): Promise<OwnerVehicleView> {
    const vehicle = await this.store.getOwned(ownerId, id);
    await this.kycGate.assertVerified(ownerId, KycPurpose.Listing);
    const readiness = await this.compliance.readiness(vehicle, 'SUBMIT');
    if (!readiness.ready) {
      throw vehicleIncomplete(readiness);
    }
    const { vehicle: submitted } = await this.store.transition({
      vehicle,
      action: VehicleAction.Submit,
      actorId: ownerId,
    });
    await this.notifier.statusChanged(submitted, VehicleAction.Submit);
    return this.views.owner(submitted);
  }

  async editable(ownerId: string, id: string): Promise<Vehicle> {
    const vehicle = await this.store.getOwned(ownerId, id);
    if (!isEditableByOwner(vehicle.status)) throw vehicleLocked();
    return vehicle;
  }

  private normalize(dto: FieldsDto): FieldsDto {
    const fields = { ...dto };
    if (fields.plateNumber !== undefined) fields.plateNumber = normalizePlate(fields.plateNumber);
    if (fields.vin) {
      const vin = normalizeVin(fields.vin);
      if (!isValidVin(vin)) {
        throw new DomainError(
          'VIN_INVALID',
          'Le numéro de châssis (VIN) doit comporter 17 caractères, sans les lettres I, O ni Q.',
          HttpStatus.UNPROCESSABLE_ENTITY,
        );
      }
      fields.vin = vin;
    }
    if (
      fields.countryCode &&
      !this.settings.get('vehicles.allowedCountries').includes(fields.countryCode)
    ) {
      throw new DomainError(
        'COUNTRY_NOT_SUPPORTED',
        'Wayicar n’est pas encore disponible dans ce pays.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    if (fields.category && !this.settings.get('vehicles.categories').includes(fields.category)) {
      throw new DomainError(
        'CATEGORY_UNKNOWN',
        'Catégorie de véhicule inconnue.',
        HttpStatus.UNPROCESSABLE_ENTITY,
        { allowed: this.settings.get('vehicles.categories') },
      );
    }
    return fields;
  }

  private apply(vehicle: Vehicle, fields: FieldsDto): void {
    const { latitude, longitude, ...rest } = fields;
    for (const [key, value] of Object.entries(rest)) {
      if (value !== undefined) Object.assign(vehicle, { [key]: value });
    }
    if (latitude !== undefined && longitude !== undefined) {
      vehicle.location = toPoint(latitude, longitude);
    }
  }

  private assertCoherent(vehicle: Vehicle): void {
    const issues = technicalIssues(toDetails(vehicle), new Date());
    if (issues.length) {
      throw new DomainError(
        'VEHICLE_DATA_INCONSISTENT',
        'Certaines caractéristiques du véhicule sont incohérentes. Vérifiez les champs signalés.',
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    }
  }

  private async assertIdentifiersFree(vehicle: Vehicle): Promise<void> {
    const others = (field: 'plateNumber' | 'vin', value: string) =>
      this.vehicles
        .createQueryBuilder('vehicle')
        .where(`vehicle.${field} = :value`, { value })
        .andWhere('vehicle.status NOT IN (:...removed)', {
          removed: [VehicleStatus.Archived, VehicleStatus.Deleted],
        })
        .andWhere(vehicle.id ? 'vehicle.id <> :id' : 'TRUE', { id: vehicle.id })
        .getCount();
    if (await others('plateNumber', vehicle.plateNumber)) throw plateAlreadyUsed();
    if (vehicle.vin && (await others('vin', vehicle.vin))) throw vinAlreadyUsed();
  }

  /** L'index unique tranche les créations simultanées. */
  private async saveUnique(vehicle: Vehicle): Promise<Vehicle> {
    try {
      return await this.vehicles.save(vehicle);
    } catch (error) {
      if (isUniqueViolation(error, 'uq_vehicles_plate_live')) throw plateAlreadyUsed();
      if (isUniqueViolation(error, 'uq_vehicles_vin_live')) throw vinAlreadyUsed();
      throw error;
    }
  }

  private historyChanges(before: Vehicle, after: Vehicle) {
    const changes = changedFields(before, after);
    for (const key of Object.keys(changes)) if (HISTORY_EXCLUDED.has(key)) delete changes[key];
    return changes;
  }
}
