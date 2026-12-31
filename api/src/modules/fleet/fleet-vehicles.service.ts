import { Injectable } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { DomainError } from '../../common/errors/domain-error';
import { VehicleCalendarService } from '../vehicles/vehicle-calendar.service';
import { VehiclePricingService } from '../vehicles/vehicle-pricing.service';
import { CreateVehicleDto } from '../vehicles/vehicles.dto';
import { applyRule } from '../vehicles/vehicles.errors';
import { VehiclesService } from '../vehicles/vehicles.service';
import { importRows } from './domain/vehicle-import';
import { BulkBlockDto, BulkPricingDto } from './fleet.dto';

export interface Refusal {
  code: string;
  message: string;
}

const messagesOf = (errors: ValidationError[]): string[] =>
  errors.flatMap(({ constraints, children }) => [
    ...Object.values(constraints ?? {}),
    ...messagesOf(children ?? []),
  ]);

/** Actions sur plusieurs véhicules (WF-36). Un véhicule refusé n'arrête pas les autres. */
@Injectable()
export class FleetVehiclesService {
  constructor(
    private readonly vehicles: VehiclesService,
    private readonly pricing: VehiclePricingService,
    private readonly calendar: VehicleCalendarService,
  ) {}

  /** Chaque ligne valable crée un brouillon : documents et photos restent à fournir. */
  async importFile(ownerId: string, file: Buffer | undefined) {
    const rows = applyRule(() => importRows(file?.toString('utf8') ?? ''));
    const created: { line: number; vehicleId: string }[] = [];
    const rejected: { line: number; messages: string[] }[] = [];
    for (const { line, values } of rows) {
      const dto = plainToInstance(CreateVehicleDto, values);
      const messages = messagesOf(await validate(dto));
      if (messages.length) {
        rejected.push({ line, messages });
        continue;
      }
      const { result, refusal } = await attempt(() => this.vehicles.create(ownerId, dto));
      if (result) created.push({ line, vehicleId: result.id });
      else rejected.push({ line, messages: [refusal!.message] });
    }
    return { created, rejected };
  }

  updatePricing(ownerId: string, { vehicleIds, pricing }: BulkPricingDto) {
    return forEach(vehicleIds, (id) => this.pricing.updatePricing(ownerId, id, pricing));
  }

  block(ownerId: string, { vehicleIds, block }: BulkBlockDto) {
    return forEach(vehicleIds, (id) => this.calendar.createBlock(ownerId, id, block));
  }
}

async function forEach(vehicleIds: string[], act: (id: string) => Promise<unknown>) {
  const updated: string[] = [];
  const refused: ({ vehicleId: string } & Refusal)[] = [];
  for (const vehicleId of vehicleIds) {
    const { refusal } = await attempt(() => act(vehicleId));
    if (refusal) refused.push({ vehicleId, ...refusal });
    else updated.push(vehicleId);
  }
  return { updated, refused };
}

/** Un refus métier devient une ligne du résultat ; une panne reste une erreur. */
async function attempt<T>(act: () => Promise<T>): Promise<{ result?: T; refusal?: Refusal }> {
  try {
    return { result: await act() };
  } catch (error) {
    if (!(error instanceof DomainError)) throw error;
    return { refusal: { code: error.code, message: error.message } };
  }
}
