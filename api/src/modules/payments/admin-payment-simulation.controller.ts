import { Body, Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { AuthUser, Client, ClientContext, CurrentUser, Roles } from '../../common/auth/auth-user';
import { UserRole } from '../users/entities/user.entity';
import { ProviderStatus } from './domain/charge-status';
import { PaymentSimulator } from './payment-simulator';
import { SimulatedFailureDto, SimulatedSuccessDto } from './payments.dto';

const Id = (name: string) => Param(name, ParseUUIDPipe);

/**
 * Prestataire simulé (PAYMENTS_PROVIDER=fake, hors production ; 404 sinon). Les routes de MFC-05
 * sont conservées : `:paymentId` est l'identifiant de la demande côté réservation.
 */
@Controller('admin')
@Roles(UserRole.Admin)
export class AdminPaymentSimulationController {
  constructor(private readonly simulator: PaymentSimulator) {}

  @Post('bookings/payments/:paymentId/simulate-success')
  @HttpCode(HttpStatus.OK)
  async success(
    @CurrentUser() actor: AuthUser,
    @Id('paymentId') paymentId: string,
    @Body() dto: SimulatedSuccessDto,
    @Client() client: ClientContext,
  ) {
    await this.simulator.assertEnabled(actor, client, { paymentId, result: 'SUCCESS' });
    const receipt = await this.simulator.charge(paymentId, ProviderStatus.Succeeded, {
      amount: dto.amount,
    });
    return { outcome: receipt.outcome ?? receipt.status };
  }

  @Post('bookings/payments/:paymentId/simulate-failure')
  @HttpCode(HttpStatus.OK)
  async failure(
    @CurrentUser() actor: AuthUser,
    @Id('paymentId') paymentId: string,
    @Body() dto: SimulatedFailureDto,
    @Client() client: ClientContext,
  ) {
    await this.simulator.assertEnabled(actor, client, { paymentId, result: 'FAILURE' });
    const receipt = await this.simulator.charge(paymentId, ProviderStatus.Failed, {
      failureReason: dto.reason ?? 'SIMULATED_FAILURE',
    });
    return { outcome: receipt.outcome ?? receipt.status };
  }

  @Post('bookings/payments/:paymentId/simulate-settlement')
  @HttpCode(HttpStatus.OK)
  async settlement(
    @CurrentUser() actor: AuthUser,
    @Id('paymentId') paymentId: string,
    @Client() client: ClientContext,
  ) {
    await this.simulator.assertEnabled(actor, client, { paymentId, result: 'SETTLEMENT' });
    await this.simulator.settlement(paymentId);
    return { outcome: 'SETTLED' };
  }

  @Post('payments/payouts/:payoutId/simulate-success')
  @HttpCode(HttpStatus.OK)
  async payoutSuccess(
    @CurrentUser() actor: AuthUser,
    @Id('payoutId') payoutId: string,
    @Client() client: ClientContext,
  ) {
    await this.simulator.assertEnabled(actor, client, { payoutId, result: 'SUCCESS' });
    await this.simulator.payout(payoutId, ProviderStatus.Succeeded);
    return { outcome: 'PAID' };
  }

  @Post('payments/payouts/:payoutId/simulate-failure')
  @HttpCode(HttpStatus.OK)
  async payoutFailure(
    @CurrentUser() actor: AuthUser,
    @Id('payoutId') payoutId: string,
    @Body() dto: SimulatedFailureDto,
    @Client() client: ClientContext,
  ) {
    await this.simulator.assertEnabled(actor, client, { payoutId, result: 'FAILURE' });
    await this.simulator.payout(payoutId, ProviderStatus.Failed, dto.reason ?? 'SIMULATED_FAILURE');
    return { outcome: 'FAILED' };
  }
}
