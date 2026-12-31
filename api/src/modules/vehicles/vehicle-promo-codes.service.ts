import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { conflict, DomainError, notFound } from '../../common/errors/domain-error';
import { timezoneOf } from './domain/vehicle-details';
import { localDate, validatePromoCode } from './domain/vehicle-pricing';
import { VehiclePromoCode } from './entities/vehicle-promo-code.entity';
import { Vehicle } from './entities/vehicle.entity';
import { VehiclePricingService } from './vehicle-pricing.service';
import { VehicleStore } from './vehicle.store';
import { PromoCodeDto } from './vehicles.dto';
import { applyRule } from './vehicles.errors';

const MAX_CODES = 50;

/** Une demande sans suite rend l'utilisation. */
const USES_SQL = `(SELECT COUNT(*)::int FROM bookings b
  WHERE b."promoCodeId" = $1 AND b.status NOT IN ('REFUSED', 'EXPIRED', 'CANCELLED'))`;

const codeInvalid = () =>
  new DomainError(
    'PROMO_CODE_INVALID',
    'Ce code promo n’est pas valable pour cette location.',
    HttpStatus.UNPROCESSABLE_ENTITY,
  );

@Injectable()
export class VehiclePromoCodesService {
  constructor(
    @InjectRepository(VehiclePromoCode) private readonly codes: Repository<VehiclePromoCode>,
    private readonly store: VehicleStore,
    private readonly pricing: VehiclePricingService,
  ) {}

  async list(ownerId: string) {
    const codes = await this.codes.find({ where: { ownerId }, order: { createdAt: 'DESC' } });
    return Promise.all(codes.map((code) => this.view(code)));
  }

  async create(ownerId: string, dto: PromoCodeDto) {
    if (dto.vehicleId) await this.store.getOwned(ownerId, dto.vehicleId);
    applyRule(() => validatePromoCode(dto, this.pricing.policy(), localDate(new Date(), 'UTC')));
    if ((await this.codes.countBy({ ownerId })) >= MAX_CODES) {
      throw conflict('PROMO_CODE_LIMIT', `Vous pouvez créer ${MAX_CODES} codes au plus.`);
    }
    if (await this.codes.existsBy({ ownerId, code: dto.code })) {
      throw conflict('PROMO_CODE_EXISTS', 'Vous avez déjà un code de ce nom.');
    }
    const code = await this.codes.save(
      this.codes.create({
        ownerId,
        code: dto.code,
        discountPercent: dto.discountPercent,
        startDate: dto.startDate,
        endDate: dto.endDate,
        maxUses: dto.maxUses ?? null,
        vehicleId: dto.vehicleId ?? null,
        disabledAt: null,
      }),
    );
    return this.view(code);
  }

  async disable(ownerId: string, id: string) {
    const code = await this.codes.findOneBy({ id, ownerId });
    if (!code) throw notFound('PROMO_CODE_NOT_FOUND', 'Code promo introuvable.');
    code.disabledAt ??= new Date();
    return this.view(await this.codes.save(code));
  }

  /** Même réponse pour un code inconnu, échu, épuisé ou d'un autre propriétaire. */
  async usable(vehicle: Vehicle, text: string, now: Date): Promise<VehiclePromoCode> {
    const code = await this.codes.findOneBy({ ownerId: vehicle.ownerId, code: text });
    const today = localDate(now, timezoneOf(vehicle.countryCode));
    const live =
      code &&
      !code.disabledAt &&
      code.startDate <= today &&
      today <= code.endDate &&
      (code.vehicleId === null || code.vehicleId === vehicle.id);
    if (!live || (await this.isUsedUp(code, this.codes.manager))) throw codeInvalid();
    return code;
  }

  /** Verrouille le code jusqu'à l'enregistrement : la limite tient face à deux demandes. */
  async reserve(manager: EntityManager, id: string): Promise<void> {
    const code = await manager.findOne(VehiclePromoCode, {
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!code || code.disabledAt || (await this.isUsedUp(code, manager))) throw codeInvalid();
  }

  private async isUsedUp(code: VehiclePromoCode, manager: EntityManager): Promise<boolean> {
    return code.maxUses !== null && (await this.usesOf(code, manager)) >= code.maxUses;
  }

  private async usesOf(code: VehiclePromoCode, manager: EntityManager): Promise<number> {
    const [{ uses }] = await manager.query<{ uses: number }[]>(`SELECT ${USES_SQL} AS uses`, [
      code.id,
    ]);
    return uses;
  }

  private async view(code: VehiclePromoCode) {
    const { ownerId: _, owner: __, vehicle: ___, ...rest } = code;
    return { ...rest, uses: await this.usesOf(code, this.codes.manager) };
  }
}
