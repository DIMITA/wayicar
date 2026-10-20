import { BookingContracts } from '../src/modules/bookings/ports/booking-contracts.port';
import { BookingInspections } from '../src/modules/bookings/ports/booking-inspections.port';
import { RegisteredAccount } from './support/accounts';
import {
  act,
  bookableVehicle,
  confirmedBooking,
  inHours,
  readyRenter,
  simulate,
  MOBILE_MONEY,
} from './support/bookings';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { verifiedOwner } from './support/vehicles';

/**
 * Contrat signé (MFC-07) et état des lieux complet (MFC-08) exigés avant le départ. Les ports sont
 * remplacés ici pour tester la réservation seule ; la signature réelle est couverte par mfc-07b.
 */
class SwitchableContracts extends BookingContracts {
  signed = true;
  confirmed: string[] = [];
  amended: string[] = [];

  onConfirmed(booking: { id: string }) {
    this.confirmed.push(booking.id);
    return Promise.resolve();
  }

  onAmended(booking: { id: string }) {
    this.amended.push(booking.id);
    return Promise.resolve();
  }

  onCancelled() {
    return Promise.resolve();
  }

  isSignedByBothParties() {
    return Promise.resolve(this.signed);
  }

  sweep() {
    return Promise.resolve({ generated: 0, amended: 0, expired: 0, reminded: 0, archived: 0 });
  }
}

class SwitchableInspections extends BookingInspections {
  complete = true;

  isComplete() {
    return Promise.resolve(this.complete);
  }
}

describe('MFC-05F Contrat de location (côté réservation)', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;
  const contracts = new SwitchableContracts();
  const inspections = new SwitchableInspections();

  beforeAll(async () => {
    ctx = await createTestApp((builder) =>
      builder
        .overrideProvider(BookingContracts)
        .useValue(contracts)
        .overrideProvider(BookingInspections)
        .useValue(inspections),
    );
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    contracts.signed = true;
    contracts.confirmed = [];
    contracts.amended = [];
    inspections.complete = true;
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin);
  });
  afterAll(() => ctx.app.close());

  const confirmed = () =>
    confirmedBooking(
      ctx,
      { renter, owner, admin },
      {
        vehicleId,
        startAt: inHours(ctx, 2),
        endAt: inHours(ctx, 50),
      },
      { signContract: false },
    ) as Promise<{ id: string }>;
  const readings = { mileageKm: 85_000, fuelLevelPercent: 75 };

  it('la confirmation demande la génération du contrat (MFC-07 §6)', async () => {
    const { id } = await confirmed();
    expect(contracts.confirmed).toEqual([id]);
  });

  it('une modification appliquée demande un avenant (MFC-05F §6)', async () => {
    const { id } = await confirmed();
    const { body: change } = await act(ctx, renter, id, 'changes', {
      endAt: inHours(ctx, 74),
    }).expect(201);
    await act(ctx, owner, id, `changes/${change.id}/accept`).expect(200);
    expect(contracts.amended).toEqual([]);
    const { body: payment } = await act(
      ctx,
      renter,
      id,
      `changes/${change.id}/payment`,
      MOBILE_MONEY,
    ).expect(200);
    await simulate(ctx, admin, payment.id, 'success').expect(200);
    expect(contracts.amended).toEqual([id]);
  });

  it('pas de départ sans contrat signé par les deux parties', async () => {
    const { id } = await confirmed();
    contracts.signed = false;
    const { body } = await act(ctx, owner, id, 'check-in', readings).expect(409);
    expect(body.code).toBe('CONTRACT_NOT_SIGNED');
  });

  it('pas de départ sans état des lieux complet (MFC-05E §12)', async () => {
    const { id } = await confirmed();
    inspections.complete = false;
    const { body } = await act(ctx, owner, id, 'check-in', readings).expect(409);
    expect(body.code).toBe('INSPECTION_INCOMPLETE');
  });

  it('l’acceptation horodatée des conditions à la demande et l’accord du propriétaire restent tracés', async () => {
    const { id } = await confirmed();
    const [row] = await ctx.dataSource.query(
      `SELECT "renterTermsAcceptedAt", "acceptedAt" FROM bookings WHERE id = $1`,
      [id],
    );
    expect(row.renterTermsAcceptedAt).not.toBeNull();
    expect(row.acceptedAt).not.toBeNull();
  });
});
