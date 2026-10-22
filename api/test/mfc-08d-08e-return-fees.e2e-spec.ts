import { BookingJob } from '../src/modules/bookings/ports/booking-scheduler';
import { RegisteredAccount } from './support/accounts';
import {
  bookableVehicle,
  confirmedBooking,
  getBooking,
  handover,
  inHours,
  readyRenter,
  runJob,
  subjectsOf,
} from './support/bookings';
import { completeInspection, declareDamage } from './support/inspections';
import { staff } from './support/kyc';
import { createTestApp, resetDatabase, TestContext } from './support/test-app';
import { asUser, verifiedOwner } from './support/vehicles';

describe('MFC-08D / 08E Comparaison, dommages et frais du retour', () => {
  let ctx: TestContext;
  let admin: RegisteredAccount;
  let owner: RegisteredAccount;
  let renter: RegisteredAccount;
  let vehicleId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(ctx.dataSource);
    ctx.messages.clear();
    ctx.scheduler.clear();
    ctx.clock.reset();
    admin = await staff(ctx, 'ADMIN');
    owner = await verifiedOwner(ctx, admin);
    renter = await readyRenter(ctx, admin);
    vehicleId = await bookableVehicle(ctx, owner, admin, {
      depositAmount: 100_000,
      includedKmPerDay: 250,
      extraKmPrice: 150,
    });
  });
  afterAll(() => ctx.app.close());

  const parties = () => ({ renter, owner });

  /** Location de 3 jours (750 km inclus), démarrée plein fait à 48 210 km. */
  const started = async () => {
    const { id } = (await confirmedBooking(
      ctx,
      { renter, owner, admin },
      { vehicleId, startAt: inHours(ctx, 2), endAt: inHours(ctx, 74) },
    )) as { id: string };
    await handover(ctx, 'check-in', parties(), id, { mileageKm: 48_210, fuelLevelPercent: 100 });
    return id;
  };

  /** Écran 26 : 910 km parcourus, réservoir rendu à moitié. */
  const returnedWithFees = async () => {
    const id = await started();
    await completeInspection(ctx, parties(), id, 'check-out', {
      mileageKm: 49_120,
      fuelLevel: 'HALF',
    });
    return id;
  };

  interface ReportBody {
    lines: { kind: string; amount: number }[];
    items: { element: string }[];
    totalAmount: number;
    claim: { status: string; deadline: string; canRespond: boolean };
  }

  const report = async (account: RegisteredAccount, id: string): Promise<ReportBody> => {
    const { body } = await ctx
      .http()
      .get(`/bookings/${id}/inspections/report`)
      .set(asUser(account))
      .expect(200);
    return body as ReportBody;
  };

  const respond = (account: RegisteredAccount, id: string, response: 'accept' | 'contest') =>
    ctx
      .http()
      .post(`/bookings/${id}/return-claim/${response}`)
      .set(asUser(account))
      .send(response === 'contest' ? { reason: 'Le réservoir était déjà à moitié au départ' } : {});

  it('écran 26 : 160 km au-delà du forfait et ½ réservoir, 36 000 FCFA à valider', async () => {
    const id = await returnedWithFees();
    const body = await report(renter, id);
    expect(body).toMatchObject({
      status: 'DISCREPANCY_DETECTED',
      lines: [
        { kind: 'EXTRA_MILEAGE', quantity: 160, unitAmount: 150, amount: 24_000, drivenKm: 910 },
        { kind: 'FUEL', quantity: 2, unitAmount: 6_000, amount: 12_000 },
      ],
      totalAmount: 36_000,
      depositAmount: 100_000,
      retainedAmount: 36_000,
      refundedAmount: 64_000,
      outstandingAmount: 0,
      claim: { status: 'PENDING_RESPONSE', canRespond: true },
    });
    const { body: booking } = await getBooking(ctx, renter, id).expect(200);
    expect(Date.parse(body.claim.deadline) - Date.parse(booking.checkedOutAt)).toBe(48 * 3_600_000);
    expect(subjectsOf(ctx, renter)).toContain('Frais du retour à vérifier');
    expect((await report(owner, id)).claim.canRespond).toBe(false);
  });

  it('le locataire accepte : retenue immédiate sur la caution, solde remboursé', async () => {
    const id = await returnedWithFees();
    await respond(owner, id, 'accept').expect(403);
    const { body } = await respond(renter, id, 'accept').expect(200);
    expect(body.claim.status).toBe('ACCEPTED');
    const { body: booking } = await getBooking(ctx, renter, id).expect(200);
    expect(booking.deposit).toEqual({
      amount: 100_000,
      status: 'SETTLEMENT_REQUESTED',
      retainedAmount: 36_000,
    });
    const settlement = booking.payments.items.find(
      (item: { kind: string }) => item.kind === 'DEPOSIT_SETTLEMENT',
    );
    expect(settlement).toMatchObject({ amount: 64_000 });
    expect(subjectsOf(ctx, owner)).toContain('Frais du retour acceptés');
    await respond(renter, id, 'accept').expect(409);
  });

  it('le locataire conteste : litige ouvert, caution gelée, médiation', async () => {
    const id = await returnedWithFees();
    const { body } = await respond(renter, id, 'contest').expect(200);
    expect(body.claim).toMatchObject({
      status: 'CONTESTED',
      contestReason: 'Le réservoir était déjà à moitié au départ',
    });
    const { body: booking } = await getBooking(ctx, renter, id).expect(200);
    expect(booking.status).toBe('DISPUTED');
    expect(booking.deposit.status).toBe('HELD');
    ctx.clock.advanceHours(72);
    await runJob(ctx, BookingJob.DepositRelease, id);
    expect((await getBooking(ctx, renter, id)).body.deposit.status).toBe('HELD');
    expect(subjectsOf(ctx, owner)).toContain('Frais du retour contestés');
  });

  it('sans réponse dans le délai : la retenue s’applique à la restitution de la caution', async () => {
    const id = await returnedWithFees();
    ctx.clock.advanceHours(47);
    await runJob(ctx, BookingJob.DepositRelease, id);
    expect((await getBooking(ctx, renter, id)).body.deposit.status).toBe('HELD');
    ctx.clock.advanceHours(1);
    await runJob(ctx, BookingJob.DepositRelease, id);
    const { body: booking } = await getBooking(ctx, renter, id).expect(200);
    expect(booking.deposit).toMatchObject({
      status: 'SETTLEMENT_REQUESTED',
      retainedAmount: 36_000,
    });
    expect((await report(renter, id)).claim.status).toBe('EXPIRED');
    expect(subjectsOf(ctx, renter)).toContain('Frais du retour appliqués');
    const { body } = await respond(renter, id, 'contest').expect(409);
    expect(body.code).toBe('CLAIM_NOT_PENDING');
  });

  it('retour en retard : chaque heure entamée au-delà de la tolérance est due (D-054)', async () => {
    const id = await started();
    ctx.clock.advanceHours(74 + 130 / 60);
    await completeInspection(ctx, parties(), id, 'check-out', {
      mileageKm: 48_500,
      fuelLevel: 'FULL',
    });
    const body = await report(renter, id);
    expect(body.lines).toEqual([
      expect.objectContaining({ kind: 'LATE_RETURN', quantity: 3, unitAmount: 3_500 }),
    ]);
    expect(body.totalAmount).toBe(10_500);
    expect(body.items.find((item) => item.element === 'RETURN_TIME')).toMatchObject({
      significant: true,
    });
  });

  it('dommage chiffré par le propriétaire, frais au-delà de la caution : reste dû signalé', async () => {
    const id = await started();
    await completeInspection(
      ctx,
      parties(),
      id,
      'check-out',
      { mileageKm: 49_120, fuelLevel: 'HALF' },
      async ([, rear]) => {
        const evidence = await declareDamage(ctx, owner, id, 'check-out', {
          type: 'SCRATCH_DENT',
          severity: 'MAJOR',
          zone: 'REAR',
          description: 'Rayure de 15 cm sur le pare-chocs arrière',
          mediaIds: [],
          estimatedAmount: 45_000,
        }).expect(422);
        expect(evidence.body.code).toBe('DAMAGE_EVIDENCE_REQUIRED');
        const byRenter = await declareDamage(ctx, renter, id, 'check-out', {
          type: 'GLASS',
          severity: 'MINOR',
          zone: 'FRONT',
          description: 'Impact sur le pare-brise',
          mediaIds: [rear],
          estimatedAmount: 5_000,
        }).expect(422);
        expect(byRenter.body.code).toBe('DAMAGE_AMOUNT_NOT_ALLOWED');
        await declareDamage(ctx, owner, id, 'check-out', {
          type: 'SCRATCH_DENT',
          severity: 'MAJOR',
          zone: 'REAR',
          description: 'Rayure de 15 cm sur le pare-chocs arrière',
          mediaIds: [rear],
          estimatedAmount: 80_000,
        }).expect(201);
        const duplicate = await declareDamage(ctx, owner, id, 'check-out', {
          type: 'SCRATCH_DENT',
          severity: 'MINOR',
          zone: 'REAR',
          description: 'Même rayure',
          mediaIds: [rear],
        }).expect(409);
        expect(duplicate.body.code).toBe('DAMAGE_DUPLICATE');
      },
    );
    const body = await report(renter, id);
    expect(body).toMatchObject({
      totalAmount: 116_000,
      retainedAmount: 100_000,
      refundedAmount: 0,
      outstandingAmount: 16_000,
    });
    expect(body.lines).toContainEqual(expect.objectContaining({ kind: 'DAMAGE', amount: 80_000 }));
    expect(body.items.find((item) => item.element === 'DAMAGES')).toMatchObject({
      checkOut: 1,
      significant: true,
    });
    const texts = ctx.messages.messagesTo(renter.email).map((message) => message.text);
    expect(texts.some((text) => text.includes('restent dus'))).toBe(true);
  });
});
