import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DomainError, notFound } from '../../common/errors/domain-error';
import { SettingsService } from '../../settings/settings.service';
import { isoDate } from '../kyc/kyc-file.store';
import { changedFields, technicalIssues, timezoneOf } from './domain/vehicle-details';
import {
  assertNoRuleConflict,
  PricingPolicy,
  Quote,
  quote,
  rentalDates,
  rentalDays,
  validateBasePricing,
  validateDeposit,
  validatePriceRule,
} from './domain/vehicle-pricing';
import { isPubliclyVisible } from './domain/vehicle-status';
import { VehiclePriceRule } from './entities/vehicle-price-rule.entity';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleCalendarService } from './vehicle-calendar.service';
import { toDetails, toPricingTerms } from './vehicle-details.mapper';
import { VehicleStore } from './vehicle.store';
import { VehiclesService } from './vehicles.service';
import { PriceRuleDto, QuoteQueryDto, VehiclePricingDto } from './vehicles.dto';
import { applyRule, vehicleNotFound } from './vehicles.errors';
import { OwnerVehicleView, PriceRuleView, toPriceRuleView } from './vehicles.view';
import { VehicleViews } from './vehicle-views';

/**
 * Tarification (MFC-03E) : prix de base, réductions longue durée, tarifs saisonniers, promotions
 * et simulation. Le montant est figé par la réservation (MFC-05) : modifier un tarif ne touche pas
 * aux réservations confirmées.
 */
@Injectable()
export class VehiclePricingService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicles: Repository<Vehicle>,
    @InjectRepository(VehiclePriceRule) private readonly rules: Repository<VehiclePriceRule>,
    private readonly vehicleService: VehiclesService,
    private readonly store: VehicleStore,
    private readonly calendar: VehicleCalendarService,
    private readonly views: VehicleViews,
    private readonly settings: SettingsService,
  ) {}

  async updatePricing(
    ownerId: string,
    vehicleId: string,
    dto: VehiclePricingDto,
  ): Promise<OwnerVehicleView> {
    const vehicle = await this.vehicleService.editable(ownerId, vehicleId);
    const pricing = {
      dailyPrice: dto.dailyPrice,
      weeklyDiscountPercent: dto.weeklyDiscountPercent ?? 0,
      monthlyDiscountPercent: dto.monthlyDiscountPercent ?? 0,
      minRentalDays: dto.minRentalDays ?? 1,
      maxRentalDays: dto.maxRentalDays ?? null,
      includedKmPerDay: dto.includedKmPerDay ?? null,
      extraKmPrice: dto.extraKmPrice ?? null,
      depositAmount: dto.depositAmount ?? vehicle.depositAmount,
      cancellationPolicy:
        dto.cancellationPolicy === undefined ? vehicle.cancellationPolicy : dto.cancellationPolicy,
    };
    applyRule(() => validateBasePricing(pricing, this.policy()));
    applyRule(() =>
      validateDeposit(pricing.depositAmount, {
        minDepositAmount: this.settings.get('vehicles.minDepositAmount'),
        maxDepositAmount: this.settings.get('vehicles.maxDepositAmount'),
      }),
    );
    const issues = technicalIssues(toDetails({ ...vehicle, ...pricing }), new Date()).filter(
      (issue) => issue === 'RENTAL_DURATION_INVALID' || issue === 'EXTRA_KM_PRICE_REQUIRED',
    );
    if (issues.length) {
      throw new DomainError(
        'PRICING_INCONSISTENT',
        issues.includes('EXTRA_KM_PRICE_REQUIRED')
          ? 'Indiquez le prix du kilomètre supplémentaire lorsque le kilométrage est limité.'
          : 'La durée maximale de location doit être supérieure ou égale à la durée minimale.',
        HttpStatus.UNPROCESSABLE_ENTITY,
        { issues },
      );
    }
    const changes = changedFields(
      Object.fromEntries(Object.keys(pricing).map((key) => [key, vehicle[key as keyof Vehicle]])),
      pricing,
    );
    if (Object.keys(changes).length) {
      await this.vehicles.update({ id: vehicleId }, pricing);
      await this.store.record(vehicle, {
        action: 'PRICING_UPDATED',
        actorId: ownerId,
        details: { changes },
      });
    }
    return this.views.owner(await this.store.getById(vehicleId));
  }

  async listRules(ownerId: string, vehicleId: string): Promise<PriceRuleView[]> {
    await this.store.getOwned(ownerId, vehicleId);
    const today = isoDate(new Date());
    const rules = await this.rules.find({ where: { vehicleId }, order: { startDate: 'ASC' } });
    return rules.map((rule) => toPriceRuleView(rule, today));
  }

  async createRule(ownerId: string, vehicleId: string, dto: PriceRuleDto): Promise<PriceRuleView> {
    const vehicle = await this.vehicleService.editable(ownerId, vehicleId);
    const today = isoDate(new Date());
    const candidate = this.rules.create({
      vehicleId,
      kind: dto.kind,
      label: dto.label ?? null,
      startDate: dto.startDate,
      endDate: dto.endDate,
      dailyPrice: dto.dailyPrice ?? null,
      discountPercent: dto.discountPercent ?? null,
      suspendedAt: null,
    });
    applyRule(() => validatePriceRule({ ...candidate, id: '' }, this.policy(), today));
    const rule = await this.rules.manager.transaction(async (manager) => {
      await this.store.lock(manager, vehicleId);
      const existing = await manager.findBy(VehiclePriceRule, { vehicleId });
      applyRule(() => assertNoRuleConflict({ ...candidate, id: '' }, existing, today));
      return manager.save(candidate);
    });
    await this.store.record(vehicle, {
      action: 'PRICE_RULE_CREATED',
      actorId: ownerId,
      details: {
        ruleId: rule.id,
        kind: rule.kind,
        startDate: rule.startDate,
        endDate: rule.endDate,
      },
    });
    return toPriceRuleView(rule, today);
  }

  async deleteRule(ownerId: string, vehicleId: string, ruleId: string): Promise<void> {
    const vehicle = await this.vehicleService.editable(ownerId, vehicleId);
    const rule = await this.findRule(ruleId, vehicleId);
    await this.rules.delete({ id: rule.id });
    await this.store.record(vehicle, {
      action: 'PRICE_RULE_DELETED',
      actorId: ownerId,
      details: { ruleId, kind: rule.kind, startDate: rule.startDate, endDate: rule.endDate },
    });
  }

  /** « Forcer une désactivation » : administration uniquement (MFC-03E §9). */
  async suspendRule(actorId: string, ruleId: string): Promise<PriceRuleView> {
    const rule = await this.findRule(ruleId);
    const vehicle = await this.store.getById(rule.vehicleId);
    await this.rules.update({ id: ruleId }, { suspendedAt: new Date(), suspendedBy: actorId });
    await this.store.record(vehicle, {
      action: 'PRICE_RULE_SUSPENDED',
      actorId,
      details: { ruleId },
    });
    return toPriceRuleView(await this.rules.findOneByOrFail({ id: ruleId }), isoDate(new Date()));
  }

  /** Simulation du propriétaire, quel que soit le statut de l'annonce. */
  async ownerQuote(ownerId: string, vehicleId: string, query: QuoteQueryDto) {
    return this.quote(await this.store.getOwned(ownerId, vehicleId), query);
  }

  /** Simulation du locataire sur une annonce publiée. */
  async publicQuote(vehicleId: string, query: QuoteQueryDto) {
    const vehicle = await this.store.getById(vehicleId);
    if (!isPubliclyVisible(vehicle.status)) throw vehicleNotFound();
    return this.quote(vehicle, query);
  }

  /**
   * Prix d'une période au tarif en vigueur (moteur MFC-03E). Point d'entrée de la réservation
   * (MFC-05), qui y ajoute frais et caution puis fige le résultat.
   */
  async priceFor(vehicle: Vehicle, startAt: Date, endAt: Date, options: string[]): Promise<Quote> {
    if (endAt <= startAt) {
      throw new DomainError(
        'PERIOD_INVALID',
        'La date de fin doit être postérieure à la date de début.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const days = rentalDays(startAt, endAt);
    const rules = await this.rules.findBy({ vehicleId: vehicle.id });
    return applyRule(() =>
      quote({
        terms: toPricingTerms(vehicle),
        rules,
        dates: rentalDates(startAt, days, timezoneOf(vehicle.countryCode)),
        offeredOptions: vehicle.options,
        selectedOptions: options,
        policy: this.policy(),
      }),
    );
  }

  private async quote(vehicle: Vehicle, query: QuoteQueryDto) {
    const startAt = new Date(query.startAt);
    const endAt = new Date(query.endAt);
    const priced = await this.priceFor(vehicle, startAt, endAt, query.options ?? []);
    const { available, reasons } = await this.calendar.checkAvailability(
      vehicle.id,
      startAt,
      endAt,
    );
    return {
      vehicleId: vehicle.id,
      startAt,
      endAt,
      ...priced,
      available,
      unavailableReasons: reasons,
    };
  }

  private async findRule(ruleId: string, vehicleId?: string): Promise<VehiclePriceRule> {
    const rule = await this.rules.findOneBy({ id: ruleId, ...(vehicleId && { vehicleId }) });
    if (!rule) throw notFound('PRICE_RULE_NOT_FOUND', 'Règle tarifaire introuvable.');
    return rule;
  }

  /** Bornes tarifaires configurées, partagées avec la recherche (MFC-04). */
  policy(): PricingPolicy {
    return {
      minDailyPrice: this.settings.get('vehicles.minDailyPrice'),
      maxDailyPrice: this.settings.get('vehicles.maxDailyPrice'),
      maxDiscountPercent: this.settings.get('vehicles.maxDiscountPercent'),
      weeklyMinDays: this.settings.get('vehicles.weeklyDiscountMinDays'),
      monthlyMinDays: this.settings.get('vehicles.monthlyDiscountMinDays'),
    };
  }
}
