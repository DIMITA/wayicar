import { HttpStatus, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Not, Repository } from 'typeorm';
import { Clock } from '../../common/clock/clock';
import { DomainError, notFound } from '../../common/errors/domain-error';
import { PeriodicTasks } from '../../common/jobs/periodic-tasks';
import { NotificationTemplate } from '../../notifications/templates';
import { detectDocumentType } from '../../storage/image-type';
import { PrivateFileStorage } from '../../storage/private-file-storage';
import { isoDate } from '../kyc/kyc-file.store';
import { nextServiceDue, serviceDueState } from './domain/vehicle-planning';
import { VehicleStatus } from './domain/vehicle-status';
import { VehicleMaintenance } from './entities/vehicle-maintenance.entity';
import { VehicleServicePlan } from './entities/vehicle-service-plan.entity';
import { Vehicle } from './entities/vehicle.entity';
import { VehicleNotifier } from './vehicle-notifier';
import { VehicleStore } from './vehicle.store';
import { MaintenanceCostsDto, ServiceDoneDto, ServicePlanDto } from './vehicles.dto';

const MAX_PLANS = 30;
const planNotFound = () => notFound('SERVICE_PLAN_NOT_FOUND', 'Entretien planifié introuvable.');
const maintenanceNotFound = () => notFound('MAINTENANCE_NOT_FOUND', 'Intervention introuvable.');
const planInvalid = (message: string) =>
  new DomainError('SERVICE_PLAN_INVALID', message, HttpStatus.UNPROCESSABLE_ENTITY);

/** Entretiens périodiques, rappels et dépenses (MFC-12I). */
@Injectable()
export class VehicleServicePlansService implements OnModuleInit {
  constructor(
    @InjectRepository(VehicleServicePlan) private readonly plans: Repository<VehicleServicePlan>,
    @InjectRepository(VehicleMaintenance)
    private readonly maintenances: Repository<VehicleMaintenance>,
    private readonly store: VehicleStore,
    private readonly notifier: VehicleNotifier,
    private readonly files: PrivateFileStorage,
    private readonly tasks: PeriodicTasks,
    private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.tasks.register({ name: 'Rappels d’entretien', run: () => this.remind() });
  }

  async list(ownerId: string, vehicleId: string) {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const plans = await this.plans.find({ where: { vehicleId }, order: { createdAt: 'ASC' } });
    return plans.map((plan) => this.view(plan, vehicle));
  }

  async create(ownerId: string, vehicleId: string, dto: ServicePlanDto) {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    if (!dto.everyMonths && !dto.everyKm) {
      throw planInvalid('Indiquez un intervalle en mois ou en kilomètres.');
    }
    this.assertPast(dto.lastDoneOn);
    if ((await this.plans.countBy({ vehicleId })) >= MAX_PLANS) {
      throw planInvalid(`Vous pouvez planifier ${MAX_PLANS} entretiens au plus par véhicule.`);
    }
    const plan = await this.plans.save(
      this.plans.create({
        vehicleId,
        label: dto.label,
        everyMonths: dto.everyMonths ?? null,
        everyKm: dto.everyKm ?? null,
        lastDoneOn: dto.lastDoneOn,
        lastDoneKm: dto.lastDoneKm ?? vehicle.mileageKm,
        remindedAt: null,
      }),
    );
    return this.view(plan, vehicle);
  }

  async done(ownerId: string, vehicleId: string, planId: string, dto: ServiceDoneDto) {
    const vehicle = await this.store.getOwned(ownerId, vehicleId);
    const plan = await this.plans.findOneBy({ id: planId, vehicleId });
    if (!plan) throw planNotFound();
    this.assertPast(dto.doneOn);
    plan.lastDoneOn = dto.doneOn;
    plan.lastDoneKm = dto.mileageKm ?? vehicle.mileageKm ?? plan.lastDoneKm;
    plan.remindedAt = null;
    await this.plans.save(plan);
    await this.store.record(vehicle, {
      action: 'SERVICE_DONE',
      actorId: ownerId,
      details: { label: plan.label, doneOn: plan.lastDoneOn, mileageKm: plan.lastDoneKm },
    });
    return this.view(plan, vehicle);
  }

  async remove(ownerId: string, vehicleId: string, planId: string): Promise<void> {
    await this.store.getOwned(ownerId, vehicleId);
    const { affected } = await this.plans.delete({ id: planId, vehicleId });
    if (!affected) throw planNotFound();
  }

  async setCosts(ownerId: string, vehicleId: string, id: string, dto: MaintenanceCostsDto) {
    const event = await this.maintenance(ownerId, vehicleId, id);
    const { cost = event.cost, provider = event.provider, mileageKm = event.mileageKm } = dto;
    await this.maintenances.update({ id }, { cost, provider, mileageKm });
    return { id, cost, provider, mileageKm };
  }

  async setInvoice(ownerId: string, vehicleId: string, id: string, file: Buffer | undefined) {
    const event = await this.maintenance(ownerId, vehicleId, id);
    const type = file && detectDocumentType(file);
    if (!type) {
      throw new DomainError('INVOICE_UNSUPPORTED', 'Envoyez une photo ou un PDF de la facture.');
    }
    const invoiceKey = await this.files.save('maintenance-invoices', type.extension, file);
    await this.maintenances.update({ id }, { invoiceKey, invoiceMime: type.mime });
    if (event.invoiceKey) await this.files.remove(event.invoiceKey);
  }

  async invoice(ownerId: string, vehicleId: string, id: string) {
    const { invoiceKey, invoiceMime } = await this.maintenance(ownerId, vehicleId, id);
    if (!invoiceKey) throw notFound('INVOICE_NOT_FOUND', 'Aucune facture pour cette intervention.');
    return { content: await this.files.read(invoiceKey), mime: invoiceMime! };
  }

  /** Une seule relance par échéance. */
  private async remind(): Promise<void> {
    const plans = await this.plans.find({
      where: {
        remindedAt: IsNull(),
        vehicle: { status: Not(VehicleStatus.Deleted) },
      },
      relations: { vehicle: true },
    });
    const today = isoDate(this.clock.now());
    for (const plan of plans) {
      const vehicle = plan.vehicle!;
      if (vehicle.status === VehicleStatus.Archived) continue;
      if (serviceDueState(plan, today, vehicle.mileageKm) === 'OK') continue;
      const claimed = await this.plans.update(
        { id: plan.id, remindedAt: IsNull() },
        { remindedAt: this.clock.now() },
      );
      if (!claimed.affected) continue;
      await this.notifier.toOwner(vehicle, NotificationTemplate.VehicleServiceDue, {
        service: plan.label,
        due: dueText(plan),
      });
    }
  }

  private async maintenance(ownerId: string, vehicleId: string, id: string) {
    await this.store.getOwned(ownerId, vehicleId);
    const event = await this.maintenances.findOneBy({ id, vehicleId });
    if (!event) throw maintenanceNotFound();
    return event;
  }

  private assertPast(date: string): void {
    if (date > isoDate(this.clock.now())) {
      throw planInvalid('La date du dernier entretien ne peut pas être dans le futur.');
    }
  }

  private view(plan: VehicleServicePlan, vehicle: Vehicle) {
    const { vehicle: _, ...rest } = plan;
    return {
      ...rest,
      ...nextServiceDue(plan),
      state: serviceDueState(plan, isoDate(this.clock.now()), vehicle.mileageKm),
    };
  }
}

function dueText(plan: VehicleServicePlan): string {
  const { dueOn, dueKm } = nextServiceDue(plan);
  return [
    dueOn && `le ${dueOn.split('-').reverse().join('/')}`,
    dueKm !== null && `à ${dueKm.toLocaleString('fr-FR')} km`,
  ]
    .filter(Boolean)
    .join(' ou ');
}
